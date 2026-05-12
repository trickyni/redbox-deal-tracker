import { Router } from 'express';
import { parse as csvParse } from 'csv-parse/sync';
import {
  addSite,
  addSites,
  getAllDeals,
  getDealById,
  setDealStatus,
  updateDealManual,
} from '../db/queries.js';

const router = Router();

// GET /api/sites — all sites with deal data
router.get('/', async (_req, res) => {
  try {
    const deals = await getAllDeals();
    res.json(deals);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Database error' });
  }
});

// POST /api/sites — add one site
router.post('/', async (req, res) => {
  const { name, url, category } = req.body as {
    name?: string;
    url?: string;
    category?: string;
  };
  if (!name || !url || !category) {
    return res.status(400).json({ error: 'name, url and category are required' });
  }
  try {
    const deal = await addSite(name.trim(), url.trim(), category.trim());
    res.status(201).json(deal);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('unique') || msg.includes('duplicate')) {
      return res.status(409).json({ error: 'URL already exists' });
    }
    console.error(err);
    res.status(500).json({ error: 'Database error' });
  }
});

// POST /api/sites/import — bulk CSV import
// Body: text/csv with columns name,url,category (header row optional)
router.post('/import', async (req, res) => {
  try {
    const body = typeof req.body === 'string' ? req.body : JSON.stringify(req.body);
    const records = csvParse(body, {
      columns: true,
      skip_empty_lines: true,
      trim: true,
      // also accept header-free CSVs by checking first row
    }) as Array<Record<string, string>>;

    const entries = records
      .map((r) => ({
        name: (r.name ?? r.Name ?? r.Brand ?? r.brand ?? '').trim(),
        url: (r.url ?? r.URL ?? r.Link ?? r.link ?? '').trim(),
        category: (r.category ?? r.Category ?? r.Category ?? '').trim(),
      }))
      .filter((e) => e.name && e.url && e.category);

    if (!entries.length) {
      return res.status(400).json({ error: 'No valid rows found' });
    }

    const inserted = await addSites(entries);
    res.json({ inserted, total: entries.length });
  } catch (err) {
    console.error(err);
    res.status(400).json({ error: 'Failed to parse CSV' });
  }
});

// PATCH /api/sites/:id — manual cell edit
router.patch('/:id', async (req, res) => {
  const { id } = req.params;
  const { saleActive, event, startTime, endTime, name, category } = req.body as {
    saleActive?: boolean;
    event?: string | null;
    startTime?: string | null;
    endTime?: string | null;
    name?: string;
    category?: string;
  };
  try {
    const deal = await updateDealManual(id, {
      saleActive,
      event,
      startTime,
      endTime,
      name,
      category,
    });
    if (!deal) return res.status(404).json({ error: 'Not found' });
    res.json(deal);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Database error' });
  }
});

// POST /api/sites/:id/confirm — toggle confirmed
router.post('/:id/confirm', async (req, res) => {
  const { id } = req.params;
  try {
    const current = await getDealById(id);
    if (!current) return res.status(404).json({ error: 'Not found' });
    const next = current.status === 'confirmed' ? 'unverified' : 'confirmed';
    const deal = await setDealStatus(id, next);
    res.json(deal);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Database error' });
  }
});

// POST /api/sites/:id/deny — toggle denied
router.post('/:id/deny', async (req, res) => {
  const { id } = req.params;
  try {
    const current = await getDealById(id);
    if (!current) return res.status(404).json({ error: 'Not found' });
    const next = current.status === 'denied' ? 'unverified' : 'denied';
    const deal = await setDealStatus(id, next);
    res.json(deal);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Database error' });
  }
});

export default router;
