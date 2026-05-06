export const COLORS = {
  ok: "#76b900",
  warn: "#f59e0b",
  crit: "#ef4444",
  neutral: "#94a3b8",
  blue: "#3b82f6",
  purple: "#8b5cf6",
} as const;

export function tempColor(t: number): string {
  if (t >= 85) return COLORS.crit;
  if (t >= 70) return COLORS.warn;
  return COLORS.ok;
}

export function utilColor(u: number): string {
  if (u >= 90) return COLORS.crit;
  if (u >= 70) return COLORS.warn;
  return COLORS.ok;
}

export function formatBytes(mb: number): string {
  if (mb >= 1024) return `${(mb / 1024).toFixed(1)} GB`;
  return `${mb} MB`;
}

export function formatUptime(secs: number): string {
  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  return `${h}h ${m}m`;
}

export const STATS_POLL_MS = 2000;
export const LOGS_POLL_MS = 30000;
export const UPDATES_POLL_MS = 300000;
