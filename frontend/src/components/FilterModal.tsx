import { useState } from 'react';
import type { FilterState } from '../types';
import { Modal } from './Modal';

interface Props {
  current: FilterState;
  allCategories: string[];
  allEvents: string[];
  onClose: () => void;
  onApply: (next: FilterState) => void;
}

export function FilterModal({ current, allCategories, allEvents, onClose, onApply }: Props) {
  const [categories, setCategories] = useState<Set<string>>(new Set(current.categories));
  const [events, setEvents] = useState<Set<string>>(new Set(current.events));

  const toggle = (set: Set<string>, value: string, setter: (s: Set<string>) => void) => {
    const next = new Set(set);
    next.has(value) ? next.delete(value) : next.add(value);
    setter(next);
  };

  return (
    <Modal
      title="Filter Deals"
      onClose={onClose}
      width={560}
      footer={
        <>
          <button
            className="btn subtle"
            onClick={() => {
              setCategories(new Set());
              setEvents(new Set());
            }}
          >
            Clear All
          </button>
          <button className="btn primary" onClick={() => onApply({ categories, events })}>
            Apply Filter
          </button>
        </>
      }
    >
      <div className="filter-section">
        <h3>Categories</h3>
        <div className="checklist">
          {allCategories.map((c) => (
            <label key={c} className="checkbox">
              <input
                type="checkbox"
                checked={categories.has(c)}
                onChange={() => toggle(categories, c, setCategories)}
              />
              <span>{c}</span>
            </label>
          ))}
        </div>
      </div>
      <div className="filter-section">
        <h3>Events</h3>
        <div className="checklist">
          {allEvents.map((e) => (
            <label key={e} className="checkbox">
              <input
                type="checkbox"
                checked={events.has(e)}
                onChange={() => toggle(events, e, setEvents)}
              />
              <span>{e}</span>
            </label>
          ))}
        </div>
      </div>
    </Modal>
  );
}
