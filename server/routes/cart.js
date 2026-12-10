import { Router } from 'express';
import { query } from '../db/index.js';
import { AppError } from '../errors.js';
import { requireAuth } from '../middleware/auth.js';
import {
  cartAddSchema,
  cartUpdateSchema,
  MAX_LINE_QUANTITY,
  parseBody,
  parseId
} from '../validation.js';

const router = Router();
router.use(requireAuth);

async function loadCart(userId) {
  const { rows } = await query(
    `SELECT
       ci.product_id,
       ci.quantity,
       p.name,
       p.price_cents,
       p.stock,
       p.category,
       p.image_url,
       p.is_active
     FROM cart_items ci
     JOIN products p ON p.id = ci.product_id
     WHERE ci.user_id = $1
     ORDER BY ci.product_id ASC`,
    [userId]
  );

  let totalCents = 0;
  let itemCount = 0;
  for (const item of rows) {
    totalCents += item.price_cents * item.quantity;
    itemCount += item.quantity;
  }

  return { items: rows, totalCents, itemCount };
}

router.get('/', async (req, res, next) => {
  try {
    const cart = await loadCart(req.user.id);
    return res.json(cart);
  } catch (err) {
    return next(err);
  }
});

router.post('/items', async (req, res, next) => {
  try {
    const { productId, quantity } = parseBody(cartAddSchema, req.body);

    const productRes = await query(
      'SELECT id, name, stock, is_active FROM products WHERE id = $1',
      [productId]
    );
    if (productRes.rows.length === 0 || !productRes.rows[0].is_active) {
      return next(new AppError(404, 'Product not found'));
    }

    const product = productRes.rows[0];
    const existingRes = await query(
      'SELECT quantity FROM cart_items WHERE user_id = $1 AND product_id = $2',
      [req.user.id, productId]
    );
    const currentQty = existingRes.rows[0]?.quantity ?? 0;
    const nextQty = currentQty + quantity;

    if (nextQty > MAX_LINE_QUANTITY) {
      return next(
        new AppError(409, `Maximum ${MAX_LINE_QUANTITY} units of ${product.name} allowed per order`)
      );
    }
    if (nextQty > product.stock) {
      return next(
        new AppError(409, `Only ${product.stock} unit(s) of ${product.name} available`)
      );
    }

    await query(
      `INSERT INTO cart_items (user_id, product_id, quantity)
       VALUES ($1, $2, $3)
       ON CONFLICT (user_id, product_id)
       DO UPDATE SET quantity = cart_items.quantity + EXCLUDED.quantity`,
      [req.user.id, productId, quantity]
    );

    const cart = await loadCart(req.user.id);
    return res.status(201).json(cart);
  } catch (err) {
    return next(err);
  }
});

router.patch('/items/:productId', async (req, res, next) => {
  try {
    const productId = parseId(req.params.productId, 'productId');
    const { quantity } = parseBody(cartUpdateSchema, req.body);

    const existingRes = await query(
      'SELECT quantity FROM cart_items WHERE user_id = $1 AND product_id = $2',
      [req.user.id, productId]
    );
    if (existingRes.rows.length === 0) {
      return next(new AppError(404, 'Cart item not found'));
    }

    const productRes = await query(
      'SELECT id, name, stock, is_active FROM products WHERE id = $1',
      [productId]
    );
    if (productRes.rows.length === 0 || !productRes.rows[0].is_active) {
      return next(new AppError(409, 'Product is no longer available'));
    }

    const product = productRes.rows[0];
    if (quantity > product.stock) {
      return next(
        new AppError(409, `Only ${product.stock} unit(s) of ${product.name} available`)
      );
    }

    await query(
      'UPDATE cart_items SET quantity = $1 WHERE user_id = $2 AND product_id = $3',
      [quantity, req.user.id, productId]
    );

    const cart = await loadCart(req.user.id);
    return res.json(cart);
  } catch (err) {
    return next(err);
  }
});

router.delete('/items/:productId', async (req, res, next) => {
  try {
    const productId = parseId(req.params.productId, 'productId');
    await query(
      'DELETE FROM cart_items WHERE user_id = $1 AND product_id = $2',
      [req.user.id, productId]
    );
    const cart = await loadCart(req.user.id);
    return res.json(cart);
  } catch (err) {
    return next(err);
  }
});

export default router;
