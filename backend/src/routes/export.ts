import { Router } from 'express';
import { google } from 'googleapis';
import { getAllDeals } from '../db/queries.js';

const router = Router();

function formatDate(value: string | Date | null | undefined): string {
  if (!value) return '—';
  const d = new Date(value);
  if (isNaN(d.getTime())) return String(value);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function formatDuration(start: string | Date | null | undefined, end: string | Date | null | undefined): string {
  const now = new Date();
  const endDate = end ? new Date(end) : null;
  const startDate = start ? new Date(start) : null;

  if (endDate && !isNaN(endDate.getTime())) {
    const msLeft = endDate.getTime() - now.getTime();
    const daysLeft = Math.ceil(msLeft / 86_400_000);
    if (daysLeft < 0) return 'Ended';
    if (daysLeft === 0) return 'Ends today';
    if (daysLeft === 1) return '1 day left';
    return `${daysLeft} days left`;
  }
  if (startDate && !isNaN(startDate.getTime())) {
    const msIn = now.getTime() - startDate.getTime();
    const daysIn = Math.floor(msIn / 86_400_000);
    if (daysIn >= 0) return `${daysIn}d ongoing`;
  }
  return '—';
}

// Column widths in pixels: Verified, Brand, Category, Event, Start, End, Duration
const COL_WIDTHS = [90, 230, 130, 160, 120, 120, 120];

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
        if (a.status === 'confirmed' && b.status !== 'confirmed') return -1;
        if (b.status === 'confirmed' && a.status !== 'confirmed') return 1;
        return 0;
      });

    const header = ['Verified', 'Brand', 'Category', 'Event', 'Start', 'End', 'Duration'];
    const rows = exportable.map((d) => {
      const safeName = d.name.replace(/"/g, '""');
      const safeUrl = (d.url ?? '').replace(/"/g, '""');
      return [
        d.status === 'confirmed' ? 'Yes' : 'No',
        `=HYPERLINK("${safeUrl}","${safeName}")`,
        d.category,
        d.event ?? '—',
        formatDate(d.startTime),
        formatDate(d.endTime),
        formatDuration(d.startTime, d.endTime),
      ];
    });

    // Write data
    await sheets.spreadsheets.values.update({
      spreadsheetId: sheetId,
      range: 'Sheet1!A1',
      valueInputOption: 'USER_ENTERED',
      requestBody: { values: [header, ...rows] },
    });

    // Resize columns
    const sheetMeta = await sheets.spreadsheets.get({ spreadsheetId: sheetId });
    const sheet = sheetMeta.data.sheets?.[0];
    const gridSheetId = sheet?.properties?.sheetId ?? 0;

    await sheets.spreadsheets.batchUpdate({
      spreadsheetId: sheetId,
      requestBody: {
        requests: COL_WIDTHS.map((px, i) => ({
          updateDimensionProperties: {
            range: { sheetId: gridSheetId, dimension: 'COLUMNS', startIndex: i, endIndex: i + 1 },
            properties: { pixelSize: px },
            fields: 'pixelSize',
          },
        })),
      },
    });

    const sheetUrl = `https://docs.google.com/spreadsheets/d/${sheetId}/edit`;
    res.json({ message: 'Exported', rows: rows.length, sheetUrl });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error('Sheets export error:', message);
    res.status(500).json({ error: message });
  }
});

export default router;
