import { describe, expect, it } from "vitest";
import type { EntryNode } from "../../types/models";
import { countTreeTasks, resolveDropNeighbors, resolveSiblingMove } from "../entryReorder";

const siblings = [{ id: "a" }, { id: "b" }, { id: "c" }];

function makeNode(
  overrides: Partial<EntryNode> & { id: string },
): EntryNode {
  return {
    collection: "daily",
    log_date: "2026-12-14",
    parent_id: null,
    sort_order: 1000,
    entry_type: "task",
    status: "open",
    is_collapsed: 0,
    content: overrides.id,
    origin_entry_id: null,
    migrated_to_id: null,
    created_at: "2026-12-14T00:00:00Z",
    updated_at: "2026-12-14T00:00:00Z",
    completed_at: null,
    children: [],
    ...overrides,
  };
}

describe("resolveSiblingMove", () => {
  it("moves middle item up between null and first", () => {
    expect(resolveSiblingMove(siblings, "b", "up")).toEqual({ prevId: null, nextId: "a" });
  });

  it("moves last item up between first and second", () => {
    expect(resolveSiblingMove(siblings, "c", "up")).toEqual({ prevId: "a", nextId: "b" });
  });

  it("moves first item down between second and third", () => {
    expect(resolveSiblingMove(siblings, "a", "down")).toEqual({ prevId: "b", nextId: "c" });
  });

  it("moves middle item down after third", () => {
    expect(resolveSiblingMove(siblings, "b", "down")).toEqual({ prevId: "c", nextId: null });
  });

  it("returns null at boundaries or for missing id", () => {
    expect(resolveSiblingMove(siblings, "a", "up")).toBeNull();
    expect(resolveSiblingMove(siblings, "c", "down")).toBeNull();
    expect(resolveSiblingMove(siblings, "missing", "up")).toBeNull();
  });
});

describe("resolveDropNeighbors", () => {
  it("resolves dropping before target", () => {
    expect(resolveDropNeighbors(siblings, "c", "a", "before")).toEqual({ prevId: null, nextId: "a" });
    expect(resolveDropNeighbors(siblings, "a", "c", "before")).toEqual({ prevId: "b", nextId: "c" });
  });

  it("resolves dropping after target", () => {
    expect(resolveDropNeighbors(siblings, "a", "c", "after")).toEqual({ prevId: "c", nextId: null });
    expect(resolveDropNeighbors(siblings, "c", "a", "after")).toEqual({ prevId: "a", nextId: "b" });
  });

  it("returns null when dropping onto self or missing target", () => {
    expect(resolveDropNeighbors(siblings, "b", "b", "before")).toBeNull();
    expect(resolveDropNeighbors(siblings, "b", "missing", "after")).toBeNull();
  });

  it("returns null when drop results in no position change", () => {
    expect(resolveDropNeighbors(siblings, "a", "b", "before")).toBeNull();
    expect(resolveDropNeighbors(siblings, "b", "a", "after")).toBeNull();
  });
});

describe("countTreeTasks", () => {
  it("counts open and done tasks recursively while ignoring notes, events, migrated, and scheduled", () => {
    const tree: EntryNode[] = [
      makeNode({
        id: "t1",
        status: "done",
        children: [
          makeNode({ id: "t1-1", status: "open" }),
          makeNode({ id: "n1", entry_type: "note", status: "open" }),
        ],
      }),
      makeNode({ id: "t2", status: "migrated" }),
      makeNode({ id: "t3", status: "scheduled" }),
      makeNode({ id: "e1", entry_type: "event", status: "open" }),
      makeNode({ id: "i1", entry_type: "inspiration", status: "open" }),
      makeNode({ id: "p1", entry_type: "priority", status: "open" }),
      makeNode({ id: "p2", entry_type: "priority", status: "done" }),
      makeNode({ id: "t4", status: "done" }),
    ];
    expect(countTreeTasks(tree)).toEqual({ done: 3, total: 5 });
  });
});
