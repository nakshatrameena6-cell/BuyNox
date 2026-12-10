import { Router } from 'express';
import { getClient, query } from '../db/index.js';
import { attachOrderItems, restoreStockForOrder } from '../db/orders.js';
import { AppError } from '../errors.js';
import { requireAuth } from '../middleware/auth.js';
import {
  checkoutSchema,
  MAX_LINE_QUANTITY,
  parseBody,
  parseId
} from '../validation.js';

const router = Router();
router.use(requireAuth);

router.post('/', async (req, res, next) => {
  const client = await getClient();
  let committed = false;

  try {
    const { shippingName, shippingAddress, shippingPhone } = parseBody(
      checkoutSchema,
      req.body
    );

    await client.query('BEGIN');

    const cartRes = await client.query(
      `SELECT product_id, quantity
       FROM cart_items
       WHERE user_id = $1
       ORDER BY product_id ASC`,
      [req.user.id]
    );

    if (cartRes.rows.length === 0) {
      throw new AppError(400, 'Your cart is empty');
    }

    const productIds = cartRes.rows.map((r) => r.product_id);
    // Lock product rows in consistent ID order so concurrent checkouts serialize safely.
    const productsRes = await client.query(
      `SELECT id, name, price_cents, stock, is_active
       FROM products
       WHERE id = ANY($1::int[])
       ORDER BY id ASC
       FOR UPDATE`,
      [productIds]
    );

    const productMap = new Map(productsRes.rows.map((p) => [p.id, p]));
    let totalCents = 0;
    const orderLines = [];

    for (const line of cartRes.rows) {
      const product = productMap.get(line.product_id);
      if (!product || !product.is_active) {
        throw new AppError(409, 'A product in your cart is no longer available');
      }
      if (line.quantity > MAX_LINE_QUANTITY) {
        throw new AppError(
          409,
          `Maximum ${MAX_LINE_QUANTITY} units of ${product.name} allowed per order`
        );
      }
      if (line.quantity > product.stock) {
        throw new AppError(
          409,
          `Insufficient stock for ${product.name}: ${product.stock} available`
        );
      }

      totalCents += product.price_cents * line.quantity;
      orderLines.push({
        productId: product.id,
        productName: product.name,
        unitPriceCents: product.price_cents,
        quantity: line.quantity
      });
    }

    for (const line of orderLines) {
      await client.query(
        `UPDATE products
         SET stock = stock - $1, updated_at = NOW()
         WHERE id = $2`,
        [line.quantity, line.productId]
      );
    }

    const orderRes = await client.query(
      `INSERT INTO orders (user_id, status, total_cents, shipping_name, shipping_address, shipping_phone)
       VALUES ($1, 'pending', $2, $3, $4, $5)
       RETURNING *`,
      [req.user.id, totalCents, shippingName, shippingAddress, shippingPhone]
    );
    const order = orderRes.rows[0];

    const insertedItems = [];
    for (const line of orderLines) {
      const itemRes = await client.query(
        `INSERT INTO order_items (order_id, product_id, product_name, unit_price_cents, quantity)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING id, order_id, product_id, product_name, unit_price_cents, quantity`,
        [order.id, line.productId, line.productName, line.unitPriceCents, line.quantity]
      );
      insertedItems.push(itemRes.rows[0]);
    }

    await client.query('DELETE FROM cart_items WHERE user_id = $1', [req.user.id]);
    await client.query('COMMIT');
    committed = true;

    return res.status(201).json({ order: { ...order, items: insertedItems } });
  } catch (err) {
    if (!committed) {
      await client.query('ROLLBACK').catch(() => {});
    }
    return next(err);
  } finally {
    client.release();
  }
});

router.get('/', async (req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT *
       FROM orders
       WHERE user_id = $1
       ORDER BY created_at DESC, id DESC`,
      [req.user.id]
    );
    const orders = await attachOrderItems(rows);
    return res.json({ orders });
  } catch (err) {
    return next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const id = parseId(req.params.id);
    const { rows } = await query(
      'SELECT * FROM orders WHERE id = $1 AND user_id = $2',
      [id, req.user.id]
    );
    if (rows.length === 0) {
      return next(new AppError(404, 'Order not found'));
    }
    const [order] = await attachOrderItems(rows);
    return res.json({ order });
  } catch (err) {
    return next(err);
  }
});

router.post('/:id/cancel', async (req, res, next) => {
  const client = await getClient();
  let committed = false;

  try {
    const id = parseId(req.params.id);
    await client.query('BEGIN');

    const { rows } = await client.query(
      'SELECT * FROM orders WHERE id = $1 AND user_id = $2 FOR UPDATE',
      [id, req.user.id]
    );
    if (rows.length === 0) {
      throw new AppError(404, 'Order not found');
    }

    const existing = rows[0];
    if (existing.status !== 'pending') {
      throw new AppError(409, 'Only pending orders can be cancelled');
    }

    await restoreStockForOrder(client, id);

    const updatedRes = await client.query(
      `UPDATE orders
       SET status = 'cancelled', updated_at = NOW()
       WHERE id = $1
       RETURNING *`,
      [id]
    );

    await client.query('COMMIT');
    committed = true;

    const [order] = await attachOrderItems(updatedRes.rows);
    return res.json({ order });
  } catch (err) {
    if (!committed) {
      await client.query('ROLLBACK').catch(() => {});
    }
    return next(err);
  } finally {
    client.release();
  }
});

export default router;
