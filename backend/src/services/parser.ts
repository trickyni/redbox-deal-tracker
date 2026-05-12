import Anthropic from '@anthropic-ai/sdk';
import 'dotenv/config';

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

const SYSTEM_PROMPT = `You are a sale detection assistant. Given the text content of a retail website's front page, determine if there is currently an active sale, discount, or promotional event.

Look for: sale banners, countdown timers, promotional headings, discount codes, "% off" announcements, free shipping offers, and seasonal sale events.

Do NOT flag a generic "sale" or "deals" section/page as an active sale event — only flag promotions with a specific named event or a clearly limited-time discount with a defined scope or end date.
Exclude welcome deals, first-purchase discounts, credit card sign-up offers, referral bonuses, and new membership discounts. Only flag limited-time sale events open to all customers.

Use the report_sale_info tool to report your findings. If a sale has already ended or hasn't started yet, set sale_active to false. Always call the tool.`;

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
    },
    required: ['sale_active'],
  },
  cache_control: { type: 'ephemeral' },
} as Anthropic.Messages.Tool;

export interface ParseResult {
  saleActive: boolean;
  event: string | null;
  startTime: string | null;
  endTime: string | null;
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
  const userContent = wasDenied
    ? `NOTE: A previous scan of this site was marked incorrect by the user. Please examine the content extra carefully for any sale indicators.\n\nContent from ${url}:\n\n${truncated}`
    : `Content from ${url}:\n\n${truncated}`;

  const t0 = Date.now();
  const response = await client.messages.create({
    model: 'claude-haiku-4-5-20251001',
    max_tokens: 1024,
    system: [{ type: 'text', text: SYSTEM_PROMPT, cache_control: { type: 'ephemeral' } }],
    tools: [SALE_TOOL],
    tool_choice: { type: 'tool', name: 'report_sale_info' },
    messages: [{ role: 'user', content: userContent }],
  });

  const durationMs = Date.now() - t0;
  const toolUse = response.content.find(
    (b): b is Anthropic.Messages.ToolUseBlock => b.type === 'tool_use',
  );

  if (!toolUse) {
    throw new Error('Model did not return the expected tool call');
  }

  const input = toolUse.input as {
    sale_active: boolean;
    event?: string;
    start_time?: string;
    end_time?: string;
  };

  return {
    saleActive: input.sale_active,
    event: input.event ?? null,
    startTime: safeTimestamp(input.start_time),
    endTime: safeTimestamp(input.end_time),
    durationMs,
    usage: {
      inputTokens: response.usage.input_tokens,
      outputTokens: response.usage.output_tokens,
      cacheCreationTokens: response.usage.cache_creation_input_tokens ?? 0,
      cacheReadTokens: response.usage.cache_read_input_tokens ?? 0,
    },
  };
}
