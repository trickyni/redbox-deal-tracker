import type { Deal, SortKey, SortState } from '../types';
import { DealRow } from './DealRow';
import { SortHeader } from './SortHeader';

interface Props {
  deals: Deal[];
  sort: SortState;
  onSort: (key: SortKey) => void;
  onUpdate: (id: string, patch: Partial<Deal>) => void;
  onConfirm: (id: string) => void;
  onDeny: (id: string) => void;
  onFilterCategory: (category: string) => void;
  onFilterEvent: (event: string) => void;
}

export function DealsTable({
  deals,
  sort,
  onSort,
  onUpdate,
  onConfirm,
  onDeny,
  onFilterCategory,
  onFilterEvent,
}: Props) {
  return (
    <div className="table-wrap">
      <table className="deals-table">
        <thead>
          <tr>
            <th className="confirm-deny-head" />
            <SortHeader label="Category" sortKey="category" sort={sort} onSort={onSort} />
            <th>Name</th>
            <SortHeader label="Status" sortKey="status" sort={sort} onSort={onSort} />
            <SortHeader label="Event" sortKey="event" sort={sort} onSort={onSort} />
            <SortHeader label="Duration" sortKey="duration" sort={sort} onSort={onSort} />
            <th className="col-last-scanned">Last Scanned</th>
          </tr>
        </thead>
        <tbody>
          {deals.length === 0 ? (
            <tr>
              <td colSpan={7} className="empty">
                No websites match the current filter.
              </td>
            </tr>
          ) : (
            deals.map((d) => (
              <DealRow
                key={d.id}
                deal={d}
                onUpdate={onUpdate}
                onConfirm={onConfirm}
                onDeny={onDeny}
                onFilterCategory={onFilterCategory}
                onFilterEvent={onFilterEvent}
              />
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
