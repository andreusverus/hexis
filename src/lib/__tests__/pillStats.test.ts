import { describe, expect, it } from "vitest";
import { pillProgressPercent } from "../pillStats";

describe("pillProgressPercent", () => {
  it("returns 0 for 0/0", () => {
    expect(pillProgressPercent(0, 0)).toBe(0);
  });

  it("returns 0 for negative total", () => {
    expect(pillProgressPercent(3, -1)).toBe(0);
  });

  it("returns percentage for partial progress", () => {
    expect(pillProgressPercent(3, 5)).toBe(60);
  });

  it("returns 100 for complete progress", () => {
    expect(pillProgressPercent(5, 5)).toBe(100);
  });

  it("clamps over-range done to 100", () => {
    expect(pillProgressPercent(7, 5)).toBe(100);
  });

  it("clamps negative done to 0", () => {
    expect(pillProgressPercent(-2, 5)).toBe(0);
  });
});
