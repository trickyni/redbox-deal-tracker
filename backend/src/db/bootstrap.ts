import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { parse as csvParse } from 'csv-parse/sync';
import pool from './client.js';
import { addSites } from './queries.js';

const __dirname = dirname(fileURLToPath(import.meta.url));

export async function bootstrap(): Promise<void> {
  const schema = readFileSync(join(__dirname, '../..', 'schema.sql'), 'utf8');
  await pool.query(schema);
  console.log('Schema applied.');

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

  const inserted = await addSites(entries);
  if (inserted > 0) console.log(`Seeded ${inserted} new sites from CSV.`);
}
