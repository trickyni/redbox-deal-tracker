import { Router } from 'express';
import { google } from 'googleapis';
import { getAllDeals } from '../db/queries.js';

const router = Router();

router.post('/sheets', async (_req, res) => {
  const keyJson = process.env.GOOGLE_SERVICE_ACCOUNT_KEY;
  const sheetId = process.env.GOOGLE_SHEET_ID;

  if (!keyJson || !sheetId) {
    return res.status(503).json({
      error: 'Google Sheets not configured. Set GOOGLE_SERVICE_ACCOUNT_KEY and GOOGLE_SHEET_ID in .env',
    });
  }

  try {
    const credentials = JSON.parse(keyJson);
    const auth = new google.auth.GoogleAuth({
      credentials,
      scopes: ['https://www.googleapis.com/auth/spreadsheets'],
    });
    const sheets = google.sheets({ version: 'v4', auth });

    const allDeals = await getAllDeals();

    const exportable = allDeals
      .filter((d) => d.saleActive && d.status !== 'denied')
      .sort((a, b) => {
        // Confirmed rows first
        if (a.status === 'confirmed' && b.status !== 'confirmed') return -1;
        if (b.status === 'confirmed' && a.status !== 'confirmed') return 1;
        return 0;
      });

    const header = ['Brand', 'URL', 'Category', 'Event', 'Start', 'End', 'Verified'];
    const rows = exportable.map((d) => [
      d.name,
      d.url,
      d.category,
      d.event ?? '',
      d.startTime ?? '',
      d.endTime ?? '',
      d.status === 'confirmed' ? 'Yes' : 'No',
    ]);

    await sheets.spreadsheets.values.update({
      spreadsheetId: sheetId,
      range: 'Sheet1!A1',
      valueInputOption: 'RAW',
      requestBody: { values: [header, ...rows] },
    });

    res.json({ message: 'Exported', rows: rows.length });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error('Sheets export error:', message);
    res.status(500).json({ error: message });
  }
});

export default router;
