const EPOCH_UTC_MS = Date.UTC(2026, 11, 1); // 2026-12-01 = Issue #1
const MS_PER_DAY = 86_400_000;

const MONTHS_SHORT = [
  'JAN',
  'FEB',
  'MAR',
  'APR',
  'MAY',
  'JUN',
  'JUL',
  'AUG',
  'SEP',
  'OCT',
  'NOV',
  'DEC',
] as const;

export function getTodayUtcDate(now: Date = new Date()): string {
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  const d = String(now.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function isValidUtcDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parts = value.split('-').map(Number);
  const y = parts[0]!;
  const m = parts[1]!;
  const d = parts[2]!;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

export function parseUtcDateMs(utcDate: string): number {
  const [y, m, d] = utcDate.split('-').map(Number);
  return Date.UTC(y!, m! - 1, d!);
}

export function getPreviousUtcDate(utcDate: string): string {
  const prevMs = parseUtcDateMs(utcDate) - MS_PER_DAY;
  return getTodayUtcDate(new Date(prevMs));
}

export function getNextUtcDate(utcDate: string): string {
  const nextMs = parseUtcDateMs(utcDate) + MS_PER_DAY;
  return getTodayUtcDate(new Date(nextMs));
}

export function getIssueNumber(utcDate: string): number {
  const diffDays = Math.floor((parseUtcDateMs(utcDate) - EPOCH_UTC_MS) / MS_PER_DAY);
  return diffDays >= 0 ? diffDays + 1 : 1;
}

export function formatEditorialDate(utcDate: string): string {
  if (!isValidUtcDate(utcDate)) return utcDate;
  const [y, m, d] = utcDate.split('-').map(Number);
  const month = MONTHS_SHORT[m! - 1] ?? 'DEC';
  return `${month} ${d}, ${y}`;
}

export function isStrictlyPastUtcDate(candidate: string, todayUtc: string): boolean {
  return isValidUtcDate(candidate) && parseUtcDateMs(candidate) < parseUtcDateMs(todayUtc);
}
