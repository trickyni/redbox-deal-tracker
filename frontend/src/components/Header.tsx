import { Filter, Plus, Search } from './icons';

interface Props {
  filterActive: boolean;
  scanning: boolean;
  exportState: 'idle' | 'loading' | 'success' | 'error';
  onSearch: () => void;
  onOpenFilter: () => void;
  onClearFilter: () => void;
  onOpenAdd: () => void;
  onExportSheets: () => void;
}

export function Header({
  filterActive,
  scanning,
  exportState,
  onSearch,
  onOpenFilter,
  onClearFilter,
  onOpenAdd,
  onExportSheets,
}: Props) {
  const exportLabel =
    exportState === 'loading' ? 'Exporting…' :
    exportState === 'success' ? 'Exported!' :
    exportState === 'error'   ? 'Export Failed' :
    'Export to Google Sheets';

  return (
    <header className="app-header">
      <div className="header-left">
        <h1 className="app-title">Redbox Deal Reporter</h1>
        <p className="app-subtitle">Tracking active sales across your watchlist.</p>
      </div>

      <div className="header-actions">
        <button className="btn primary" onClick={onSearch} disabled={scanning}>
          <Search />
          <span>{scanning ? 'Scanning…' : 'Scan'}</span>
        </button>
        <button className="btn" onClick={onOpenFilter}>
          <Filter />
          <span>Filter</span>
        </button>
        {filterActive && (
          <button className="btn" onClick={onClearFilter}>
            Remove Filter
          </button>
        )}
        <button className="btn" onClick={onOpenAdd}>
          <Plus />
          <span>Add</span>
        </button>
        <button
          className="btn primary"
          onClick={onExportSheets}
          disabled={exportState === 'loading'}
        >
          {exportLabel}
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
