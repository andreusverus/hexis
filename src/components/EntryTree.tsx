import { useState } from "react";
import { useHexisStore } from "../stores/useHexisStore";
import type { EntryNode } from "../types/models";
import { EntryRow, type DragInfo, type DropTarget } from "./EntryRow";
import { InlineChildInput } from "./InlineChildInput";

interface BranchProps {
  nodes: readonly EntryNode[];
  depth: number;
  parentDone?: boolean;
  hasTrailingSibling?: boolean;
  activePopover: string | null;
  setActivePopover: (next: string | null) => void;
  addingChildForId: string | null;
  setAddingChildForId: (next: string | null) => void;
  dragInfo: DragInfo | null;
  setDragInfo: (next: DragInfo | null) => void;
  dropTarget: DropTarget | null;
  setDropTarget: (next: DropTarget | null) => void;
}

function EntryBranch({
  nodes,
  depth,
  parentDone = false,
  hasTrailingSibling = false,
  activePopover,
  setActivePopover,
  addingChildForId,
  setAddingChildForId,
  dragInfo,
  setDragInfo,
  dropTarget,
  setDropTarget,
}: BranchProps) {
  return (
    <div className={depth > 0 ? "ml-[11px]" : undefined}>
      {nodes.map((node, index) => {
        const isLast = index === nodes.length - 1 && !hasTrailingSibling;
        const isAddingChild = addingChildForId === node.id;
        const showChildren = node.children.length > 0 && node.is_collapsed === 0;
        return (
          <div key={node.id} className={depth > 0 ? "relative pl-[12px]" : undefined}>
            {depth > 0 && (
              <>
                <span
                  aria-hidden="true"
                  className={`pointer-events-none absolute top-0 left-0 w-px bg-text-muted/30 ${
                    isLast ? "h-[15px]" : "bottom-0"
                  }`}
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-[15px] left-0 h-px w-[10px] bg-text-muted/30"
                />
              </>
            )}
            <EntryRow
              node={node}
              siblings={nodes}
              parentDone={parentDone}
              activePopover={activePopover}
              setActivePopover={setActivePopover}
              setAddingChildForId={setAddingChildForId}
              dragInfo={dragInfo}
              setDragInfo={setDragInfo}
              dropTarget={dropTarget}
              setDropTarget={setDropTarget}
            />
            {showChildren && (
              <EntryBranch
                nodes={node.children}
                depth={depth + 1}
                parentDone={parentDone || node.status === "done"}
                hasTrailingSibling={isAddingChild}
                activePopover={activePopover}
                setActivePopover={setActivePopover}
                addingChildForId={addingChildForId}
                setAddingChildForId={setAddingChildForId}
                dragInfo={dragInfo}
                setDragInfo={setDragInfo}
                dropTarget={dropTarget}
                setDropTarget={setDropTarget}
              />
            )}
            {isAddingChild && (
              <div className="ml-[11px]">
                <div className="relative pl-[12px]">
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute top-0 left-0 h-[15px] w-px bg-text-muted/30"
                  />
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute top-[15px] left-0 h-px w-[10px] bg-text-muted/30"
                  />
                  <InlineChildInput
                    parentId={node.id}
                    onClose={() => {
                      setAddingChildForId(null);
                      requestAnimationFrame(() => {
                        document
                          .querySelector<HTMLElement>(`[data-entry-id="${node.id}"]`)
                          ?.focus({ preventScroll: true });
                      });
                    }}
                    onCreated={(childId) => {
                      setAddingChildForId(null);
                      const targetId = childId ?? node.id;
                      requestAnimationFrame(() => {
                        document
                          .querySelector<HTMLElement>(`[data-entry-id="${targetId}"]`)
                          ?.focus({ preventScroll: true });
                      });
                    }}
                  />
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

export function EntryTree() {
  const tree = useHexisStore((s) => s.tree);
  const ready = useHexisStore((s) => s.ready);
  const collection = useHexisStore((s) => s.collection);
  const yesterdayOpenCount = useHexisStore((s) => s.yesterdayOpenCount);
  const shiftDate = useHexisStore((s) => s.shiftDate);
  const [activePopover, setActivePopover] = useState<string | null>(null);
  const [addingChildForId, setAddingChildForId] = useState<string | null>(null);
  const [dragInfo, setDragInfo] = useState<DragInfo | null>(null);
  const [dropTarget, setDropTarget] = useState<DropTarget | null>(null);

  if (!ready) {
    return (
      <div className="flex flex-1 items-center justify-center text-text-muted">
        <span className="font-mono text-[13px]">Loading...</span>
      </div>
    );
  }

  const yesterdayBanner =
    collection === "daily" && yesterdayOpenCount > 0 ? (
      <button
        type="button"
        onClick={() => void shiftDate(-1)}
        className="mb-2 flex w-full cursor-pointer items-center justify-between rounded-[6px] border border-border-subtle bg-bg-elevated px-2.5 py-1.5 text-left font-mono text-[12px] text-text-muted transition-colors hover:border-accent-blue/60 hover:text-text-primary focus:outline-none"
      >
        <span>
          {yesterdayOpenCount} open {yesterdayOpenCount === 1 ? "task" : "tasks"} from yesterday
        </span>
        <span className="text-accent-blue">Review →</span>
      </button>
    ) : null;

  if (tree.length === 0) {
    return (
      <div className="flex flex-1 flex-col px-[10px] py-2">
        {yesterdayBanner}
        <div className="flex flex-1 items-center justify-center px-3 text-center text-text-muted">
          <span className="font-mono text-[13px]">No entries yet. Type below to log.</span>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto px-[10px] py-2">
      {yesterdayBanner}
      <EntryBranch
        nodes={tree}
        depth={0}
        activePopover={activePopover}
        setActivePopover={setActivePopover}
        addingChildForId={addingChildForId}
        setAddingChildForId={setAddingChildForId}
        dragInfo={dragInfo}
        setDragInfo={setDragInfo}
        dropTarget={dropTarget}
        setDropTarget={setDropTarget}
      />
    </div>
  );
}
