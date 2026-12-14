export function pillProgressPercent(done: number, total: number): number {
  if (!Number.isFinite(done) || !Number.isFinite(total) || total <= 0) {
    return 0;
  }
  const clampedDone = Math.min(Math.max(done, 0), total);
  return Math.round((clampedDone / total) * 100);
}
