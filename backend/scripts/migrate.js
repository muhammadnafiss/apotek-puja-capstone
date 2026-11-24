import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { pool } from '../src/db.js';

const file = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../db/schema.sql');
try {
  await pool.query(readFileSync(file, 'utf8'));
  console.log('Migrasi database selesai.');
} catch (e) {
  console.error('Migrasi gagal:', e.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
