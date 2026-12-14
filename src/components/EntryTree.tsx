import { useState } from "react";
import { useHexisStore } from "../stores/useHexisStore";
import type { EntryNode } from "../types/models";
import { EntryRow, type DragInfo, type DropTarget } from "./EntryRow";

interface BranchProps {
  nodes: readonly EntryNode[];
  depth: number;
  parentDone?: boolean;
  activePopover: { id: string; mode: "migrate" | "schedule" } | null;
  setActivePopover: (next: { id: string; mode: "migrate" | "schedule" } | null) => void;
  dragInfo: DragInfo | null;
  setDragInfo: (next: DragInfo | null) => void;
  dropTarget: DropTarget | null;
  setDropTarget: (next: DropTarget | null) => void;
}

function EntryBranch({
  nodes,
  depth,
  parentDone = false,
  activePopover,
  setActivePopover,
  dragInfo,
  setDragInfo,
  dropTarget,
  setDropTarget,
}: BranchProps) {
  return (
    <div className={depth > 0 ? "ml-[8px] border-l border-border-subtle pl-[8px]" : undefined}>
      {nodes.map((node) => (
        <div key={node.id}>
          <EntryRow
            node={node}
            siblings={nodes}
            parentDone={parentDone}
            activePopover={activePopover}
            setActivePopover={setActivePopover}
            dragInfo={dragInfo}
            setDragInfo={setDragInfo}
            dropTarget={dropTarget}
            setDropTarget={setDropTarget}
          />
          {node.children.length > 0 && node.is_collapsed === 0 && (
            <EntryBranch
              nodes={node.children}
              depth={depth + 1}
              parentDone={parentDone || node.status === "done"}
              activePopover={activePopover}
              setActivePopover={setActivePopover}
              dragInfo={dragInfo}
              setDragInfo={setDragInfo}
              dropTarget={dropTarget}
              setDropTarget={setDropTarget}
            />
          )}
        </div>
      ))}
    </div>
  );
}

export function EntryTree() {
  const tree = useHexisStore((s) => s.tree);
  const ready = useHexisStore((s) => s.ready);
  const [activePopover, setActivePopover] = useState<{
    id: string;
    mode: "migrate" | "schedule";
  } | null>(null);
  const [dragInfo, setDragInfo] = useState<DragInfo | null>(null);
  const [dropTarget, setDropTarget] = useState<DropTarget | null>(null);

  if (!ready) {
    return (
      <div className="flex flex-1 items-center justify-center text-text-muted">
        <span className="font-mono text-[11px]">Loading...</span>
      </div>
    );
  }

  if (tree.length === 0) {
    return (
      <div className="flex flex-1 items-center justify-center px-3 text-center text-text-muted">
        <span className="font-mono text-[11px]">No entries yet. Type below to log.</span>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto px-[10px] py-2">
      <EntryBranch
        nodes={tree}
        depth={0}
        activePopover={activePopover}
        setActivePopover={setActivePopover}
        dragInfo={dragInfo}
        setDragInfo={setDragInfo}
        dropTarget={dropTarget}
        setDropTarget={setDropTarget}
      />
    </div>
  );
}
