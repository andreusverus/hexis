import type { Entry, EntryNode } from "../types/models";

const STEP = 1000;
const MIN_GAP = 0.0001;

function isPinnedPriority(e: { entry_type?: string; status?: string }): boolean {
  return e.entry_type === "priority" && (e.status === "open" || e.status === "doing");
}

export function compareEntries(
  a: { sort_order: number; created_at: string; entry_type?: string; status?: string },
  b: { sort_order: number; created_at: string; entry_type?: string; status?: string },
): number {
  const pinDiff = Number(isPinnedPriority(b)) - Number(isPinnedPriority(a));
  return pinDiff || a.sort_order - b.sort_order || (a.created_at < b.created_at ? -1 : a.created_at > b.created_at ? 1 : 0);
}

/** Assemble flat rows into a tree in O(n log n). Missing parents become roots. */
export function buildEntryTree(entries: Entry[]): EntryNode[] {
  const nodes = new Map<string, EntryNode>();
  for (const e of entries) nodes.set(e.id, { ...e, children: [] });

  const roots: EntryNode[] = [];
  for (const node of nodes.values()) {
    const parent = node.parent_id ? nodes.get(node.parent_id) : undefined;
    (parent ? parent.children : roots).push(node);
  }

  const sortDeep = (list: EntryNode[]) => {
    list.sort(compareEntries);
    for (const n of list) sortDeep(n.children);
  };
  sortDeep(roots);
  return roots;
}

export function appendOrder(siblingOrders: number[]): number {
  return siblingOrders.length === 0 ? STEP : Math.max(...siblingOrders) + STEP;
}

/** Sort order for a slot between two neighbours (either may be absent). */
export function orderBetween(prev: number | null, next: number | null): number {
  if (prev !== null && next !== null) return (prev + next) / 2;
  if (prev !== null) return prev + STEP;
  if (next !== null) return next - STEP;
  return STEP;
}

export function needsRebalance(prev: number, next: number): boolean {
  return Math.abs(next - prev) < MIN_GAP;
}

export function rebalancedOrders(count: number): number[] {
  return Array.from({ length: count }, (_, i) => (i + 1) * STEP);
}
