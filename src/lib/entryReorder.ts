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

export type DropZone = "before" | "inside" | "after";

/** Horizontal rightward drag offset (px) required to intentionally nest under a hovered row. */
export const NEST_DRAG_OFFSET_X = 24;

/** Vertical drags split 50/50 into before/after; dragging right >= 24px switches to nesting inside. */
export function resolvePointerDropZone(
  clientY: number,
  rectTop: number,
  rectHeight: number,
  dragDeltaX: number,
): DropZone {
  if (dragDeltaX >= NEST_DRAG_OFFSET_X) return "inside";
  return clientY - rectTop < rectHeight / 2 ? "before" : "after";
}

export interface MoveTarget {
  parentId: string | null;
  prevId: string | null;
  nextId: string | null;
}

function findNode(nodes: readonly EntryNode[], id: string): EntryNode | null {
  for (const node of nodes) {
    if (node.id === id) return node;
    const found = findNode(node.children, id);
    if (found) return found;
  }
  return null;
}

function findLocation(
  nodes: readonly EntryNode[],
  id: string,
  parentId: string | null = null,
): { node: EntryNode; siblings: readonly EntryNode[]; parentId: string | null } | null {
  for (const node of nodes) {
    if (node.id === id) return { node, siblings: nodes, parentId };
    const found = findLocation(node.children, id, node.id);
    if (found) return found;
  }
  return null;
}

/** True when `candidateId` is a strict descendant of `ancestorId` in `nodes`. */
export function isDescendant(nodes: readonly EntryNode[], ancestorId: string, candidateId: string): boolean {
  if (ancestorId === candidateId) return false;
  const ancestor = findNode(nodes, ancestorId);
  return ancestor ? findNode(ancestor.children, candidateId) !== null : false;
}

/** Resolve target parent and sibling neighbors for pointer drag-and-drop (before/inside/after), blocking cycles. */
export function resolveDropAction(
  nodes: readonly EntryNode[],
  draggedId: string,
  targetId: string,
  zone: DropZone,
): MoveTarget | null {
  if (draggedId === targetId || isDescendant(nodes, draggedId, targetId)) return null;
  const targetLoc = findLocation(nodes, targetId);
  if (!targetLoc) return null;

  if (zone === "inside") {
    const kids = targetLoc.node.children;
    if (kids.length > 0 && kids[kids.length - 1].id === draggedId) return null;
    const remainingKids = kids.filter((k) => k.id !== draggedId);
    return {
      parentId: targetLoc.node.id,
      prevId: remainingKids.length > 0 ? remainingKids[remainingKids.length - 1].id : null,
      nextId: null,
    };
  }

  const fromIndex = targetLoc.siblings.findIndex((s) => s.id === draggedId);
  const remaining = targetLoc.siblings.filter((s) => s.id !== draggedId);
  const targetIndex = remaining.findIndex((s) => s.id === targetId);
  if (targetIndex === -1) return null;
  const insertAt = zone === "before" ? targetIndex : targetIndex + 1;
  if (fromIndex !== -1 && insertAt === fromIndex) return null;

  return {
    parentId: targetLoc.parentId,
    prevId: insertAt > 0 ? remaining[insertAt - 1].id : null,
    nextId: insertAt < remaining.length ? remaining[insertAt].id : null,
  };
}

/** Count open, doing, and done tasks recursively across an entry tree. */
export function countTreeTasks(nodes: readonly EntryNode[]): { done: number; total: number } {
  let done = 0;
  let total = 0;
  for (const node of nodes) {
    if (
      (node.entry_type === "task" || node.entry_type === "priority") &&
      (node.status === "open" || node.status === "doing" || node.status === "done")
    ) {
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
