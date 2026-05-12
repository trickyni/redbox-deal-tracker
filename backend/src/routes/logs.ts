import { Router } from 'express';
import { getRecentLogs } from '../db/queries.js';

const router = Router();

// GET /api/logs?limit=200
router.get('/', async (req, res) => {
  const limit = Math.min(Number(req.query.limit) || 1000, 5000);
  try {
    const logs = await getRecentLogs(limit);
    res.json(logs);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Database error' });
  }
});

export default router;
