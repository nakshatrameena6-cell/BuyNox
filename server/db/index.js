import '../env.js';
import pg from 'pg';

const { Pool } = pg;

function getConnectionString() {
  if (process.env.NODE_ENV === 'test') {
    if (!process.env.TEST_DATABASE_URL) {
      throw new Error('TEST_DATABASE_URL must be set when NODE_ENV is test');
    }
    return process.env.TEST_DATABASE_URL;
  }
  if (!process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL must be set');
  }
  return process.env.DATABASE_URL;
}

export const pool = new Pool({
  connectionString: getConnectionString(),
  connectionTimeoutMillis: 5000
});

export function query(text, params) {
  return pool.query(text, params);
}

export function getClient() {
  return pool.connect();
}

export async function checkDatabaseConnection() {
  const client = await pool.connect();
  try {
    await client.query('SELECT 1');
  } finally {
    client.release();
  }
}

export async function closePool() {
  await pool.end();
}
