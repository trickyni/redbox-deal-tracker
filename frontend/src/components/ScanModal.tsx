import { useEffect, useRef, useState } from 'react';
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

export function ScanModal({ onClose }: Props) {
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [elapsed, setElapsed] = useState(0);
  const [cancelling, setCancelling] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    timerRef.current = setInterval(() => setElapsed((s) => s + 1), 1000);

    pollRef.current = setInterval(async () => {
      const [newLogs, status] = await Promise.all([
        api.getScanLogs().catch(() => [] as LogEntry[]),
        api.getScanStatus().catch(() => ({ running: true, lastScan: null, progress: { done: 0, total: 0 } })),
      ]);
      setLogs(newLogs);
      if (!status.running) {
        clearInterval(pollRef.current!);
        clearInterval(timerRef.current!);
        onClose();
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
    <Modal title="Scan in Progress" onClose={handleCancel}>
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
        <button className="btn" onClick={handleCancel} disabled={cancelling}>
          {cancelling ? 'Cancelling…' : 'Cancel Scan'}
        </button>
      </div>
    </Modal>
  );
}
