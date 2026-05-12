import React, { useEffect, useRef, useState } from 'react';
import { Modal } from './Modal';
import { api } from '../api';

interface LogEntry {
  id: number;
  siteName: string | null;
  level: string;
  message: string;
  createdAt: string;
}

interface Props {
  onClose: () => void;
}

function renderWithLinks(text: string) {
  const urlRegex = /https?:\/\/[^\s]+/g;
  const parts: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = urlRegex.exec(text)) !== null) {
    if (match.index > lastIndex) parts.push(text.slice(lastIndex, match.index));
    const url = match[0].replace(/\.$/, ''); // strip trailing period
    parts.push(<a key={match.index} href={url} target="_blank" rel="noopener noreferrer">{url}</a>);
    lastIndex = match.index + match[0].length;
  }
  if (lastIndex < text.length) parts.push(text.slice(lastIndex));
  return parts;
}

export function ScanModal({ onClose }: Props) {
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [elapsed, setElapsed] = useState(0);
  const [cancelling, setCancelling] = useState(false);
  const [fatalError, setFatalError] = useState<string | null>(null);
  const [scanDone, setScanDone] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    timerRef.current = setInterval(() => setElapsed((s) => s + 1), 1000);

    pollRef.current = setInterval(async () => {
      const [newLogs, status] = await Promise.all([
        api.getScanLogs().catch(() => [] as LogEntry[]),
        api.getScanStatus().catch(() => ({ running: true, lastScan: null, progress: { done: 0, total: 0 }, fatalError: null })),
      ]);
      setLogs(newLogs);
      if (status.fatalError) {
        setFatalError(status.fatalError);
        clearInterval(timerRef.current!);
      }
      if (!status.running) {
        clearInterval(pollRef.current!);
        clearInterval(timerRef.current!);
        if (status.fatalError) {
          setScanDone(true);
        } else {
          onClose();
        }
      }
    }, 2000);

    return () => {
      clearInterval(pollRef.current!);
      clearInterval(timerRef.current!);
    };
  }, [onClose]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [logs]);

  const handleCancel = () => {
    setCancelling(true);
    api.cancelScan().catch(console.error);
  };

  const mm = String(Math.floor(elapsed / 60)).padStart(2, '0');
  const ss = String(elapsed % 60).padStart(2, '0');

  return (
    <Modal title={fatalError ? 'Scan Stopped' : 'Scan in Progress'} onClose={scanDone ? onClose : handleCancel}>
      {fatalError && (
        <div className="scan-fatal-banner">
          <strong>Scan stopped:</strong> {renderWithLinks(fatalError)}
        </div>
      )}
      <div className="scan-elapsed">Time elapsed: {mm}:{ss}</div>
      <div className="scan-log-scroll" ref={scrollRef}>
        {logs.length === 0 && (
          <div className="log-entry">Starting scan…</div>
        )}
        {logs.map((entry) => (
          <div key={entry.id} className={`log-entry ${entry.level}`}>
            <span className="log-source">{entry.siteName ?? 'system'}</span>
            {' — '}
            {entry.message}
          </div>
        ))}
      </div>
      <div className="scan-modal-footer">
        {scanDone ? (
          <button className="btn" onClick={onClose}>Close</button>
        ) : (
          <button className="btn" onClick={handleCancel} disabled={cancelling}>
            {cancelling ? 'Cancelling…' : 'Cancel Scan'}
          </button>
        )}
      </div>
    </Modal>
  );
}
