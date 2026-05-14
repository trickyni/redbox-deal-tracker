import { useEffect, useMemo, useState } from 'react';
import type { Deal, FilterState, SortKey, SortState } from './types';
import { DealsTable } from './components/DealsTable';
import { Header } from './components/Header';
import { AddModal } from './components/AddModal';
import { FilterModal } from './components/FilterModal';
import { ScanModal } from './components/ScanModal';
import { Filter, Plus, Search, Spinner } from './components/icons';
import { filterActive, filterDeals, sortDeals } from './util/sortFilter';
import { api } from './api';

type ModalKey = 'add' | 'filter' | null;

const DEFAULT_SORT: SortState = { key: 'status', dir: 'asc' };

export default function App() {
  const [deals, setDeals] = useState<Deal[]>([]);
  const [loading, setLoading] = useState(true);
  const [sort, setSort] = useState<SortState>(DEFAULT_SORT);
  const [filter, setFilter] = useState<FilterState>({ categories: new Set(), events: new Set() });
  const [modal, setModal] = useState<ModalKey>(null);
  const [scanning, setScanning] = useState(false);
  const [lastScanDurationMs, setLastScanDurationMs] = useState<number | null>(null);
  const [exportState, setExportState] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [jinaQuotaExhausted, setJinaQuotaExhausted] = useState(false);

  useEffect(() => {
    Promise.all([
      api.getSites().catch((e) => { console.error('Failed to load sites:', e); return [] as Deal[]; }),
      api.getScanStatus().catch(() => null),
    ]).then(([sites, status]) => {
      setDeals(sites);
      if (status?.running) setScanning(true);
      if (status?.lastScanDurationMs != null) setLastScanDurationMs(status.lastScanDurationMs);
      if (status?.jinaQuotaExhausted) setJinaQuotaExhausted(true);
    }).finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!scanning) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [scanning]);

  const allCategories = useMemo(
    () => Array.from(new Set(deals.map((d) => d.category))).sort(),
    [deals],
  );
  const allEvents = useMemo(
    () => Array.from(new Set(deals.map((d) => d.event).filter((e): e is string => !!e))).sort(),
    [deals],
  );

  const visible = useMemo(() => sortDeals(filterDeals(deals, filter), sort), [deals, filter, sort]);

  const toggleSort = (key: SortKey) => {
    setSort((prev) =>
      prev.key === key ? { key, dir: prev.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: 'asc' },
    );
  };

  const updateDeal = (id: string, patch: Partial<Deal>) => {
    setDeals((prev) => prev.map((d) => (d.id === id ? { ...d, ...patch } : d)));
    api.updateDeal(id, patch)
      .then((updated) => setDeals((prev) => prev.map((d) => (d.id === id ? updated : d))))
      .catch(() => api.getSites().then(setDeals));
  };

  const confirmDeal = (id: string) => {
    const current = deals.find((d) => d.id === id);
    if (!current) return;
    const next = current.status === 'confirmed' ? 'unverified' : 'confirmed';
    setDeals((prev) => prev.map((d) => (d.id === id ? { ...d, status: next } : d)));
    api.confirmDeal(id)
      .then((updated) => setDeals((prev) => prev.map((d) => (d.id === id ? updated : d))))
      .catch(() => api.getSites().then(setDeals));
  };

  const denyDeal = (id: string) => {
    const current = deals.find((d) => d.id === id);
    if (!current) return;
    const next = current.status === 'denied' ? 'unverified' : 'denied';
    setDeals((prev) => prev.map((d) => (d.id === id ? { ...d, status: next } : d)));
    api.denyDeal(id)
      .then((updated) => setDeals((prev) => prev.map((d) => (d.id === id ? updated : d))))
      .catch(() => api.getSites().then(setDeals));
  };

  const filterByCategory = (category: string) =>
    setFilter({ categories: new Set([category]), events: new Set() });

  const filterByEvent = (event: string) =>
    setFilter({ categories: new Set(), events: new Set([event]) });

  const onSearch = () => {
    if (scanning) return;
    setScanning(true);
    api.triggerScan().catch(console.error);
  };

  const handleScanComplete = () => {
    setScanning(false);
    Promise.all([
      api.getSites().catch(console.error),
      api.getScanStatus().catch(() => null),
    ]).then(([sites, status]) => {
      if (sites) setDeals(sites as Deal[]);
      if (status?.lastScanDurationMs != null) setLastScanDurationMs(status.lastScanDurationMs);
      if (status?.jinaQuotaExhausted) setJinaQuotaExhausted(true);
    });
  };

  const onAdd = ({ name, url, category }: { name: string; url: string; category: string }) => {
    api.addSite({ name, url, category })
      .then((newDeal) => setDeals((prev) => [...prev, newDeal]))
      .catch((e) => console.error('Failed to add site:', e));
  };

  const onExportSheets = () => {
    setExportState('loading');
    api.exportSheets()
      .then((result) => {
        setExportState('success');
        window.open(result.sheetUrl, '_blank', 'noopener,noreferrer');
        setTimeout(() => setExportState('idle'), 3000);
      })
      .catch(() => {
        setExportState('error');
        setTimeout(() => setExportState('idle'), 4000);
      });
  };

  const exportLabel =
    exportState === 'loading' ? 'Exporting…' :
    exportState === 'success' ? 'Exported!' :
    exportState === 'error'   ? 'Export Failed' :
    'Export to Google Sheets';

  const topBar = (
    <div className="top-bar">
      <div className="top-bar-inner">
        <img src="/redbox-logo.png" alt="Redbox Parcel" className="top-bar-logo" />
        <nav className="top-bar-nav">
          <button className="btn primary" onClick={onSearch} disabled={scanning}>
            {scanning ? <Spinner /> : <Search />}
            <span>{scanning ? 'Scanning…' : 'Scan'}</span>
          </button>
          <button className="btn" onClick={() => setModal('filter')}>
            <Filter />
            <span>Filter</span>
          </button>
          {filterActive(filter) && (
            <button className="btn" onClick={() => setFilter({ categories: new Set(), events: new Set() })}>
              Remove Filter
            </button>
          )}
          <button className="btn" onClick={() => setModal('add')}>
            <Plus />
            <span>Add</span>
          </button>
          <button className="btn primary" onClick={onExportSheets} disabled={exportState === 'loading'}>
            {exportState === 'loading' && <Spinner />}
            {exportLabel}
          </button>
        </nav>
      </div>
    </div>
  );

  if (loading) {
    return (
      <>
        {topBar}
        <div className="app">
          <div className="loading-screen">
            <Spinner size={28} />
            <span>Loading deals…</span>
          </div>
        </div>
      </>
    );
  }

  return (
    <>
    {topBar}
    <div className="app">
      <Header lastScanDurationMs={lastScanDurationMs} />

      {jinaQuotaExhausted && (
        <div className="jina-quota-banner">
          Jina quota exhausted — sites blocked by Cloudflare will be skipped until the quota resets.
        </div>
      )}

      {filterActive(filter) && (
        <div className="filter-bar">
          <span className="filter-bar-label">Filtered by:</span>
          {[...filter.categories].map((c) => (
            <span key={`c-${c}`} className="chip">
              {c}
              <button
                onClick={() => {
                  const next = new Set(filter.categories);
                  next.delete(c);
                  setFilter({ ...filter, categories: next });
                }}
                aria-label={`Remove ${c} filter`}
              >✕</button>
            </span>
          ))}
          {[...filter.events].map((e) => (
            <span key={`e-${e}`} className="chip">
              {e}
              <button
                onClick={() => {
                  const next = new Set(filter.events);
                  next.delete(e);
                  setFilter({ ...filter, events: next });
                }}
                aria-label={`Remove ${e} filter`}
              >✕</button>
            </span>
          ))}
        </div>
      )}

      <main className="app-main">
        <DealsTable
          deals={visible}
          sort={sort}
          onSort={toggleSort}
          onUpdate={updateDeal}
          onConfirm={confirmDeal}
          onDeny={denyDeal}
          onFilterCategory={filterByCategory}
          onFilterEvent={filterByEvent}
        />
      </main>

      {modal === 'add' && (
        <AddModal
          knownCategories={allCategories}
          onClose={() => setModal(null)}
          onAdd={(data) => { onAdd(data); setModal(null); }}
        />
      )}
      {modal === 'filter' && (
        <FilterModal
          current={filter}
          allCategories={allCategories}
          allEvents={allEvents}
          onClose={() => setModal(null)}
          onApply={(next) => { setFilter(next); setModal(null); }}
        />
      )}
      {scanning && <ScanModal onClose={handleScanComplete} />}
    </div>
    </>
  );
}
