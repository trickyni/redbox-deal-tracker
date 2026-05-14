import { randomUUID } from 'crypto';
import { addLog, getSitesToScan, resetDeniedSites, upsertDealFromScan } from '../db/queries.js';
import { closeBrowser, fetchPageContent, hasSaleKeywords, initBrowser, isJinaQuotaExhausted, resetJinaState } from './crawler.js';
import { parseHTML } from './parser.js';
import { FatalScanError } from '../errors.js';

const FETCH_CONCURRENCY = parseInt(process.env.FETCH_CONCURRENCY ?? '3');
const AI_CONCURRENCY = parseInt(process.env.ANTHROPIC_CONCURRENCY ?? '2');
const TOKENS_PER_MIN = parseInt(process.env.ANTHROPIC_TOKENS_PER_MIN ?? '80000');
// Conservative avg input tokens per call; determines minimum gap between AI call starts.
const AVG_INPUT_TOKENS = 8_000;
const MIN_CALL_GAP_MS = Math.ceil((60_000 * AVG_INPUT_TOKENS) / TOKENS_PER_MIN);

// claude-haiku-4-5 pricing — verify at console.anthropic.com if rates change
const PRICE_INPUT_PER_TOK  = 0.80 / 1_000_000;
const PRICE_OUTPUT_PER_TOK = 4.00 / 1_000_000;
const PRICE_CACHE_WRITE    = 1.00 / 1_000_000;
const PRICE_CACHE_READ     = 0.08 / 1_000_000;

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

let _running = false;
let _cancelRequested = false;
let _currentSessionId: string | null = null;
let _lastScan: Date | null = null;
let _lastScanDurationMs: number | null = null;
let _progress: { done: number; total: number } = { done: 0, total: 0 };
let _fatalError: string | null = null;

// Serialised gate: enforces MIN_CALL_GAP_MS between consecutive AI call starts.
// Each acquireAiSlot() call chains onto the previous one, waits for the gap,
// then releases the chain so the next caller can proceed.
let _lastAiCallAt = 0;
let _aiGapChain: Promise<void> = Promise.resolve();

function acquireAiSlot(): Promise<void> {
  const prev = _aiGapChain;
  let release!: () => void;
  _aiGapChain = new Promise<void>((r) => (release = r));
  return prev.then(async () => {
    const wait = MIN_CALL_GAP_MS - (Date.now() - _lastAiCallAt);
    if (wait > 0) await sleep(wait);
    _lastAiCallAt = Date.now();
    release(); // unblock next caller; this worker's AI call now runs concurrently
  });
}

// Async queue: fetch workers push items, AI workers pull them.
class AsyncQueue<T> {
  private items: T[] = [];
  private waiters: Array<(v: T | null) => void> = [];
  private closed = false;

  push(item: T): void {
    if (this.waiters.length > 0) {
      this.waiters.shift()!(item);
    } else {
      this.items.push(item);
    }
  }

  close(): void {
    this.closed = true;
    for (const w of this.waiters) w(null);
    this.waiters = [];
  }

  async next(): Promise<T | null> {
    if (this.items.length > 0) return this.items.shift()!;
    if (this.closed) return null;
    return new Promise<T | null>((r) => this.waiters.push(r));
  }
}

// Runs fn over items with at most `concurrency` workers in flight at once.
async function withPool<T>(
  items: T[],
  concurrency: number,
  fn: (item: T) => Promise<void>,
): Promise<void> {
  const iter = items[Symbol.iterator]();
  async function worker() {
    for (let n = iter.next(); !n.done; n = iter.next()) {
      await fn(n.value);
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, worker));
}

export function getScanStatus() {
  return {
    running: _running,
    lastScan: _lastScan?.toISOString() ?? null,
    lastScanDurationMs: _lastScanDurationMs,
    progress: _progress,
    sessionId: _currentSessionId,
    fatalError: _fatalError,
    jinaQuotaExhausted: isJinaQuotaExhausted(),
  };
}

export function getCurrentSessionId() {
  return _currentSessionId;
}

export function cancelScan() {
  _cancelRequested = true;
}

interface AiTask {
  site: { id: string; url: string; denialNotes: string | null };
  content: string;
  source: 'direct' | 'playwright' | 'jina';
}

