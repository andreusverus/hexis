import { describe, expect, it } from "vitest";
import { consumeLeadingPrefix, formatPrefixedInput, parseQuickInput, TYPE_SYMBOL } from "../parser";

describe("TYPE_SYMBOL", () => {
  it("renders open task as checkbox square and event as calendar symbol", () => {
    expect(TYPE_SYMBOL.task).toBe("□");
    expect(TYPE_SYMBOL.priority).toBe("*");
    expect(TYPE_SYMBOL.event).toBe("📅");
    expect(TYPE_SYMBOL.note).toBe("—");
  });
});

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

describe("consumeLeadingPrefix & formatPrefixedInput", () => {
  it("consumes a leading prefix only when current type is task", () => {
    expect(consumeLeadingPrefix("* milk", "task")).toEqual({ entryType: "priority", value: "milk" });
    expect(consumeLeadingPrefix("! idea", "task")).toEqual({ entryType: "inspiration", value: "idea" });
    expect(consumeLeadingPrefix("- note", "priority")).toEqual({ entryType: "priority", value: "- note" });
  });

  it("formats entryType + trimmed content back into raw input", () => {
    expect(formatPrefixedInput("task", "Buy")).toBe("Buy");
    expect(formatPrefixedInput("priority", "Urgent")).toBe("* Urgent");
    expect(formatPrefixedInput("inspiration", "Spark")).toBe("! Spark");
  });
});
