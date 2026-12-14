import { describe, expect, it } from "vitest";
import { parseQuickInput } from "../parser";

describe("parseQuickInput", () => {
  it("defaults plain text to a task", () => {
    expect(parseQuickInput("Buy milk")).toEqual({
      entry_type: "task",
      is_priority: 0,
      is_inspiration: 0,
      content: "Buy milk",
    });
  });

  it("parses note and event prefixes", () => {
    expect(parseQuickInput("- a note")).toMatchObject({ entry_type: "note", content: "a note" });
    expect(parseQuickInput("o a meeting")).toMatchObject({ entry_type: "event", content: "a meeting" });
  });

  it("composes signifier with type prefix", () => {
    expect(parseQuickInput("* - Call Alice")).toEqual({
      entry_type: "note",
      is_priority: 1,
      is_inspiration: 0,
      content: "Call Alice",
    });
    expect(parseQuickInput("! o Design review")).toEqual({
      entry_type: "event",
      is_priority: 0,
      is_inspiration: 1,
      content: "Design review",
    });
  });

  it("accepts both signifiers in any order", () => {
    const a = parseQuickInput("* ! idea");
    const b = parseQuickInput("! * idea");
    expect(a).toEqual(b);
    expect(a).toMatchObject({ is_priority: 1, is_inspiration: 1, entry_type: "task", content: "idea" });
  });

  it("does not treat words that merely start with a prefix letter as prefixes", () => {
    expect(parseQuickInput("ok then")).toMatchObject({ entry_type: "task", content: "ok then" });
    expect(parseQuickInput("-dash")).toMatchObject({ entry_type: "task", content: "-dash" });
  });

  it("treats a repeated signifier as content", () => {
    expect(parseQuickInput("* * x")).toMatchObject({ is_priority: 1, content: "* x" });
  });

  it("returns empty content when only prefixes are given", () => {
    expect(parseQuickInput("* -   ").content).toBe("");
    expect(parseQuickInput("   ").content).toBe("");
  });
});
