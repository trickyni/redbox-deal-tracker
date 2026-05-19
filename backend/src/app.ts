import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { existsSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import sitesRouter from './routes/sites.js';
import scanRouter from './routes/scan.js';
import logsRouter from './routes/logs.js';
import exportRouter from './routes/export.js';

const app = express();

app.use(cors({ origin: /^http:\/\/localhost(:\d+)?$/ }));
app.use(express.json());
app.use(express.text({ type: 'text/csv' }));

app.use('/api/sites', sitesRouter);
app.use('/api/scan', scanRouter);
app.use('/api/logs', logsRouter);
app.use('/api/export', exportRouter);

app.get('/api/health', (_req, res) => res.json({ ok: true }));

const __dirname = dirname(fileURLToPath(import.meta.url));
const frontendDist = join(__dirname, '../..', 'frontend/dist');
if (existsSync(frontendDist)) {
  app.use(express.static(frontendDist));
  app.get('*', (_req, res) => res.sendFile(join(frontendDist, 'index.html')));
}

export default app;
