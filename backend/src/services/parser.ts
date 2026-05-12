import Anthropic from '@anthropic-ai/sdk';
import 'dotenv/config';
import { FatalScanError } from '../errors.js';

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

const SYSTEM_PROMPT = `You are a sale detection assistant. Given the text content of a retail website's front page, determine if there is currently an active sale, discount, or promotional event.

Look for: sale banners, countdown timers, promotional headings, discount codes, and "% off" announcements tied to a specific limited-time promotion.

To flag sale_active as true, the page must show at least ONE of: a named sale event (e.g. "Black Friday Sale"), a countdown timer, an explicit end date, or a % off discount that is clearly time-limited (not a standing everyday price).

Do NOT flag:
- Permanent clearance sections or standing "Sale" category pages — only time-limited promotional events qualify.
- Navigation menu items such as "Sale", "Deals", or "Offers" — these are permanent site sections, not events.
- Free shipping promotions of any kind — neither permanent nor limited-time free shipping qualifies as a sale event.
- Welcome deals, first-purchase discounts, credit card sign-up offers, referral bonuses, and new membership discounts.
- Membership or loyalty club discounts — any promotion that requires a membership card, club card, loyalty card, store card, rewards account, or subscription to access. Only flag sales open to all customers without any membership requirement.
- Expired promotions — if the end date has already passed based on today's date, set sale_active to false and upcoming to false.

For sales that have not yet started: set sale_active to false and upcoming to true. Report their start and end dates if shown on the page.

Use the report_sale_info tool to report your findings. Always call the tool.`;

// cache_control on the last tool marks everything before it (tools + system prompt)
// as a stable cacheable prefix. The SDK type doesn't expose cache_control on Tool,
// so we cast — the underlying API accepts it.
const SALE_TOOL = {
  name: 'report_sale_info',
  description: 'Report the sale or promotional event information found on the page',
  input_schema: {
    type: 'object',
    properties: {
      sale_active: {
        type: 'boolean',
        description: 'Whether there is currently an active sale or promotional event',
      },
      event: {
        type: 'string',
        description:
          'Name of the sale event (e.g. "Black Friday", "Summer Sale", "Easter"). Omit if no sale.',
      },
      start_time: {
        type: 'string',
        description:
          'ISO 8601 start date/time of the sale if explicitly shown on the page. Omit if not found.',
      },
      end_time: {
        type: 'string',
        description:
          'ISO 8601 end date/time of the sale if explicitly shown on the page. Omit if not found.',
      },
      upcoming: {
        type: 'boolean',
        description: 'True if a sale has been announced but has not yet started. Set sale_active to false when upcoming is true.',
      },
      confidence: {
        type: 'string',
        enum: ['high', 'medium', 'low'],
        description:
          "Your confidence that sale_active is correct. 'high' = clear evidence (explicit sale banner, countdown timer, or dated discount). 'medium' = probable but some ambiguity (e.g. % off but no explicit event name or end date). 'low' = weak or mixed signals.",
      },
    },
    required: ['sale_active', 'confidence'],
  },
  cache_control: { type: 'ephemeral' },
} as Anthropic.Messages.Tool;

export interface ParseResult {
  saleActive: boolean;
  upcoming: boolean;
  event: string | null;
  startTime: string | null;
  endTime: string | null;
  confidence: 'high' | 'medium' | 'low';
  durationMs: number;
  usage: {
    inputTokens: number;
    outputTokens: number;
    cacheCreationTokens: number;
    cacheReadTokens: number;
  };
}

// Jina markdown is URL-heavy; observed ~1.5 chars/token vs 4 for plain text.
// Truncate conservatively so the model stays inside budget.
const MAX_CONTENT_TOKENS = parseInt(process.env.MAX_CONTENT_TOKENS ?? '8000');
const MAX_CONTENT_CHARS = MAX_CONTENT_TOKENS * 1.5;

function safeTimestamp(val: string | undefined): string | null {
  if (!val) return null;
  if (val.startsWith('P')) return null; // ISO 8601 duration, not a datetime
  const d = new Date(val);
  return isNaN(d.getTime()) ? null : d.toISOString();
}

export async function parseHTML(
  content: string,
  url: string,
  wasDenied = false,
): Promise<ParseResult> {
  const truncated = content.length > MAX_CONTENT_CHARS
    ? content.slice(0, MAX_CONTENT_CHARS)
    : content;
  const today = new Date().toISOString().slice(0, 10);
  const dateLine = `Today's date: ${today}.`;
  const deniedNote = wasDenied
    ? 'NOTE: A previous scan of this site was marked incorrect by the user. Please examine the content extra carefully.\n\n'
    : '';
  const userContent = `${deniedNote}${dateLine}\n\nContent from ${url}:\n\n${truncated}`;

  const t0 = Date.now();
  let response: Anthropic.Messages.Message;
  try {
    response = await client.messages.create({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 1024,
      system: [{ type: 'text', text: SYSTEM_PROMPT, cache_control: { type: 'ephemeral' } }],
      tools: [SALE_TOOL],
      tool_choice: { type: 'tool', name: 'report_sale_info' },
      messages: [{ role: 'user', content: userContent }],
    });
  } catch (err) {
    if (err instanceof Anthropic.RateLimitError) {
      const msg = (err.message ?? '').toLowerCase();
      if (msg.includes('credit') || msg.includes('balance')) {
        throw new FatalScanError('Claude API credits exhausted — top up at https://console.anthropic.com/settings/billing to resume scanning.');
      }
      throw new Error('Claude API rate limit reached — too many requests per minute.');
    }
    if (err instanceof Anthropic.AuthenticationError) {
      throw new FatalScanError('Claude API key is invalid — check ANTHROPIC_API_KEY. Manage keys at https://console.anthropic.com/settings/keys.');
    }
    if (err instanceof Anthropic.InternalServerError) {
      throw new Error('Claude API is temporarily overloaded — please try again later.');
    }
    if (err instanceof Anthropic.APIError) {
      throw new Error(`Claude API error (HTTP ${err.status}): ${err.message}`);
    }
    throw err;
  }

  const durationMs = Date.now() - t0;
  const toolUse = response.content.find(
    (b): b is Anthropic.Messages.ToolUseBlock => b.type === 'tool_use',
  );

  if (!toolUse) {
    throw new Error('Model did not return the expected tool call');
  }

  const input = toolUse.input as {
    sale_active: boolean;
    upcoming?: boolean;
    event?: string;
    start_time?: string;
    end_time?: string;
    confidence: 'high' | 'medium' | 'low';
  };

  return {
    saleActive: input.sale_active,
    upcoming: input.upcoming ?? false,
    event: input.event ?? null,
    startTime: safeTimestamp(input.start_time),
    endTime: safeTimestamp(input.end_time),
    confidence: input.confidence,
    durationMs,
    usage: {
      inputTokens: response.usage.input_tokens,
      outputTokens: response.usage.output_tokens,
      cacheCreationTokens: response.usage.cache_creation_input_tokens ?? 0,
      cacheReadTokens: response.usage.cache_read_input_tokens ?? 0,
    },
  };
}
