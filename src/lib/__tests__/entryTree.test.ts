import { describe, expect, it } from "vitest";
import type { Entry } from "../../types/models";
import {
  appendOrder,
  buildEntryTree,
  needsRebalance,
  orderBetween,
  rebalancedOrders,
} from "../entryTree";

function entry(
  id: string,
  parent_id: string | null,
  sort_order: number,
  created_at = "2026-12-14T00:00:00Z",
  overrides: Partial<Entry> = {},
): Entry {
  return {
    id,
    collection: "daily",
    log_date: "2026-12-14",
    parent_id,
    sort_order,
    entry_type: "task",
    status: "open",
    is_collapsed: 0,
    content: id,
    origin_entry_id: null,
    migrated_to_id: null,
    created_at,
    updated_at: created_at,
    completed_at: null,
    ...overrides,
  };
}

describe("buildEntryTree", () => {
  it("nests children and grandchildren in ascending sort_order", () => {
    const tree = buildEntryTree([
      entry("gc", "c2", 1000),
      entry("c2", "r1", 2000),
      entry("c1", "r1", 1000),
      entry("r2", null, 2000),
      entry("r1", null, 1000),
    ]);
    expect(tree.map((n) => n.id)).toEqual(["r1", "r2"]);
    expect(tree[0].children.map((n) => n.id)).toEqual(["c1", "c2"]);
    expect(tree[0].children[1].children.map((n) => n.id)).toEqual(["gc"]);
  });

  it("breaks sort_order ties by created_at", () => {
    const tree = buildEntryTree([
      entry("late", null, 1000, "2026-12-14T02:00:00Z"),
      entry("early", null, 1000, "2026-12-14T01:00:00Z"),
    ]);
    expect(tree.map((n) => n.id)).toEqual(["early", "late"]);
  });

  it("treats entries with a missing parent as roots", () => {
    const tree = buildEntryTree([entry("orphan", "gone", 1000)]);
    expect(tree.map((n) => n.id)).toEqual(["orphan"]);
  });

  it("does not mutate input rows", () => {
    const rows = [entry("a", null, 1000)];
    buildEntryTree(rows);
    expect("children" in rows[0]).toBe(false);
  });

  it("pins open priority tasks to the top and unpins done priority tasks", () => {
    const tree = buildEntryTree([
      entry("t1", null, 1000),
      entry("p_done", null, 2000, "2026-12-14T00:00:00Z", { entry_type: "priority", status: "done" }),
      entry("p_open", null, 3000, "2026-12-14T00:00:00Z", { entry_type: "priority", status: "open" }),
      entry("t2", null, 4000),
    ]);
    expect(tree.map((n) => n.id)).toEqual(["p_open", "t1", "p_done", "t2"]);
  });
});

describe("fractional ordering", () => {
  it("appends at max + 1000, or 1000 when empty", () => {
    expect(appendOrder([])).toBe(1000);
    expect(appendOrder([1000, 3000, 2000])).toBe(4000);
  });

  it("computes midpoint between neighbours", () => {
    expect(orderBetween(1000, 2000)).toBe(1500);
  });

  it("handles open ends", () => {
    expect(orderBetween(null, null)).toBe(1000);
    expect(orderBetween(2000, null)).toBe(3000);
    expect(orderBetween(null, 2000)).toBe(1000);
  });

  it("flags rebalance when gap is under 0.0001", () => {
    expect(needsRebalance(1000, 1000.00005)).toBe(true);
    expect(needsRebalance(1000, 1000.001)).toBe(false);
  });

  it("produces 1000-step rebalanced orders", () => {
    expect(rebalancedOrders(3)).toEqual([1000, 2000, 3000]);
    expect(rebalancedOrders(0)).toEqual([]);
  });
});
