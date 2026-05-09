import { useEffect, useRef, useState } from 'react';

interface Props {
  value: string;
  onSave: (next: string) => void;
  onClick?: () => void;
  className?: string;
  placeholder?: string;
  disabled?: boolean;
  children?: React.ReactNode;
}

export function EditableCell({ value, onSave, onClick, className, placeholder, disabled, children }: Props) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (editing) inputRef.current?.focus();
  }, [editing]);

  useEffect(() => {
    if (!editing) setDraft(value);
  }, [value, editing]);

  const commit = () => {
    setEditing(false);
    if (draft !== value) onSave(draft);
  };

  const cancel = () => {
    setEditing(false);
    setDraft(value);
  };

  if (editing) {
    return (
      <td className={className}>
        <input
          ref={inputRef}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === 'Enter') commit();
            if (e.key === 'Escape') cancel();
          }}
          placeholder={placeholder}
          className="cell-input"
        />
      </td>
    );
  }

  return (
    <td
      className={className}
      onClick={onClick}
      onDoubleClick={() => !disabled && setEditing(true)}
      title={disabled ? undefined : 'Double-click to edit'}
    >
      {children ?? (value || <span className="muted">{placeholder ?? '—'}</span>)}
    </td>
  );
}
