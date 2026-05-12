import type { Deal } from '../types';
import { EditableCell } from './EditableCell';
import { Check, Cross, Warning } from './icons';
import { formatDuration, formatRange } from '../util/format';
import { formatRelativeTime } from '../util/time';

interface Props {
  deal: Deal;
  onUpdate: (id: string, patch: Partial<Deal>) => void;
  onConfirm: (id: string) => void;
  onDeny: (id: string) => void;
  onFilterCategory: (category: string) => void;
  onFilterEvent: (event: string) => void;
}

export function DealRow({ deal, onUpdate, onConfirm, onDeny, onFilterCategory, onFilterEvent }: Props) {
  const isError = deal.status === 'error';
  const isDenied = deal.status === 'denied';
  const isConfirmed = deal.status === 'confirmed';

  const rowClass = [
    'deal-row',
    deal.saleActive ? 'active' : 'inactive',
    isError ? 'error' : '',
    isDenied ? 'denied' : '',
    isConfirmed ? 'confirmed' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <tr className={rowClass}>
      <td className="confirm-deny-cell">
        <div className="confirm-deny-inner">
          <button
            className={`icon-btn confirm ${isConfirmed ? 'on' : ''}`}
            onClick={() => onConfirm(deal.id)}
            disabled={isDenied}
            aria-label="Confirm row"
            title="Confirm — lock this row"
          >
            <Check />
          </button>
          <button
            className={`icon-btn deny ${isDenied ? 'on' : ''}`}
            onClick={() => onDeny(deal.id)}
            aria-label="Deny row"
            title="Deny — flag for rescan"
          >
            <Cross />
          </button>
        </div>
      </td>

      <EditableCell
        value={deal.category}
        onSave={(v) => onUpdate(deal.id, { category: v })}
        onClick={() => onFilterCategory(deal.category)}
        className="cell-category clickable"
      />

      <td className="cell-name">
        <div className="cell-name-inner">
          <a href={deal.url} target="_blank" rel="noreferrer" className="site-link">
            {deal.name}
          </a>
          {isError && (
            <span className="error-flag" title={deal.errorMessage ?? 'Error'}>
              <Warning />
            </span>
          )}
        </div>
      </td>

      <td className="cell-status">
        <span className={`status-pill ${deal.saleActive ? 'yes' : 'no'}`}>
          {deal.saleActive ? 'On sale' : 'No sale'}
        </span>
        {deal.saleActive && deal.confidence && deal.confidence !== 'high' && (
          <span
            className={`confidence-badge ${deal.confidence}`}
            title={`AI confidence: ${deal.confidence}`}
          >
            {deal.confidence === 'low' ? '!' : '~'}
          </span>
        )}
      </td>

      <EditableCell
        value={deal.event ?? ''}
        onSave={(v) => onUpdate(deal.id, { event: v.trim() === '' ? null : v.trim() })}
        onClick={() => deal.event && onFilterEvent(deal.event)}
        className={`cell-event ${deal.event ? 'clickable' : ''}`}
        placeholder="—"
      />

      <td className="cell-duration">
        {deal.upcoming ? (
          <>
            <span className="upcoming-tag">Upcoming</span>
            {deal.startTime && (
              <div className="duration-range">{formatRange(deal.startTime, deal.endTime)}</div>
            )}
          </>
        ) : deal.startTime && deal.endTime ? (
          <>
            <div className="duration-remaining">{formatDuration(deal.startTime, deal.endTime)}</div>
            <div className="duration-range">{formatRange(deal.startTime, deal.endTime)}</div>
          </>
        ) : (
          <span className="muted">—</span>
        )}
      </td>

      <td className="cell-last-scanned">
        <span className="muted-sm">{formatRelativeTime(deal.lastScanned)}</span>
      </td>
    </tr>
  );
}
