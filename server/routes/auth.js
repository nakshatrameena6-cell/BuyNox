import { Router } from 'express';
import bcrypt from 'bcryptjs';
import rateLimit from 'express-rate-limit';
import { query } from '../db/index.js';
import { AppError } from '../errors.js';
import {
  clearAuthCookie,
  requireAuth,
  setAuthCookie,
  signAuthToken
} from '../middleware/auth.js';
import { loginSchema, parseBody, registerSchema } from '../validation.js';

const router = Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: process.env.NODE_ENV === 'test' ? 1000 : 20,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, res) => {
    res.status(429).json({ error: 'Too many authentication attempts, please try again later' });
  }
});

router.post('/register', authLimiter, async (req, res, next) => {
  try {
    const { name, email, password } = parseBody(registerSchema, req.body);

    const existing = await query('SELECT id FROM users WHERE email = $1', [email]);
    if (existing.rows.length > 0) {
      return next(new AppError(409, 'Email is already registered'));
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const { rows } = await query(
      `INSERT INTO users (name, email, password_hash, role)
       VALUES ($1, $2, $3, 'user')
       RETURNING id, name, email, role, created_at`,
      [name, email, passwordHash]
    );

    const user = rows[0];
    const token = signAuthToken(user);
    setAuthCookie(res, token);

    return res.status(201).json({ user });
  } catch (err) {
    return next(err);
  }
});

router.post('/login', authLimiter, async (req, res, next) => {
  try {
    const { email, password } = parseBody(loginSchema, req.body);

    const { rows } = await query(
      'SELECT id, name, email, password_hash, role, created_at FROM users WHERE email = $1',
      [email]
    );
    if (rows.length === 0) {
      return next(new AppError(401, 'Invalid email or password'));
    }

    const userRow = rows[0];
    const valid = await bcrypt.compare(password, userRow.password_hash);
    if (!valid) {
      return next(new AppError(401, 'Invalid email or password'));
    }

    const user = {
      id: userRow.id,
      name: userRow.name,
      email: userRow.email,
      role: userRow.role,
      created_at: userRow.created_at
    };
    const token = signAuthToken(user);
    setAuthCookie(res, token);

    return res.json({ user });
  } catch (err) {
    return next(err);
  }
});

router.post('/logout', (_req, res) => {
  clearAuthCookie(res);
  res.json({ ok: true });
});

router.get('/me', requireAuth, (req, res) => {
  res.json({ user: req.user });
});

export default router;
