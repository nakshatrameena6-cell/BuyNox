import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import bcrypt from 'bcryptjs';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

process.env.NODE_ENV = 'test';

const { createApp } = await import('../app.js');
const { query, closePool } = await import('../db/index.js');

const app = createApp();
const dir = path.dirname(fileURLToPath(import.meta.url));
const schemaSql = fs.readFileSync(path.join(dir, '..', 'db', 'schema.sql'), 'utf8');

async function createAdminAgent() {
  const hash = await bcrypt.hash('adminpass123', 10);
  await query(
    `INSERT INTO users (name, email, password_hash, role)
     VALUES ('Admin', 'admin@test.local', $1, 'admin')`,
    [hash]
  );
  const agent = request.agent(app);
  const res = await agent
    .post('/api/auth/login')
    .send({ email: 'admin@test.local', password: 'adminpass123' });
  expect(res.status).toBe(200);
  return agent;
}

async function registerCustomer(name, email, password = 'password123') {
  const agent = request.agent(app);
  const res = await agent.post('/api/auth/register').send({ name, email, password });
  expect(res.status).toBe(201);
  return { agent, user: res.body.user };
}

async function insertProduct({
  name = 'Test Product',
  description = 'Test description',
  priceCents = 2500,
  stock = 5,
  category = 'Electronics',
  isActive = true
} = {}) {
  const { rows } = await query(
    `INSERT INTO products (name, description, price_cents, stock, category, is_active)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING *`,
    [name, description, priceCents, stock, category, isActive]
  );
  return rows[0];
}

beforeAll(async () => {
  await query(schemaSql);
});

beforeEach(async () => {
  await query(
    'TRUNCATE order_items, orders, cart_items, products, users RESTART IDENTITY CASCADE'
  );
});

afterAll(async () => {
  await closePool();
});

describe('Auth and Roles', () => {
  it('registers a user ignoring role in body and supports login/logout', async () => {
    const agent = request.agent(app);
    const reg = await agent.post('/api/auth/register').send({
      name: 'Alice',
      email: 'Alice@Example.com',
      password: 'password123',
      role: 'admin'
    });
    expect(reg.status).toBe(201);
    expect(reg.body.user.role).toBe('user');
    expect(reg.body.user.email).toBe('alice@example.com');

    const me = await agent.get('/api/auth/me');
    expect(me.status).toBe(200);
    expect(me.body.user.email).toBe('alice@example.com');

    await agent.post('/api/auth/logout');
    const meAfterLogout = await agent.get('/api/auth/me');
    expect(meAfterLogout.status).toBe(401);

    const badLogin = await agent
      .post('/api/auth/login')
      .send({ email: 'alice@example.com', password: 'wrongpassword' });
    expect(badLogin.status).toBe(401);

    const goodLogin = await agent
      .post('/api/auth/login')
      .send({ email: 'alice@example.com', password: 'password123' });
    expect(goodLogin.status).toBe(200);
  });

  it('rejects short password on register', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Bob',
      email: 'bob@example.com',
      password: 'short'
    });
    expect(res.status).toBe(400);
    expect(res.body.fields.password).toBeDefined();
  });

  it('enforces 401 for logged-out and 403 for non-admin on /api/admin', async () => {
    const unauth = await request(app).get('/api/admin/stats');
    expect(unauth.status).toBe(401);

    const { agent } = await registerCustomer('Customer', 'cust@example.com');
    const forbidden = await agent.get('/api/admin/stats');
    expect(forbidden.status).toBe(403);
  });
});

