import { useState } from 'react';
import { Modal } from './Modal';

interface Props {
  knownCategories: string[];
  onClose: () => void;
  onAdd: (next: { name: string; url: string; category: string }) => void;
}

export function AddModal({ knownCategories, onClose, onAdd }: Props) {
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const [category, setCategory] = useState('');

  const valid = name.trim() && url.trim() && category.trim();

  const submit = () => {
    if (!valid) return;
    onAdd({ name: name.trim(), url: url.trim(), category: category.trim() });
    onClose();
  };

  return (
    <Modal
      title="Add Website"
      onClose={onClose}
      footer={
        <>
          <button className="btn subtle" onClick={onClose}>
            Cancel
          </button>
          <button className="btn primary" onClick={submit} disabled={!valid}>
            Add Website
          </button>
        </>
      }
    >
      <label className="field">
        <span>Name</span>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Sole & Co." />
      </label>
      <label className="field">
        <span>URL</span>
        <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://example.com" />
      </label>
      <label className="field">
        <span>Category</span>
        <input
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          placeholder="Shoes, Clothes, Toys…"
          list="known-categories"
        />
        <datalist id="known-categories">
          {knownCategories.map((c) => (
            <option key={c} value={c} />
          ))}
        </datalist>
      </label>
    </Modal>
  );
}
