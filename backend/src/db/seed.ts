import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { parse as csvParse } from 'csv-parse/sync';
import { addSites } from './queries.js';
import pool from './client.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const csvPath = join(__dirname, '../../..', 'initial-website-list.csv');

const raw = readFileSync(csvPath, 'utf8');

const records = csvParse(raw, {
  columns: true,
  skip_empty_lines: true,
  trim: true,
}) as Array<Record<string, string>>;

const entries = records
  .map((r) => ({
    name: (r.Brand ?? r.name ?? '').trim(),
    url: (r.Link ?? r.url ?? '').trim(),
    category: (r.Category ?? r.category ?? '').trim(),
  }))
  .filter((e) => e.name && e.url && e.category);

console.log(`Parsed ${entries.length} entries from CSV`);

const inserted = await addSites(entries);
console.log(`Inserted ${inserted} new sites (duplicates skipped)`);

await pool.end();
