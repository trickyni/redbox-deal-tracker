import 'dotenv/config';
import { FatalScanError } from '../errors.js';

const JINA_BASE = 'https://r.jina.ai';

// Jina returns clean markdown — no scripts, styles, or nav cruft.
// Optional API key for higher rate limits (free tier works without one).
const headers: Record<string, string> = {
  'X-Return-Format': 'markdown',
  'Accept': 'text/plain',
};
if (process.env.JINA_API_KEY) {
  headers['Authorization'] = `Bearer ${process.env.JINA_API_KEY}`;
}

const SALE_KEYWORDS = [
  '% off', '%off', 'discount', 'promo', 'coupon', 'clearance',
  'save up to', 'flash', 'limited time', 'limited', 'buy one', 'voucher',
  'special offer', 'today only', 'ends soon', 'extra off',
  'christmas', 'spring', 'summer', 'winter', 'fall', 'holiday',
  'thanksgivings', "mother's day", 'valentine', "valentine's", 'valentines',
  'black friday', 'new year', "new year's",
];

export function hasSaleKeywords(content: string): { found: boolean; matches: string[] } {
  const lower = content.toLowerCase();
  const matches = SALE_KEYWORDS.filter((kw) => lower.includes(kw));
  return { found: matches.length > 0, matches };
}

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export async function fetchPageContent(url: string): Promise<string> {
  const MAX_RETRIES = 3;
  let backoff = 10_000;

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    const response = await fetch(`${JINA_BASE}/${url}`, {
      headers,
      signal: AbortSignal.timeout(30_000),
    });

    if (response.status === 429) {
      if (attempt === MAX_RETRIES) throw new Error('JINA rate limit reached — retries exhausted for this site.');
      const retryAfter = parseInt(response.headers.get('retry-after') ?? '0') * 1000;
      await sleep(retryAfter || backoff);
      backoff *= 2;
      continue;
    }

    if (response.status === 402) {
      throw new FatalScanError('JINA API quota exhausted — check your usage at https://jina.ai/api-dashboard/.');
    }

    if (!response.ok) {
      throw new Error(`JINA returned HTTP ${response.status} — site could not be fetched.`);
    }

    const text = await response.text();
    return text.slice(0, 50_000); // keyword scan sees full page; parser truncates to token budget
  }

  throw new Error('Jina: max retries exceeded');
}
