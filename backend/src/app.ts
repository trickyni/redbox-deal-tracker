import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import sitesRouter from './routes/sites.js';
import scanRouter from './routes/scan.js';
import logsRouter from './routes/logs.js';
import exportRouter from './routes/export.js';

const app = express();

app.use(cors({ origin: ['http://localhost:5173', 'http://localhost:5174', 'http://localhost:4173'] }));
app.use(express.json());
app.use(express.text({ type: 'text/csv' }));

app.use('/api/sites', sitesRouter);
app.use('/api/scan', scanRouter);
app.use('/api/logs', logsRouter);
app.use('/api/export', exportRouter);

app.get('/api/health', (_req, res) => res.json({ ok: true }));

export default app;
