import type { SortKey, SortState } from '../types';
import { ChevronDown, ChevronUp } from './icons';

interface Props {
  label: string;
  sortKey: SortKey;
  sort: SortState;
  onSort: (key: SortKey) => void;
}

export function SortHeader({ label, sortKey, sort, onSort }: Props) {
  const active = sort.key === sortKey;
  return (
    <th>
      <button className={`sort-header ${active ? 'active' : ''}`} onClick={() => onSort(sortKey)}>
        <span>{label}</span>
        <span className="sort-arrows">
          <span className={active && sort.dir === 'asc' ? 'on' : ''}>
            <ChevronUp />
          </span>
          <span className={active && sort.dir === 'desc' ? 'on' : ''}>
            <ChevronDown />
          </span>
        </span>
      </button>
    </th>
  );
}
