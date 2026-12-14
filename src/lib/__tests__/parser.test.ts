import { describe, expect, it } from "vitest";
import { parseQuickInput } from "../parser";

describe("parseQuickInput", () => {
  it("defaults plain text to a task", () => {
    expect(parseQuickInput("Buy milk")).toEqual({
      entry_type: "task",
      content: "Buy milk",
    });
  });

  it("parses priority, inspiration, note, and event prefixes", () => {
    expect(parseQuickInput("* Call Alice")).toEqual({ entry_type: "priority", content: "Call Alice" });
    expect(parseQuickInput("! Design idea")).toEqual({ entry_type: "inspiration", content: "Design idea" });
    expect(parseQuickInput("- a note")).toEqual({ entry_type: "note", content: "a note" });
    expect(parseQuickInput("o a meeting")).toEqual({ entry_type: "event", content: "a meeting" });
  });

  it("does not treat words that merely start with a prefix letter as prefixes", () => {
    expect(parseQuickInput("ok then")).toEqual({ entry_type: "task", content: "ok then" });
    expect(parseQuickInput("-dash")).toEqual({ entry_type: "task", content: "-dash" });
    expect(parseQuickInput("*star")).toEqual({ entry_type: "task", content: "*star" });
  });

  it("only consumes a single leading prefix token", () => {
    expect(parseQuickInput("* * x")).toEqual({ entry_type: "priority", content: "* x" });
    expect(parseQuickInput("* - Call Alice")).toEqual({ entry_type: "priority", content: "- Call Alice" });
  });

  it("returns empty content when only prefixes are given", () => {
    expect(parseQuickInput("*   ")).toEqual({ entry_type: "priority", content: "" });
    expect(parseQuickInput("   ")).toEqual({ entry_type: "task", content: "" });
  });
});
