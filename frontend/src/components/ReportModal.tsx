import { useMemo, useState } from 'react';
import type { Deal } from '../types';
import { Modal } from './Modal';
import { formatRange } from '../util/format';

interface Props {
  deals: Deal[];
  onClose: () => void;
}

export function ReportModal({ deals, onClose }: Props) {
  const [copied, setCopied] = useState(false);

  const eligible = useMemo(
    () => deals.filter((d) => d.saleActive && d.status === 'confirmed'),
    [deals],
  );

  const text = useMemo(() => buildReport(eligible), [eligible]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // ignore — user can still select-all in textarea
    }
  };

  return (
    <Modal
      title="Create Report"
      width={620}
      onClose={onClose}
      footer={
        <>
          <span className="report-note">
            WIP — uses confirmed active deals. Selection UI pending design meeting.
          </span>
          <button className="btn primary" onClick={copy}>
            {copied ? 'Copied!' : 'Copy to Clipboard'}
          </button>
        </>
      }
    >
      <textarea className="report-text" readOnly value={text} rows={14} />
    </Modal>
  );
}

function buildReport(deals: Deal[]): string {
  if (deals.length === 0) {
    return 'No confirmed active sales to include in this report.';
  }
  const today = new Date().toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
  const lines = [`Active Sales — ${today}`, ''];
  for (const d of deals) {
    const event = d.event ? ` — ${d.event}` : '';
    const range = formatRange(d.startTime, d.endTime);
    const rangePart = range ? ` (${range})` : '';
    lines.push(`• ${d.category}: ${d.name}${event}${rangePart}`);
    lines.push(`  ${d.url}`);
  }
  return lines.join('\n');
}
