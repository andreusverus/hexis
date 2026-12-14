import { describe, expect, it } from "vitest";
import { computeStreak } from "../habitStreak";

const DAILY = 127;
const MWF = 2 + 8 + 32; // 42

describe("computeStreak", () => {
  it("returns 0 with no completions", () => {
    expect(computeStreak(DAILY, new Set(), "2026-12-14")).toBe(0);
  });

  it("counts consecutive daily completions including today", () => {
    const done = new Set(["2026-12-14", "2026-12-13", "2026-12-12"]);
    expect(computeStreak(DAILY, done, "2026-12-14")).toBe(3);
  });

  it("keeps the streak when today is scheduled but still pending", () => {
    const done = new Set(["2026-12-13", "2026-12-12", "2026-12-11"]);
    expect(computeStreak(DAILY, done, "2026-12-14")).toBe(3);
  });

  it("resets after a missed scheduled day", () => {
    const done = new Set(["2026-12-14", "2026-12-12"]);
    expect(computeStreak(DAILY, done, "2026-12-14")).toBe(1);
  });

  it("skips unscheduled days without breaking the streak", () => {
    // Mon 14, Wed 16, Fri 18 done; queried Saturday 19 (unscheduled).
    const done = new Set(["2026-12-14", "2026-12-16", "2026-12-18"]);
    expect(computeStreak(MWF, done, "2026-12-19")).toBe(3);
  });

  it("breaks on a missed scheduled day in a sparse schedule", () => {
    // Wed 16 missed.
    const done = new Set(["2026-12-14", "2026-12-18"]);
    expect(computeStreak(MWF, done, "2026-12-19")).toBe(1);
  });

  it("ignores completions logged on unscheduled days", () => {
    const done = new Set(["2026-12-19", "2026-12-18"]); // Sat is not scheduled
    expect(computeStreak(MWF, done, "2026-12-19")).toBe(1);
  });
});
