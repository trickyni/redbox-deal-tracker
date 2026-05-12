export type RowStatus = 'unverified' | 'confirmed' | 'denied' | 'error';

export interface Deal {
  id: string;
  category: string;
  name: string;
  url: string;
  saleActive: boolean;
  event: string | null;
  startTime: string | null;
  endTime: string | null;
  status: RowStatus;
  errorMessage?: string;
  confidence?: 'high' | 'medium' | 'low' | null;
  upcoming?: boolean;
  lastScanned?: string;
}

export type SortKey = 'category' | 'status' | 'event' | 'duration';
export type SortDir = 'asc' | 'desc';

export interface SortState {
  key: SortKey;
  dir: SortDir;
}

export interface FilterState {
  events: Set<string>;
  categories: Set<string>;
}