describe('Catalog and Admin Product CRUD', () => {
  it('supports filters, sort, and pagination on active products', async () => {
    await insertProduct({ name: 'Alpha Lamp', priceCents: 3000, category: 'Office' });
    await insertProduct({ name: 'Beta Mouse', priceCents: 1500, category: 'Electronics' });
    await insertProduct({ name: 'Gamma Keyboard', priceCents: 6000, category: 'Electronics' });
    await insertProduct({
      name: 'Hidden Item',
      priceCents: 1000,
      category: 'Electronics',
      isActive: false
    });

    const res = await request(app).get(
      '/api/products?category=Electronics&sort=price&order=asc&page=1&limit=1'
    );
    expect(res.status).toBe(200);
    expect(res.body.products).toHaveLength(1);
    expect(res.body.products[0].name).toBe('Beta Mouse');
    expect(res.body.pagination).toEqual({
      page: 1,
      limit: 1,
      total: 2,
      totalPages: 2
    });
  });

  it('hard deletes unordered products and soft deletes ordered products', async () => {
    const admin = await createAdminAgent();

    const created = await admin.post('/api/admin/products').send({
      name: 'Desk Tray',
      description: 'Steel tray',
      priceCents: 2000,
      stock: 5,
      category: 'Office'
    });
    expect(created.status).toBe(201);
    const p1 = created.body.product;

    const updated = await admin.patch(`/api/admin/products/${p1.id}`).send({ priceCents: 2200 });
    expect(updated.status).toBe(200);
    expect(updated.body.product.price_cents).toBe(2200);

    const hardDel = await admin.delete(`/api/admin/products/${p1.id}`);
    expect(hardDel.status).toBe(200);
    expect(hardDel.body.deleted).toBe('hard');

    const p2 = await insertProduct({ name: 'Ordered Mug', priceCents: 1200, stock: 5 });
    const { agent: cust } = await registerCustomer('Buyer', 'buyer@example.com');
    await cust.post('/api/cart/items').send({ productId: p2.id, quantity: 1 });
    await cust.post('/api/orders').send({
      shippingName: 'Buyer',
      shippingAddress: '123 Main Street',
      shippingPhone: '555-0100'
    });

    const softDel = await admin.delete(`/api/admin/products/${p2.id}`);
    expect(softDel.status).toBe(200);
    expect(softDel.body.deleted).toBe('soft');
    expect(softDel.body.product.is_active).toBe(false);
  });
});

describe('Cart and Checkout Transactions', () => {
  it('adds, updates, removes cart items and rejects quantity above stock', async () => {
    const product = await insertProduct({ stock: 3, priceCents: 1000 });
    const { agent } = await registerCustomer('User', 'u1@example.com');

    const overAdd = await agent
      .post('/api/cart/items')
      .send({ productId: product.id, quantity: 4 });
    expect(overAdd.status).toBe(409);

    const add = await agent
      .post('/api/cart/items')
      .send({ productId: product.id, quantity: 2 });
    expect(add.status).toBe(201);
    expect(add.body.totalCents).toBe(2000);

    const upd = await agent
      .patch(`/api/cart/items/${product.id}`)
      .send({ quantity: 3 });
    expect(upd.status).toBe(200);
    expect(upd.body.totalCents).toBe(3000);

    const rem = await agent.delete(`/api/cart/items/${product.id}`);
    expect(rem.status).toBe(200);
    expect(rem.body.items).toHaveLength(0);
  });

  it('decrements stock, empties cart, and stores price snapshot on checkout', async () => {
    const product = await insertProduct({ name: 'Snap Item', priceCents: 4500, stock: 5 });
    const { agent } = await registerCustomer('User', 'u2@example.com');

    await agent.post('/api/cart/items').send({ productId: product.id, quantity: 2 });
    const checkout = await agent.post('/api/orders').send({
      shippingName: 'User Two',
      shippingAddress: '456 Market Road',
      shippingPhone: '555-0200'
    });
    expect(checkout.status).toBe(201);
    expect(checkout.body.order.total_cents).toBe(9000);
    expect(checkout.body.order.items[0].product_name).toBe('Snap Item');
    expect(checkout.body.order.items[0].unit_price_cents).toBe(4500);

    await query('UPDATE products SET price_cents = 9900 WHERE id = $1', [product.id]);
    const orderRes = await agent.get(`/api/orders/${checkout.body.order.id}`);
    expect(orderRes.body.order.items[0].unit_price_cents).toBe(4500);

    const prodRow = await query('SELECT stock FROM products WHERE id = $1', [product.id]);
    expect(prodRow.rows[0].stock).toBe(3);

    const cartRes = await agent.get('/api/cart');
    expect(cartRes.body.items).toHaveLength(0);
  });

  it('returns 409 and changes nothing when stock is insufficient at checkout', async () => {
    const product = await insertProduct({ name: 'Scarce Item', priceCents: 1500, stock: 3 });
    const { agent } = await registerCustomer('User', 'u3@example.com');

    await agent.post('/api/cart/items').send({ productId: product.id, quantity: 3 });
    await query('UPDATE products SET stock = 1 WHERE id = $1', [product.id]);

    const res = await agent.post('/api/orders').send({
      shippingName: 'User Three',
      shippingAddress: '789 Oak Ave',
      shippingPhone: '555-0300'
    });
    expect(res.status).toBe(409);
    expect(res.body.error).toContain('Scarce Item');
    expect(res.body.error).toContain('1 available');

    const ordersCount = await query('SELECT COUNT(*)::int AS c FROM orders');
    expect(ordersCount.rows[0].c).toBe(0);
    const prodRow = await query('SELECT stock FROM products WHERE id = $1', [product.id]);
    expect(prodRow.rows[0].stock).toBe(1);
  });

  it('allows only one of two concurrent checkouts for the last unit', async () => {
    const product = await insertProduct({ name: 'Last Unit', priceCents: 5000, stock: 1 });
    const { agent: a1 } = await registerCustomer('A1', 'a1@example.com');
    const { agent: a2 } = await registerCustomer('A2', 'a2@example.com');

    await a1.post('/api/cart/items').send({ productId: product.id, quantity: 1 });
    await a2.post('/api/cart/items').send({ productId: product.id, quantity: 1 });

    const payload = {
      shippingName: 'Buyer',
      shippingAddress: '100 First St',
      shippingPhone: '555-0400'
    };

    const [r1, r2] = await Promise.all([
      a1.post('/api/orders').send(payload),
      a2.post('/api/orders').send(payload)
    ]);

    const statuses = [r1.status, r2.status].sort();
    expect(statuses).toEqual([201, 409]);

    const prodRow = await query('SELECT stock FROM products WHERE id = $1', [product.id]);
    expect(prodRow.rows[0].stock).toBe(0);
  });
});

