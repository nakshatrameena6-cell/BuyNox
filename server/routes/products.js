import { Router } from 'express';
import { query } from '../db/index.js';
import { AppError } from '../errors.js';
import { parseId, parseQuery, productsQuerySchema } from '../validation.js';

const router = Router();

const SORT_COLUMNS = {
  price: { column: 'price_cents', defaultOrder: 'ASC' },
  name: { column: 'name', defaultOrder: 'ASC' },
  newest: { column: 'created_at', defaultOrder: 'DESC' }
};

router.get('/products', async (req, res, next) => {
  try {
    const { q, category, minPrice, maxPrice, sort, order, page, limit } = parseQuery(
      productsQuerySchema,
      req.query
    );

    const conditions = ['is_active = TRUE'];
    const params = [];

    if (q) {
      params.push(`%${q}%`);
      conditions.push(`(name ILIKE $${params.length} OR description ILIKE $${params.length})`);
    }
    if (category) {
      params.push(category);
      conditions.push(`category = $${params.length}`);
    }
    if (minPrice !== undefined) {
      params.push(minPrice);
      conditions.push(`price_cents >= $${params.length}`);
    }
    if (maxPrice !== undefined) {
      params.push(maxPrice);
      conditions.push(`price_cents <= $${params.length}`);
    }

    const whereClause = conditions.join(' AND ');
    const sortSpec = SORT_COLUMNS[sort];
    const sortOrder = order ? order.toUpperCase() : sortSpec.defaultOrder;
    const offset = (page - 1) * limit;

    const countResult = await query(
      `SELECT COUNT(*)::int AS total FROM products WHERE ${whereClause}`,
      params
    );
    const total = countResult.rows[0].total;

    const dataParams = [...params, limit, offset];
    const { rows } = await query(
      `SELECT id, name, description, price_cents, stock, category, image_url, is_active, created_at, updated_at
       FROM products
       WHERE ${whereClause}
       ORDER BY ${sortSpec.column} ${sortOrder}, id DESC
       LIMIT $${dataParams.length - 1} OFFSET $${dataParams.length}`,
      dataParams
    );

    return res.json({
      products: rows,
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

router.get('/products/:id', async (req, res, next) => {
  try {
    const id = parseId(req.params.id);
    const { rows } = await query(
      `SELECT id, name, description, price_cents, stock, category, image_url, is_active, created_at, updated_at
       FROM products
       WHERE id = $1 AND is_active = TRUE`,
      [id]
    );

    if (rows.length === 0) {
      return next(new AppError(404, 'Product not found'));
    }

    return res.json({ product: rows[0] });
  } catch (err) {
    return next(err);
  }
});

router.get('/categories', async (_req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT DISTINCT category
       FROM products
       WHERE is_active = TRUE
       ORDER BY category ASC`
    );
    return res.json({ categories: rows.map((r) => r.category) });
  } catch (err) {
    return next(err);
  }
});

export default router;
