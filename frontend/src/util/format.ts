const DAY_MS = 24 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;

export function formatDuration(
  startTime: string | null,
  endTime: string | null,
  now: Date = new Date(),
): string {
  if (!startTime || !endTime) return '—';
  const start = new Date(startTime).getTime();
  const end = new Date(endTime).getTime();
  const t = now.getTime();

  if (t < start) {
    const diff = start - t;
    return `starts in ${humanize(diff)}`;
  }
  if (t > end) return 'ended';
  const remaining = end - t;
  return `${humanize(remaining)} left`;
}

function humanize(ms: number): string {
  const d = Math.floor(ms / DAY_MS);
  const h = Math.floor((ms % DAY_MS) / HOUR_MS);
  if (d > 0 && h > 0) return `${d}d ${h}h`;
  if (d > 0) return `${d}d`;
  if (h > 0) return `${h}h`;
  const m = Math.max(1, Math.floor((ms % HOUR_MS) / (60 * 1000)));
  return `${m}m`;
}

export function formatRange(startTime: string | null, endTime: string | null): string {
  if (!startTime || !endTime) return '';
  const fmt = (iso: string) =>
    new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  return `${fmt(startTime)} – ${fmt(endTime)}`;
}
