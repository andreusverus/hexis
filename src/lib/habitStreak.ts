import { addDays, weekdayBit } from "./dates";

const MAX_LOOKBACK_DAYS = 3660;

function isScheduled(mask: number, date: string): boolean {
  return (mask & weekdayBit(date)) !== 0;
}

/**
 * Consecutive scheduled days completed, walking back from `today`.
 * A pending (scheduled, not yet completed) today does not break the streak.
 * Unscheduled days are skipped.
 */
export function computeStreak(mask: number, completed: ReadonlySet<string>, today: string): number {
  if (completed.size === 0) return 0;
  const earliest = [...completed].reduce((a, b) => (a < b ? a : b));

  let cursor = today;
  if (isScheduled(mask, today) && !completed.has(today)) cursor = addDays(today, -1);

  let streak = 0;
  for (let i = 0; i < MAX_LOOKBACK_DAYS && cursor >= earliest; i++) {
    if (isScheduled(mask, cursor)) {
      if (!completed.has(cursor)) break;
      streak++;
    }
    cursor = addDays(cursor, -1);
  }
  return streak;
}
