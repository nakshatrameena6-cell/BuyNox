import jwt from 'jsonwebtoken';
import { query } from '../db/index.js';
import { AppError } from '../errors.js';

export const COOKIE_NAME = 'buynox_token';

export function getJwtSecret() {
  if (process.env.JWT_SECRET) {
    return process.env.JWT_SECRET;
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error('JWT_SECRET must be set in production');
  }
  return 'dev-only-insecure-secret';
}

export function signAuthToken(user) {
  return jwt.sign({ sub: user.id, role: user.role }, getJwtSecret(), {
    expiresIn: '7d'
  });
}

function cookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/'
  };
}

export function setAuthCookie(res, token) {
  res.cookie(COOKIE_NAME, token, {
    ...cookieOptions(),
    maxAge: 7 * 24 * 60 * 60 * 1000
  });
}

export function clearAuthCookie(res) {
  res.clearCookie(COOKIE_NAME, cookieOptions());
}

export async function requireAuth(req, _res, next) {
  try {
    const token = req.cookies?.[COOKIE_NAME];
    if (!token) {
      return next(new AppError(401, 'Authentication required'));
    }

    let payload;
    try {
      payload = jwt.verify(token, getJwtSecret());
    } catch {
      return next(new AppError(401, 'Invalid or expired session'));
    }

    const { rows } = await query(
      'SELECT id, name, email, role, created_at FROM users WHERE id = $1',
      [payload.sub]
    );
    if (rows.length === 0) {
      return next(new AppError(401, 'Invalid or expired session'));
    }

    req.user = rows[0];
    return next();
  } catch (err) {
    return next(err);
  }
}

export function requireAdmin(req, _res, next) {
  if (!req.user || req.user.role !== 'admin') {
    return next(new AppError(403, 'Admin access required'));
  }
  return next();
}
