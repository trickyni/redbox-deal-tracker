import { useMemo, useState } from 'react';
import type { Deal, FilterState, SortKey, SortState } from './types';
import { mockDeals } from './data/mockDeals';
import { DealsTable } from './components/DealsTable';
import { Header } from './components/Header';
import { AddModal } from './components/AddModal';
import { FilterModal } from './components/FilterModal';
import { ReportModal } from './components/ReportModal';
import { filterActive, filterDeals, sortDeals } from './util/sortFilter';

type ModalKey = 'add' | 'filter' | 'report' | null;

const DEFAULT_SORT: SortState = { key: 'status', dir: 'asc' };

export default function App() {
  const [deals, setDeals] = useState<Deal[]>(mockDeals);
  const [sort, setSort] = useState<SortState>(DEFAULT_SORT);
  const [filter, setFilter] = useState<FilterState>({ categories: new Set(), events: new Set() });
  const [modal, setModal] = useState<ModalKey>(null);
  const [scanning, setScanning] = useState(false);

  const allCategories = useMemo(
    () => Array.from(new Set(deals.map((d) => d.category))).sort(),
    [deals],
  );
  const allEvents = useMemo(
    () =>
      Array.from(
        new Set(deals.map((d) => d.event).filter((e): e is string => !!e)),
      ).sort(),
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
  };

  const confirmDeal = (id: string) => {
    setDeals((prev) =>
      prev.map((d) =>
        d.id === id
          ? { ...d, status: d.status === 'confirmed' ? 'unverified' : 'confirmed' }
          : d,
      ),
    );
  };

  const denyDeal = (id: string) => {
    setDeals((prev) =>
      prev.map((d) =>
        d.id === id ? { ...d, status: d.status === 'denied' ? 'unverified' : 'denied' } : d,
      ),
    );
  };

  const filterByCategory = (category: string) => {
    setFilter({ categories: new Set([category]), events: new Set() });
  };
  const filterByEvent = (event: string) => {
    setFilter({ categories: new Set(), events: new Set([event]) });
  };

  const onSearch = () => {
    if (scanning) return;
    setScanning(true);
    // Demo placeholder — real backend will rescan unverified/denied/inactive sites.
    setTimeout(() => {
      setDeals((prev) =>
        prev.map((d) =>
          d.status === 'denied' ? { ...d, status: 'unverified' } : d,
        ),
      );
      setScanning(false);
    }, 1400);
  };

  const onAdd = ({ name, url, category }: { name: string; url: string; category: string }) => {
    setDeals((prev) => [
      ...prev,
      {
        id: crypto.randomUUID(),
        name,
        url,
        category,
        saleActive: false,
        event: null,
        startTime: null,
        endTime: null,
        status: 'unverified',
      },
    ]);
  };

  return (
    <div className="app">
      <Header
        filterActive={filterActive(filter)}
        scanning={scanning}
        onSearch={onSearch}
        onOpenFilter={() => setModal('filter')}
        onClearFilter={() => setFilter({ categories: new Set(), events: new Set() })}
        onOpenAdd={() => setModal('add')}
        onOpenReport={() => setModal('report')}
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
              >
                ✕
              </button>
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
              >
                ✕
              </button>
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
          onAdd={onAdd}
        />
      )}
      {modal === 'filter' && (
        <FilterModal
          current={filter}
          allCategories={allCategories}
          allEvents={allEvents}
          onClose={() => setModal(null)}
          onApply={(next) => {
            setFilter(next);
            setModal(null);
          }}
        />
      )}
      {modal === 'report' && <ReportModal deals={deals} onClose={() => setModal(null)} />}
    </div>
  );
}
