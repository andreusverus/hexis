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

const DAYS = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"] as const;
const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"] as const;

/** Format 'YYYY-MM-DD' as uppercase 'MON · DEC 14'. */
export function formatHeaderDate(s: string): string {
  const d = parseLocalDate(s);
  return `${DAYS[d.getDay()]} · ${MONTHS[d.getMonth()]} ${d.getDate()}`;
}

export function todayLocal(now: Date = new Date()): string {
  return formatLocalDate(now);
}

/** Date bounds for task migration: defaults to tomorrow, blocks past dates. */
export function resolveMigrateBounds(activeDate: string, today: string = todayLocal()) {
  const tomorrow = addDays(today, 1);
  const isPastView = activeDate < today;
  return {
    minDate: isPastView ? today : tomorrow,
    defaultDate: tomorrow,
    quickLabel: isPastView ? ("Today" as const) : ("Tomorrow" as const),
    quickDate: isPastView ? today : tomorrow,
  };
}