describe('Order Cancellation, Ownership, and Admin Status Transitions', () => {
  it('restores stock on cancel, blocks cancel after shipped, and isolates user orders', async () => {
    const admin = await createAdminAgent();
    const product = await insertProduct({ stock: 5, priceCents: 2000 });
    const { agent: userA } = await registerCustomer('User A', 'ua@example.com');
    const { agent: userB } = await registerCustomer('User B', 'ub@example.com');

    await userA.post('/api/cart/items').send({ productId: product.id, quantity: 2 });
    const orderRes = await userA.post('/api/orders').send({
      shippingName: 'User A',
      shippingAddress: '10 Pine St',
      shippingPhone: '555-0500'
    });
    const orderId = orderRes.body.order.id;

    expect((await userB.get(`/api/orders/${orderId}`)).status).toBe(404);
    expect((await userB.post(`/api/orders/${orderId}/cancel`)).status).toBe(404);

    const cancelRes = await userA.post(`/api/orders/${orderId}/cancel`);
    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.order.status).toBe('cancelled');
    expect((await query('SELECT stock FROM products WHERE id = $1', [product.id])).rows[0].stock).toBe(5);

    await userA.post('/api/cart/items').send({ productId: product.id, quantity: 1 });
    const order2 = (
      await userA.post('/api/orders').send({
        shippingName: 'User A',
        shippingAddress: '10 Pine St',
        shippingPhone: '555-0500'
      })
    ).body.order;

    expect(
      (await admin.patch(`/api/admin/orders/${order2.id}/status`).send({ status: 'shipped' })).status
    ).toBe(409);

    expect(
      (await admin.patch(`/api/admin/orders/${order2.id}/status`).send({ status: 'confirmed' }))
        .status
    ).toBe(200);
    expect(
      (await admin.patch(`/api/admin/orders/${order2.id}/status`).send({ status: 'shipped' })).status
    ).toBe(200);

    expect((await userA.post(`/api/orders/${order2.id}/cancel`)).status).toBe(409);

    expect(
      (await admin.patch(`/api/admin/orders/${order2.id}/status`).send({ status: 'invalid' }))
        .status
    ).toBe(400);
  });
});
