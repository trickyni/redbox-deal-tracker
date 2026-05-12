import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import pool from './client.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const schema = readFileSync(join(__dirname, '../..', 'schema.sql'), 'utf8');

await pool.query(schema);
console.log('Schema applied.');
await pool.end();
