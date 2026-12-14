import { describe, expect, it } from "vitest";
import {
  addDays,
  formatFrequencyDetail,
  formatFrequencyMask,
  formatHeaderDate,
  formatLocalDate,
  parseLocalDate,
  maskToWeekdays,
  resolveMigrateBounds,
  weekdayBit,
  weekdaysToMask,
} from "../dates";

describe("dates", () => {
  it("formats local date components, not UTC", () => {
    // 00:30 local on Dec 14 must stay Dec 14 regardless of timezone offset.
    expect(formatLocalDate(new Date(2026, 11, 14, 0, 30))).toBe("2026-12-14");
    expect(formatLocalDate(new Date(2026, 0, 5, 23, 59))).toBe("2026-01-05");
  });

  it("round-trips parse and format", () => {
    expect(formatLocalDate(parseLocalDate("2026-02-28"))).toBe("2026-02-28");
  });

  it("adds days across month and year boundaries", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
    expect(addDays("2026-12-14", 0)).toBe("2026-12-14");
  });

  it("maps weekdays to bits (Sun=1 ... Sat=64)", () => {
    expect(weekdayBit("2026-12-13")).toBe(1); // Sunday
    expect(weekdayBit("2026-12-14")).toBe(2); // Monday
    expect(weekdayBit("2026-12-19")).toBe(64); // Saturday
  });

  it("formats header date as uppercase DDD · MMM D", () => {
    expect(formatHeaderDate("2026-12-14")).toBe("MON · DEC 14");
    expect(formatHeaderDate("2026-01-05")).toBe("MON · JAN 5");
  });

  it("resolves migrate bounds: tomorrow default, min=tomorrow on today/future, min=today on past", () => {
    expect(resolveMigrateBounds("2026-12-14", "2026-12-14")).toEqual({
      minDate: "2026-12-15",
      defaultDate: "2026-12-15",
      quickLabel: "Tomorrow",
      quickDate: "2026-12-15",
    });
    expect(resolveMigrateBounds("2026-12-16", "2026-12-14")).toEqual({
      minDate: "2026-12-15",
      defaultDate: "2026-12-15",
      quickLabel: "Tomorrow",
      quickDate: "2026-12-15",
    });
    expect(resolveMigrateBounds("2026-12-13", "2026-12-14")).toEqual({
      minDate: "2026-12-14",
      defaultDate: "2026-12-15",
      quickLabel: "Today",
      quickDate: "2026-12-14",
    });
  });
});

describe("weekday mask conversion (Sunday-first flags)", () => {
  it("expands masks to Sunday-first day flags", () => {
    expect(maskToWeekdays(127)).toEqual([true, true, true, true, true, true, true]);
    expect(maskToWeekdays(42)).toEqual([false, true, false, true, false, true, false]); // Mon/Wed/Fri
    expect(maskToWeekdays(65)).toEqual([true, false, false, false, false, false, true]); // Sun/Sat
    expect(maskToWeekdays(0)).toEqual([false, false, false, false, false, false, false]);
  });

  it("collapses day flags back to a mask", () => {
    expect(weekdaysToMask([true, true, true, true, true, true, true])).toBe(127);
    expect(weekdaysToMask([false, true, false, true, false, true, false])).toBe(42);
    expect(weekdaysToMask([true, false, false, false, false, false, true])).toBe(65);
    expect(weekdaysToMask([false, false, false, false, false, false, false])).toBe(0);
  });

  it("round-trips every valid mask", () => {
    for (const mask of [1, 2, 42, 62, 65, 127]) {
      expect(weekdaysToMask(maskToWeekdays(mask))).toBe(mask);
    }
  });

  it("formats weekday masks as compact labels and full tooltip details", () => {
    expect(formatFrequencyMask(127)).toBe("Daily");
    expect(formatFrequencyMask(62)).toBe("Weekdays");
    expect(formatFrequencyMask(65)).toBe("Weekends");
    expect(formatFrequencyMask(1)).toBe("Sun");
    expect(formatFrequencyMask(20)).toBe("Tue·Thu");
    expect(formatFrequencyMask(42)).toBe("3/wk"); // Mon/Wed/Fri
    expect(formatFrequencyMask(111)).toBe("6/wk"); // all except Thu

    expect(formatFrequencyDetail(127)).toBe("Every day");
    expect(formatFrequencyDetail(42)).toBe("Mon · Wed · Fri");
    expect(formatFrequencyDetail(111)).toBe("Sun · Mon · Tue · Wed · Fri · Sat");
  });
});
