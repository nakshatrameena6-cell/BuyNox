import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkDatabaseConnection, closePool, query } from './index.js';

const dir = path.dirname(fileURLToPath(import.meta.url));
const schemaSql = fs.readFileSync(path.join(dir, 'schema.sql'), 'utf8');

try {
  await checkDatabaseConnection();
  await query(schemaSql);
  console.log('Database schema initialized.');
} catch (err) {
  console.error('Database initialization failed:', err.message);
  process.exitCode = 1;
} finally {
  await closePool();
}
