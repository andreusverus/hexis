import { describe, expect, it } from "vitest";
import {
  addDays,
  formatHeaderDate,
  formatLocalDate,
  parseLocalDate,
  resolveMigrateBounds,
  weekdayBit,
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
