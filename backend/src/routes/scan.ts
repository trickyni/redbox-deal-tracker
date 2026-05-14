import { Router } from 'express';
import { cancelScan, getCurrentSessionId, getScanStatus, runScan } from '../services/scanner.js';
import { getLogsForSession } from '../db/queries.js';

const router = Router();

router.get('/status', (_req, res) => {
  res.json(getScanStatus());
});

router.post('/', (_req, res) => {
  const status = getScanStatus();
  if (status.running) {
    return res.status(409).json({ error: 'Scan already in progress' });
  }
  void runScan().catch((err) => console.error('Scan error:', err));
  res.status(202).json({ message: 'Scan started' });
});

router.post('/cancel', (req, res) => {
  console.log('[cancel] requested from', req.headers['user-agent']?.slice(0, 40), req.ip);
  cancelScan();
  res.json({ message: 'Cancel requested' });
});

router.get('/logs', async (_req, res) => {
  const sessionId = getCurrentSessionId();
  if (!sessionId) return res.json([]);
  try {
    const logs = await getLogsForSession(sessionId);
    res.json(logs);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Database error' });
  }
});

export default router;