export async function runScan(): Promise<void> {
  if (_running) return;
  _running = true;
  _cancelRequested = false;
  _fatalError = null;
  _progress = { done: 0, total: 0 };
  _lastAiCallAt = 0;
  _aiGapChain = Promise.resolve();
  resetJinaState();

  const sessionId = randomUUID();
  _currentSessionId = sessionId;
  const _scanStartedAt = Date.now();

  try {
    await addLog(sessionId, null, 'info', 'Scan started');
    await initBrowser();
    await resetDeniedSites();

    const sites = await getSitesToScan();
    _progress.total = sites.length;
    await addLog(
      sessionId, null, 'info',
      `Scanning ${sites.length} site${sites.length !== 1 ? 's' : ''}`,
    );

    let sessionTotalInput = 0;
    let sessionTotalOutput = 0;
    let sessionTotalCacheCreate = 0;
    let sessionTotalCacheRead = 0;
    let sessionTotalCostUsd = 0;
    let sessionTotalDurationMs = 0;
    let sessionAiCalls = 0;

    const aiQueue = new AsyncQueue<AiTask>();

    // ── Fetch pool ──────────────────────────────────────────────────────────
    // Runs FETCH_CONCURRENCY fetches in parallel (direct, falling back to Jina).
    // Sites without sale keywords are resolved immediately; the rest are pushed to aiQueue.
    const fetchPool = withPool(sites, FETCH_CONCURRENCY, async (site) => {
      if (_cancelRequested) return;
      await addLog(sessionId, site.id, 'info', `Fetching ${site.url}`);
      try {
        const { text, source } = await fetchPageContent(site.url);

        const { found, matches } = hasSaleKeywords(text);
        if (!found) {
          await upsertDealFromScan(site.id, {
            saleActive: false, event: null, startTime: null, endTime: null, status: 'unverified',
          });
          await addLog(sessionId, site.id, 'info', 'No sale keywords — skipped AI');
          _progress.done++;
          return;
        }

        const viaNote = source === 'jina' ? ' — via jina' : source === 'playwright' ? ' — via playwright' : '';
        await addLog(sessionId, site.id, 'info', `Sale keywords found: ${matches.slice(0, 4).join(', ')} — sending to AI${viaNote}`);
        aiQueue.push({ site, content: text, source });
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        if (err instanceof FatalScanError && !_fatalError) {
          _fatalError = message;
          _cancelRequested = true;
          await addLog(sessionId, null, 'error', message);
          aiQueue.close();
        }
        await addLog(sessionId, site.id, 'error', `Failed: ${message}`);
        await upsertDealFromScan(site.id, {
          saleActive: false, event: null, startTime: null, endTime: null,
          status: 'error', errorMessage: message,
        });
        _progress.done++;
      }
    }).then(() => aiQueue.close());

    // ── AI consumer workers ─────────────────────────────────────────────────
    // AI_CONCURRENCY workers drain aiQueue. acquireAiSlot() serialises the
    // minimum gap so the token rate limit is respected across all workers.
    const aiPool = Promise.all(
      Array.from({ length: AI_CONCURRENCY }, async () => {
        for (;;) {
          const task = await aiQueue.next();
          if (task === null || _cancelRequested) break;

          await acquireAiSlot();

          try {
            const result = await parseHTML(task.content, task.site.url, !!task.site.denialNotes, task.source);
            await upsertDealFromScan(task.site.id, { ...result, status: 'unverified' });
            const resultMsg = result.saleActive
              ? result.event ? `Active sale detected: "${result.event}"` : 'Active sale detected'
              : 'No active sale found';
            await addLog(sessionId, task.site.id, 'info', resultMsg);
            const u = result.usage;
            const callCost =
              u.inputTokens         * PRICE_INPUT_PER_TOK +
              u.outputTokens        * PRICE_OUTPUT_PER_TOK +
              u.cacheCreationTokens * PRICE_CACHE_WRITE +
              u.cacheReadTokens     * PRICE_CACHE_READ;
            sessionTotalInput       += u.inputTokens;
            sessionTotalOutput      += u.outputTokens;
            sessionTotalCacheCreate += u.cacheCreationTokens;
            sessionTotalCacheRead   += u.cacheReadTokens;
            sessionTotalCostUsd     += callCost;
            sessionTotalDurationMs  += result.durationMs;
            sessionAiCalls++;
            await addLog(
              sessionId, task.site.id, 'info',
              `Analyzed in ${result.durationMs}ms — ~$${callCost.toFixed(4)}`,
            );
          } catch (err) {
            const message = err instanceof Error ? err.message : String(err);
            if (err instanceof FatalScanError && !_fatalError) {
              _fatalError = message;
              _cancelRequested = true;
              await addLog(sessionId, null, 'error', message);
              aiQueue.close();
            }
            await addLog(sessionId, task.site.id, 'error', `Failed: ${message}`);
            await upsertDealFromScan(task.site.id, {
              saleActive: false, event: null, startTime: null, endTime: null,
              status: 'error', errorMessage: message,
            });
          }
          _progress.done++;
        }
      }),
    );

    await Promise.all([fetchPool, aiPool]);

    await addLog(
      sessionId, null, 'info',
      `${sessionAiCalls} site${sessionAiCalls !== 1 ? 's' : ''} analyzed — total AI cost ~$${sessionTotalCostUsd.toFixed(2)}`,
    );
    if (_fatalError) {
      await addLog(sessionId, null, 'info', 'Scan stopped due to fatal error — completed results preserved');
    } else if (_cancelRequested) {
      await addLog(sessionId, null, 'info', 'Scan cancelled by user');
    } else {
      _lastScan = new Date();
      _lastScanDurationMs = Date.now() - _scanStartedAt;
      await addLog(sessionId, null, 'info', 'Scan complete');
    }
  } finally {
    await closeBrowser();
    _running = false;
    _currentSessionId = null;
  }
}
