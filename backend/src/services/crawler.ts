import 'dotenv/config';
import * as cheerio from 'cheerio';
import { chromium } from 'playwright-extra';
import StealthPlugin from 'puppeteer-extra-plugin-stealth';

chromium.use(StealthPlugin());

// ── Jina ──────────────────────────────────────────────────────────────────────
const JINA_BASE = 'https://r.jina.ai';
const jinaHeaders: Record<string, string> = {
  'X-Return-Format': 'markdown',
  'Accept': 'text/plain',
};
if (process.env.JINA_API_KEY) {
  jinaHeaders['Authorization'] = `Bearer ${process.env.JINA_API_KEY}`;
}

// ── Feature flags ─────────────────────────────────────────────────────────────
const PLAYWRIGHT_ENABLED = process.env.PLAYWRIGHT_ENABLED === 'true';

// ── Keywords ──────────────────────────────────────────────────────────────────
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

// ── Types ─────────────────────────────────────────────────────────────────────
export type FetchSource = 'direct' | 'playwright' | 'jina';

// ── State ─────────────────────────────────────────────────────────────────────
let _jinaQuotaExhausted = false;
let _browser: Awaited<ReturnType<typeof chromium.launch>> | null = null;

export function resetJinaState() { _jinaQuotaExhausted = false; }
export function isJinaQuotaExhausted() { return _jinaQuotaExhausted; }

export async function initBrowser() {
  if (!PLAYWRIGHT_ENABLED || _browser) return;
  _browser = await chromium.launch({ headless: true });
}

export async function closeBrowser() {
  if (_browser) { await _browser.close(); _browser = null; }
}

// ── Helpers ───────────────────────────────────────────────────────────────────
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

// ── Fetch strategies ──────────────────────────────────────────────────────────
async function fetchDirect(url: string): Promise<string> {
  const MAX_RETRIES = 3;
  let backoff = 5_000;

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.5',
      },
      signal: AbortSignal.timeout(30_000),
    });

    if (response.status === 429) {
      if (attempt === MAX_RETRIES) throw new Error('Rate limited — retries exhausted.');
      const retryAfter = parseInt(response.headers.get('retry-after') ?? '0') * 1000;
      await sleep(retryAfter || backoff);
      backoff *= 2;
      continue;
    }

    if (response.status === 403 || response.status === 503) throw new Error(`blocked:${response.status}`);
    if (!response.ok) throw new Error(`HTTP ${response.status} — site could not be fetched.`);

    const html = await response.text();
    const $ = cheerio.load(html);
    $('script, style, nav, footer, noscript, iframe, svg').remove();
    const text = $('body').text().replace(/\s+/g, ' ').trim();

    if (text.length < 200) throw new Error('blocked:empty');
    return text.slice(0, 200_000);
  }

  throw new Error('Max retries exceeded');
}

async function fetchPlaywright(url: string): Promise<string> {
  if (!_browser) throw new Error('blocked:no-browser');
  const page = await _browser.newPage();
  try {
    const res = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30_000 });
    if (res?.status() === 403 || res?.status() === 503) throw new Error(`blocked:${res.status()}`);
    const text = await page.evaluate(() => {
      document.querySelectorAll('script,style,nav,footer,noscript,iframe,svg')
        .forEach((el) => el.remove());
      return (document.body?.innerText ?? '').replace(/\s+/g, ' ').trim();
    });
    if (text.length < 200) throw new Error('blocked:empty');
    return text.slice(0, 200_000);
  } finally {
    await page.close();
  }
}

async function fetchJina(url: string): Promise<string> {
  const MAX_RETRIES = 3;
  let backoff = 10_000;

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    const response = await fetch(`${JINA_BASE}/${url}`, {
      headers: jinaHeaders,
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
      _jinaQuotaExhausted = true;
      throw new Error('Jina quota exhausted — site skipped. Check usage at https://jina.ai/api-dashboard/.');
    }

    if (!response.ok) throw new Error(`JINA returned HTTP ${response.status} — site could not be fetched.`);

    const text = await response.text();
    return text.slice(0, 50_000);
  }

  throw new Error('Jina: max retries exceeded');
}

// ── Public entry point ────────────────────────────────────────────────────────
export async function fetchPageContent(url: string): Promise<{ text: string; source: FetchSource }> {
  // 1. Direct fetch
  try {
    return { text: await fetchDirect(url), source: 'direct' };
  } catch (err) {
    if (!(err instanceof Error) || !err.message.startsWith('blocked:')) throw err;
  }

  // 2. Playwright (if enabled)
  if (PLAYWRIGHT_ENABLED && _browser) {
    try {
      return { text: await fetchPlaywright(url), source: 'playwright' };
    } catch (err) {
      if (!(err instanceof Error) || !err.message.startsWith('blocked:')) throw err;
    }
  }

  // 3. Jina fallback
  if (_jinaQuotaExhausted) throw new Error('Jina quota exhausted — site skipped.');
  return { text: await fetchJina(url), source: 'jina' };
}
