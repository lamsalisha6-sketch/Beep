export function formatShootTime(ms: number | null | undefined): string {
  if (typeof ms !== 'number' || !Number.isFinite(ms)) return '—';
  return `${(ms / 1000).toFixed(3)}s`;
}

export function formatShootMs(ms: number | null | undefined): string {
  if (typeof ms !== 'number' || !Number.isFinite(ms)) return '—';
  return `${Math.round(ms)} ms`;
}

export function formatLiveTimer(ms: number): string {
  const clamped = Math.max(0, Math.min(99999, ms));
  return `${(clamped / 1000).toFixed(3)}`;
}
