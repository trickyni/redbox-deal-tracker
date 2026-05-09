import { Filter, Plus, Search } from './icons';

interface Props {
  filterActive: boolean;
  scanning: boolean;
  onSearch: () => void;
  onOpenFilter: () => void;
  onClearFilter: () => void;
  onOpenAdd: () => void;
  onOpenReport: () => void;
}

export function Header({
  filterActive,
  scanning,
  onSearch,
  onOpenFilter,
  onClearFilter,
  onOpenAdd,
  onOpenReport,
}: Props) {
  return (
    <header className="app-header">
      <div className="header-left">
        <h1 className="app-title">Redbox Deal Reporter</h1>
        <p className="app-subtitle">Tracking active sales across your watchlist.</p>
      </div>

      <div className="header-actions">
        <button className="btn primary" onClick={onSearch} disabled={scanning}>
          <Search />
          <span>{scanning ? 'Scanning…' : 'Search'}</span>
        </button>
        <button className="btn" onClick={onOpenFilter}>
          <Filter />
          <span>Filter</span>
        </button>
        {filterActive && (
          <button className="btn subtle" onClick={onClearFilter}>
            Remove Filter
          </button>
        )}
        <button className="btn" onClick={onOpenAdd}>
          <Plus />
          <span>Add</span>
        </button>
        <button className="btn primary" onClick={onOpenReport}>
          Create Report
        </button>
      </div>

      <div className="brand-mark" aria-hidden>
        <div className="brand-box">
          <span>RB</span>
        </div>
        <span className="brand-text">Redbox Parcel</span>
      </div>
    </header>
  );
}
