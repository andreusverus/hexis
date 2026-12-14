const pad = (n: number) => String(n).padStart(2, "0");

/** 'YYYY-MM-DD' from local date components (never UTC). */
export function formatLocalDate(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function parseLocalDate(s: string): Date {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(s: string, n: number): string {
  const d = parseLocalDate(s);
  d.setDate(d.getDate() + n);
  return formatLocalDate(d);
}

/** Weekday bit for a date: Sunday=1 ... Saturday=64. */
export function weekdayBit(s: string): number {
  return 1 << parseLocalDate(s).getDay();
}

export function todayLocal(now: Date = new Date()): string {
  return formatLocalDate(now);
}
