import { Router } from 'express';
import { getClient, query } from '../db/index.js';
import { attachOrderItems, restoreStockForOrder } from '../db/orders.js';
import { AppError } from '../errors.js';
import { requireAdmin, requireAuth } from '../middleware/auth.js';
import {
  adminOrdersQuerySchema,
  adminOrderStatusSchema,
  adminProductCreateSchema,
  adminProductUpdateSchema,
  parseBody,
  parseId,
  parseQuery
} from '../validation.js';

const router = Router();
router.use(requireAuth, requireAdmin);

const ALLOWED_TRANSITIONS = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['shipped', 'cancelled'],
  shipped: ['delivered'],
  delivered: [],
  cancelled: []
};

router.get('/products', async (_req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT id, name, description, price_cents, stock, category, image_url, is_active, created_at, updated_at
       FROM products
       ORDER BY created_at DESC, id DESC`
    );
    return res.json({ products: rows });
  } catch (err) {
    return next(err);
  }
});

router.post('/products', async (req, res, next) => {
  try {
    const data = parseBody(adminProductCreateSchema, req.body);
    const { rows } = await query(
      `INSERT INTO products (name, description, price_cents, stock, category, image_url, is_active)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [
        data.name,
        data.description,
        data.priceCents,
        data.stock,
        data.category,
        data.imageUrl ?? null,
        data.isActive ?? true
      ]
    );
    return res.status(201).json({ product: rows[0] });
  } catch (err) {
    return next(err);
  }
});

router.patch('/products/:id', async (req, res, next) => {
  try {
    const id = parseId(req.params.id);
    const data = parseBody(adminProductUpdateSchema, req.body);

    const fieldMap = {
      name: 'name',
      description: 'description',
      priceCents: 'price_cents',
      stock: 'stock',
      category: 'category',
      imageUrl: 'image_url',
      isActive: 'is_active'
    };

    const sets = [];
    const params = [];
    for (const [key, column] of Object.entries(fieldMap)) {
      if (data[key] !== undefined) {
        params.push(data[key]);
        sets.push(`${column} = $${params.length}`);
      }
    }

    sets.push('updated_at = NOW()');
    params.push(id);

    const { rows } = await query(
      `UPDATE products
       SET ${sets.join(', ')}
       WHERE id = $${params.length}
       RETURNING *`,
      params
    );

    if (rows.length === 0) {
      return next(new AppError(404, 'Product not found'));
    }

    return res.json({ product: rows[0] });
  } catch (err) {
    return next(err);
  }
});

router.delete('/products/:id', async (req, res, next) => {
  try {
    const id = parseId(req.params.id);
    const existing = await query('SELECT id FROM products WHERE id = $1', [id]);
    if (existing.rows.length === 0) {
      return next(new AppError(404, 'Product not found'));
    }

    const ordered = await query(
      'SELECT 1 FROM order_items WHERE product_id = $1 LIMIT 1',
      [id]
    );

    if (ordered.rows.length > 0) {
      const { rows } = await query(
        `UPDATE products
         SET is_active = FALSE, updated_at = NOW()
         WHERE id = $1
         RETURNING *`,
        [id]
      );
      return res.json({ deleted: 'soft', product: rows[0] });
    }

    await query('DELETE FROM products WHERE id = $1', [id]);
    return res.json({ deleted: 'hard', id });
  } catch (err) {
    return next(err);
  }
});

router.get('/orders', async (req, res, next) => {
  try {
    const { status, page, limit } = parseQuery(adminOrdersQuerySchema, req.query);
    const params = [];
    let whereClause = '';
    if (status) {
      params.push(status);
      whereClause = 'WHERE o.status = $1';
    }

    const countRes = await query(
      `SELECT COUNT(*)::int AS total FROM orders o ${whereClause}`,
      params
    );
    const total = countRes.rows[0].total;
    const offset = (page - 1) * limit;

    const dataParams = [...params, limit, offset];
    const { rows } = await query(
      `SELECT o.*, u.name AS user_name, u.email AS user_email
       FROM orders o
       JOIN users u ON u.id = o.user_id
       ${whereClause}
       ORDER BY o.created_at DESC, o.id DESC
       LIMIT $${dataParams.length - 1} OFFSET $${dataParams.length}`,
      dataParams
    );

    const orders = await attachOrderItems(rows);
    return res.json({
      orders,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit))
      }
    });
  } catch (err) {
    return next(err);
  }
});

router.patch('/orders/:id/status', async (req, res, next) => {
  const client = await getClient();
  let committed = false;

  try {
    const id = parseId(req.params.id);
    const { status: nextStatus } = parseBody(adminOrderStatusSchema, req.body);

    await client.query('BEGIN');

    const { rows } = await client.query(
      'SELECT * FROM orders WHERE id = $1 FOR UPDATE',
      [id]
    );
    if (rows.length === 0) {
      throw new AppError(404, 'Order not found');
    }

    const current = rows[0];
    const allowed = ALLOWED_TRANSITIONS[current.status] ?? [];
    if (!allowed.includes(nextStatus)) {
      throw new AppError(
        409,
        `Cannot transition order from ${current.status} to ${nextStatus}`
      );
    }

    if (nextStatus === 'cancelled') {
      await restoreStockForOrder(client, id);
    }

    const updatedRes = await client.query(
      `UPDATE orders
       SET status = $1, updated_at = NOW()
       WHERE id = $2
       RETURNING *`,
      [nextStatus, id]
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

router.get('/stats', async (_req, res, next) => {
  try {
    const summaryRes = await query(
      `SELECT
         COUNT(*)::int AS total_orders,
         COALESCE(SUM(total_cents) FILTER (WHERE status <> 'cancelled'), 0)::bigint AS revenue_cents
       FROM orders`
    );

    const lowStockRes = await query(
      `SELECT id, name, stock, category, price_cents
       FROM products
       WHERE is_active = TRUE AND stock <= 5
       ORDER BY stock ASC, id ASC`
    );

    return res.json({
      totalOrders: summaryRes.rows[0].total_orders,
      revenueCents: Number(summaryRes.rows[0].revenue_cents),
      lowStockProducts: lowStockRes.rows
    });
  } catch (err) {
    return next(err);
  }
});

export default router;
