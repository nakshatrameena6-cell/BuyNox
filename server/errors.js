import { ZodError } from 'zod';

export class AppError extends Error {
  constructor(status, message, fields) {
    super(message);
    this.status = status;
    this.fields = fields;
  }
}

export function formatZodError(err) {
  const fields = {};
  for (const issue of err.issues) {
    const key = issue.path.length > 0 ? issue.path.join('.') : '_root';
    if (!fields[key]) {
      fields[key] = issue.message;
    }
  }
  return fields;
}

export function errorHandler(err, _req, res, _next) {
  if (err instanceof ZodError) {
    return res.status(400).json({
      error: 'Validation failed',
      fields: formatZodError(err)
    });
  }

  if (err instanceof AppError) {
    const body = { error: err.message };
    if (err.fields) {
      body.fields = err.fields;
    }
    return res.status(err.status).json(body);
  }

  if (err?.code === '23505') {
    return res.status(409).json({ error: 'Resource already exists' });
  }

  console.error('Unhandled error:', err);
  return res.status(500).json({ error: 'Internal server error' });
}
