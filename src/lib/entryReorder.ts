import type { EntryNode } from "../types/models";

export interface NeighborPair {
  prevId: string | null;
  nextId: string | null;
}

/** Resolve target neighbors when moving an entry one slot up or down among its siblings. */
export function resolveSiblingMove(
  siblings: readonly { id: string }[],
  id: string,
  direction: "up" | "down",
): NeighborPair | null {
  const index = siblings.findIndex((s) => s.id === id);
  if (index === -1) return null;
  if (direction === "up") {
    if (index === 0) return null;
    return {
      prevId: index >= 2 ? siblings[index - 2].id : null,
      nextId: siblings[index - 1].id,
    };
  }
  if (index === siblings.length - 1) return null;
  return {
    prevId: siblings[index + 1].id,
    nextId: index + 2 < siblings.length ? siblings[index + 2].id : null,
  };
}

/** Resolve target neighbors when dropping `draggedId` before/after `targetId` in the same sibling list. */
export function resolveDropNeighbors(
  siblings: readonly { id: string }[],
  draggedId: string,
  targetId: string,
  position: "before" | "after",
): NeighborPair | null {
  if (draggedId === targetId) return null;
  const fromIndex = siblings.findIndex((s) => s.id === draggedId);
  const toIndex = siblings.findIndex((s) => s.id === targetId);
  if (fromIndex === -1 || toIndex === -1) return null;

  const remaining = siblings.filter((s) => s.id !== draggedId);
  const targetInRemaining = remaining.findIndex((s) => s.id === targetId);
  const insertAt = position === "before" ? targetInRemaining : targetInRemaining + 1;
  if (insertAt === fromIndex) return null;

  return {
    prevId: insertAt > 0 ? remaining[insertAt - 1].id : null,
    nextId: insertAt < remaining.length ? remaining[insertAt].id : null,
  };
}

/** Count open and done tasks recursively across an entry tree. */
export function countTreeTasks(nodes: readonly EntryNode[]): { done: number; total: number } {
  let done = 0;
  let total = 0;
  for (const node of nodes) {
    if ((node.entry_type === "task" || node.entry_type === "priority") && (node.status === "open" || node.status === "done")) {
      total += 1;
      if (node.status === "done") done += 1;
    }
    if (node.children.length > 0) {
      const sub = countTreeTasks(node.children);
      done += sub.done;
      total += sub.total;
    }
  }
  return { done, total };
}
