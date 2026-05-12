import { useEffect, useMemo, useState } from 'react';
import type { Deal, FilterState, SortKey, SortState } from './types';
import { DealsTable } from './components/DealsTable';
import { Header } from './components/Header';
import { AddModal } from './components/AddModal';
import { FilterModal } from './components/FilterModal';
import { ScanModal } from './components/ScanModal';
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
  const [exportState, setExportState] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');

  useEffect(() => {
    api.getSites()
      .then(setDeals)
      .catch((e) => console.error('Failed to load sites:', e))
      .finally(() => setLoading(false));
  }, []);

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
    api.getSites().then(setDeals).catch(console.error);
  };

  const onAdd = ({ name, url, category }: { name: string; url: string; category: string }) => {
    api.addSite({ name, url, category })
      .then((newDeal) => setDeals((prev) => [...prev, newDeal]))
      .catch((e) => console.error('Failed to add site:', e));
  };

  const onExportSheets = () => {
    setExportState('loading');
    api.exportSheets()
      .then(() => {
        setExportState('success');
        setTimeout(() => setExportState('idle'), 3000);
      })
      .catch(() => {
        setExportState('error');
        setTimeout(() => setExportState('idle'), 4000);
      });
  };

  if (loading) {
    return (
      <div className="app" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh', fontSize: '1.1rem', color: '#888' }}>
        Loading…
      </div>
    );
  }

  return (
    <div className="app">
      <Header
        filterActive={filterActive(filter)}
        scanning={scanning}
        exportState={exportState}
        onSearch={onSearch}
        onOpenFilter={() => setModal('filter')}
        onClearFilter={() => setFilter({ categories: new Set(), events: new Set() })}
        onOpenAdd={() => setModal('add')}
        onExportSheets={onExportSheets}
      />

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
  );
}
