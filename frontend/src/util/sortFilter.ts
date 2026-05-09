import type { Deal, FilterState, SortState } from '../types';

const remaining = (d: Deal, now: number): number => {
  if (!d.endTime) return Number.POSITIVE_INFINITY;
  return new Date(d.endTime).getTime() - now;
};

type Comparator = (a: Deal, b: Deal) => number;

function buildComparator(key: SortState['key'], now: number): Comparator {
  switch (key) {
    case 'category':
      return (a, b) => a.category.localeCompare(b.category);
    case 'status':
      // confirmed first, then unverified, then denied, then error within active group
      return (a, b) => statusRank(a) - statusRank(b);
    case 'event':
      return (a, b) => {
        if (!a.event && !b.event) return 0;
        if (!a.event) return 1;
        if (!b.event) return -1;
        return a.event.localeCompare(b.event);
      };
    case 'duration':
      return (a, b) => remaining(a, now) - remaining(b, now);
  }
}

function statusRank(d: Deal): number {
  if (d.status === 'error') return 0;
  if (d.status === 'confirmed') return 1;
  if (d.status === 'unverified') return 2;
  return 3; // denied
}

export function sortDeals(deals: Deal[], sort: SortState): Deal[] {
  const now = Date.now();
  const cmp = buildComparator(sort.key, now);
  const active: Deal[] = []; // saleActive && !denied
  const denied: Deal[] = []; // denied (any saleActive)
  const inactive: Deal[] = []; // !saleActive && !denied
  for (const d of deals) {
    if (d.status === 'denied') denied.push(d);
    else if (d.saleActive) active.push(d);
    else inactive.push(d);
  }
  active.sort(cmp);
  denied.sort(cmp);
  inactive.sort(cmp);
  if (sort.dir === 'desc') {
    active.reverse();
    denied.reverse();
    inactive.reverse();
  }
  return [...active, ...denied, ...inactive];
}

export function filterDeals(deals: Deal[], filter: FilterState): Deal[] {
  if (filter.categories.size === 0 && filter.events.size === 0) return deals;
  return deals.filter((d) => {
    if (filter.categories.size > 0 && !filter.categories.has(d.category)) return false;
    if (filter.events.size > 0 && (!d.event || !filter.events.has(d.event))) return false;
    return true;
  });
}

export const filterActive = (f: FilterState): boolean =>
  f.categories.size > 0 || f.events.size > 0;
