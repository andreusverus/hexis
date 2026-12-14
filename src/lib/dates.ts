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

/** Expand a weekday mask to Sunday-first day flags (index 0 = Sunday). */
export function maskToWeekdays(mask: number): boolean[] {
  return Array.from({ length: 7 }, (_, i) => (mask & (1 << i)) !== 0);
}

/** Collapse Sunday-first day flags (index 0 = Sunday) to a weekday mask. */
export function weekdaysToMask(days: readonly boolean[]): number {
  return days.reduce((mask, on, i) => (on ? mask | (1 << i) : mask), 0);
}

const SHORT_DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

/** Format a weekday mask as a compact label ('Daily', 'Weekdays', 'Weekends', 'Tue·Thu', or '3/wk'..'6/wk'). */
export function formatFrequencyMask(mask: number): string {
  if (mask === 127) return "Daily";
  if (mask === 62) return "Weekdays";
  if (mask === 65) return "Weekends";
  const picked = SHORT_DAYS.filter((_, i) => (mask & (1 << i)) !== 0);
  return picked.length <= 2 ? picked.join("·") : `${picked.length}/wk`;
}

/** Full readable day list for tooltips (e.g. 'Sun · Mon · Tue · Wed · Fri · Sat'). */
export function formatFrequencyDetail(mask: number): string {
  if (mask === 127) return "Every day";
  return SHORT_DAYS.filter((_, i) => (mask & (1 << i)) !== 0).join(" · ");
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

/** Date bounds for task migration: defaults to today on past views, tomorrow otherwise. */
export function resolveMigrateBounds(activeDate: string, today: string = todayLocal()) {
  const tomorrow = addDays(today, 1);
  const isPastView = activeDate < today;
  const target = isPastView ? today : tomorrow;
  return {
    minDate: target,
    defaultDate: target,
    quickLabel: isPastView ? ("Today" as const) : ("Tomorrow" as const),
    quickDate: target,
  };
}
