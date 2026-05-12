function formatDuration(ms: number): string {
  const s = Math.round(ms / 1000);
  if (s < 60) return `${s}s`;
  return `${Math.floor(s / 60)}m ${s % 60}s`;
}

interface HeaderProps {
  lastScanDurationMs: number | null;
}

export function Header({ lastScanDurationMs }: HeaderProps) {
  return (
    <header className="app-header">
      <div className="header-left">
        <h1 className="app-title">Redbox Deal Reporter</h1>
        <p className="app-subtitle">AI-generated data, please verify before using!</p>
      </div>
      {lastScanDurationMs != null && (
        <div className="header-right">
          <span className="scan-duration">Last scan: {formatDuration(lastScanDurationMs)}</span>
        </div>
      )}
    </header>
  );
}
