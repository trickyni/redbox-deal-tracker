import type { Deal } from './types';

const BASE = 'http://localhost:3001/api';

async function json<T>(res: Response): Promise<T> {
  if (!res.ok) {
    const text = await res.text().catch(() => res.statusText);
    throw new Error(text);
  }
  return res.json() as Promise<T>;
}

export const api = {
  getSites: () => fetch(`${BASE}/sites`).then((r) => json<Deal[]>(r)),

  addSite: (body: { name: string; url: string; category: string }) =>
    fetch(`${BASE}/sites`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }).then((r) => json<Deal>(r)),

  updateDeal: (id: string, patch: Partial<Deal>) =>
    fetch(`${BASE}/sites/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    }).then((r) => json<Deal>(r)),

  confirmDeal: (id: string) =>
    fetch(`${BASE}/sites/${id}/confirm`, { method: 'POST' }).then((r) => json<Deal>(r)),

  denyDeal: (id: string) =>
    fetch(`${BASE}/sites/${id}/deny`, { method: 'POST' }).then((r) => json<Deal>(r)),

  triggerScan: () =>
    fetch(`${BASE}/scan`, { method: 'POST' }).then((r) => json<{ message: string }>(r)),

  getScanStatus: () =>
    fetch(`${BASE}/scan/status`).then((r) =>
      json<{ running: boolean; lastScan: string | null; lastScanDurationMs: number | null; progress: { done: number; total: number }; fatalError: string | null; jinaQuotaExhausted: boolean }>(r),
    ),

  getScanLogs: () =>
    fetch(`${BASE}/scan/logs`).then((r) =>
      json<Array<{ id: number; siteId: string | null; siteName: string | null; level: string; message: string; createdAt: string }>>(r),
    ),

  cancelScan: () =>
    fetch(`${BASE}/scan/cancel`, { method: 'POST' }).then((r) => json<{ message: string }>(r)),

  exportSheets: () =>
    fetch(`${BASE}/export/sheets`, { method: 'POST' }).then((r) =>
      json<{ message: string; rows: number; sheetUrl: string }>(r),
    ),
};
