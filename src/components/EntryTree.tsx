import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { listen } from "@tauri-apps/api/event";
import { Calendar } from "lucide-react";
import { isDescendant, resolveDropAction, resolvePointerDropZone } from "../lib/entryReorder";
import { useHexisStore } from "../stores/useHexisStore";
import type { EntryNode } from "../types/models";
import { EntryRow, getEntrySymbol, type DropTarget } from "./EntryRow";
import { InlineChildInput } from "./InlineChildInput";

interface BranchProps {
  nodes: readonly EntryNode[];
  depth: number;
  parentDone?: boolean;
  hasTrailingSibling?: boolean;
  resetToken: number;
  activePopover: string | null;
  setActivePopover: (next: string | null) => void;
  addingChildForId: string | null;
  setAddingChildForId: (next: string | null) => void;
  draggedId: string | null;
  dropTarget: DropTarget | null;
  onRowPointerDown: (id: string, e: ReactPointerEvent<HTMLDivElement>) => void;
  wasJustDragged: () => boolean;
}

function findNodeById(nodes: readonly EntryNode[], id: string): EntryNode | null {
  for (const node of nodes) {
    if (node.id === id) return node;
    const found = findNodeById(node.children, id);
    if (found) return found;
  }
  return null;
}

function EntryBranch({
  nodes,
  depth,
  parentDone = false,
  hasTrailingSibling = false,
  resetToken,
  activePopover,
  setActivePopover,
  addingChildForId,
  setAddingChildForId,
  draggedId,
  dropTarget,
  onRowPointerDown,
  wasJustDragged,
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
              resetToken={resetToken}
              activePopover={activePopover}
              setActivePopover={setActivePopover}
              setAddingChildForId={setAddingChildForId}
              isDragging={draggedId === node.id}
              dropTarget={dropTarget}
              onRowPointerDown={onRowPointerDown}
              wasJustDragged={wasJustDragged}
            />
            {showChildren && (
              <EntryBranch
                nodes={node.children}
                depth={depth + 1}
                parentDone={parentDone || node.status === "done"}
                hasTrailingSibling={isAddingChild}
                resetToken={resetToken}
                activePopover={activePopover}
                setActivePopover={setActivePopover}
                addingChildForId={addingChildForId}
                setAddingChildForId={setAddingChildForId}
                draggedId={draggedId}
                dropTarget={dropTarget}
                onRowPointerDown={onRowPointerDown}
                wasJustDragged={wasJustDragged}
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
  const moveEntry = useHexisStore((s) => s.moveEntry);
  const setCollapsed = useHexisStore((s) => s.setCollapsed);

  const [resetToken, setResetToken] = useState(0);
  const [activePopover, setActivePopover] = useState<string | null>(null);
  const [addingChildForId, setAddingChildForId] = useState<string | null>(null);
  const [addingRoot, setAddingRoot] = useState(false);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragGhost, setDragGhost] = useState<{ x: number; y: number; width: number } | null>(null);
  const [dropTarget, setDropTarget] = useState<DropTarget | null>(null);

  const treeRef = useRef(tree);
  treeRef.current = tree;
  const dropTargetRef = useRef<DropTarget | null>(null);
  dropTargetRef.current = dropTarget;
  const suppressClickRef = useRef(false);
  const dragSessionRef = useRef<{
    id: string;
    pointerId: number;
    startX: number;
    startY: number;
    grabOffsetX: number;
    grabOffsetY: number;
    width: number;
    active: boolean;
  } | null>(null);

  const clearDrag = () => {
    dragSessionRef.current = null;
    setDraggedId(null);
    setDragGhost(null);
    setDropTarget(null);
    document.body.style.userSelect = "";
    document.body.style.cursor = "";
  };

  // Clear transient inline creation, editing, popovers, and active drag when drawer closes or reopens.
  useEffect(() => {
    let cancelled = false;
    const unlisteners: Array<() => void> = [];
    const resetTransient = () => {
      setAddingChildForId(null);
      setAddingRoot(false);
      setActivePopover(null);
      setResetToken((n) => n + 1);
      clearDrag();
    };
    const track = (promise: Promise<() => void>) => {
      promise
        .then((fn) => (cancelled ? fn() : unlisteners.push(fn)))
        .catch(() => undefined);
    };
    track(listen("drawer:close", resetTransient));
    track(listen("drawer:open", resetTransient));
    return () => {
      cancelled = true;
      unlisteners.forEach((fn) => fn());
    };
  }, []);

  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      const session = dragSessionRef.current;
      if (!session || session.pointerId !== e.pointerId) return;

      if (!session.active) {
        if (Math.hypot(e.clientX - session.startX, e.clientY - session.startY) < 4) return;
        session.active = true;
        suppressClickRef.current = true;
        document.body.style.userSelect = "none";
        document.body.style.cursor = "grabbing";
        setDraggedId(session.id);
      }

      setDragGhost({
        x: e.clientX - session.grabOffsetX,
        y: e.clientY - session.grabOffsetY,
        width: session.width,
      });

      const rowEl = document
        .elementFromPoint(e.clientX, e.clientY)
        ?.closest<HTMLElement>("[data-entry-row]");
      const targetId = rowEl?.dataset.entryId;
      if (!rowEl || !targetId || targetId === session.id || isDescendant(treeRef.current, session.id, targetId)) {
        if (dropTargetRef.current !== null) setDropTarget(null);
        return;
      }

      const rect = rowEl.getBoundingClientRect();
      const zone = resolvePointerDropZone(e.clientY, rect.top, rect.height, e.clientX - session.startX);
      if (dropTargetRef.current?.id !== targetId || dropTargetRef.current.zone !== zone) {
        setDropTarget({ id: targetId, zone });
      }
    };

    const endDrag = (e: PointerEvent, commit: boolean) => {
      const session = dragSessionRef.current;
      if (!session || session.pointerId !== e.pointerId) return;
      const wasActive = session.active;
      const currentDrop = dropTargetRef.current;
      clearDrag();

      if (wasActive) {
        requestAnimationFrame(() => {
          suppressClickRef.current = false;
        });
      }

      if (commit && wasActive && currentDrop) {
        const action = resolveDropAction(treeRef.current, session.id, currentDrop.id, currentDrop.zone);
        if (action) {
          const targetNode = currentDrop.zone === "inside" ? findNodeById(treeRef.current, currentDrop.id) : null;
          void moveEntry(session.id, action.parentId, action.prevId, action.nextId).then(() => {
            if (targetNode && targetNode.is_collapsed === 1) {
              void setCollapsed(targetNode.id, false);
            }
          });
        }
      }
    };

    const onPointerUp = (e: PointerEvent) => endDrag(e, true);
    const onPointerCancel = (e: PointerEvent) => endDrag(e, false);

    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerCancel);
    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerCancel);
      document.body.style.userSelect = "";
      document.body.style.cursor = "";
    };
  }, [moveEntry, setCollapsed]);

  const handleRowPointerDown = (id: string, e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    if ((e.target as HTMLElement).closest("button, input, textarea, a")) return;
    const rect = e.currentTarget.getBoundingClientRect();
    dragSessionRef.current = {
      id,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      grabOffsetX: e.clientX - rect.left,
      grabOffsetY: e.clientY - rect.top,
      width: rect.width,
      active: false,
    };
  };

  if (!ready) {
    return (
      <div className="flex flex-1 items-center justify-center text-text-muted">
        <span className="font-mono text-[13px]">Loading...</span>
      </div>
    );
  }

  const openRootInput = () => {
    if (suppressClickRef.current) return;
    setActivePopover(null);
    setAddingChildForId(null);
    setAddingRoot(true);
  };

  if (tree.length === 0) {
    return (
      <div
        onClick={(e) => {
          if (!(e.target as HTMLElement).closest("form, input, button")) openRootInput();
        }}
        className="flex flex-1 cursor-text flex-col px-[10px] py-2"
      >
        {addingRoot ? (
          <InlineChildInput
            parentId={null}
            placeholder="Add item... (*, !, -, o)"
            keepOpen
            onClose={() => setAddingRoot(false)}
            onCreated={() => undefined}
          />
        ) : (
          <div className="flex flex-1 items-center justify-center px-3 text-center text-text-muted">
            <span className="font-mono text-[13px]">No entries yet. Click here or type below to log.</span>
          </div>
        )}
      </div>
    );
  }

  const draggedNode = draggedId ? findNodeById(tree, draggedId) : null;

  return (
    <div className="flex flex-1 flex-col overflow-y-auto px-[10px] py-2">
      <EntryBranch
        nodes={tree}
        depth={0}
        resetToken={resetToken}
        activePopover={activePopover}
        setActivePopover={setActivePopover}
        addingChildForId={addingChildForId}
        setAddingChildForId={(next) => {
          if (next) setAddingRoot(false);
          setAddingChildForId(next);
        }}
        draggedId={draggedId}
        dropTarget={dropTarget}
        onRowPointerDown={handleRowPointerDown}
        wasJustDragged={() => suppressClickRef.current}
      />
      {addingRoot && (
        <InlineChildInput
          parentId={null}
          placeholder="Add item... (*, !, -, o)"
          keepOpen
          onClose={() => setAddingRoot(false)}
          onCreated={() => undefined}
        />
      )}
      <div
        onClick={openRootInput}
        aria-label="Click to add item"
        className="min-h-[48px] flex-1 cursor-text"
      />
      {draggedNode && dragGhost && (
        <div
          aria-hidden="true"
          style={{
            width: `${dragGhost.width}px`,
            transform: `translate3d(${dragGhost.x}px, ${dragGhost.y}px, 0) scale(1.01)`,
          }}
          className="pointer-events-none fixed top-0 left-0 z-50 flex min-h-[28px] items-center gap-1.5 rounded-[6px] border border-accent-blue/80 bg-bg-elevated px-2 py-1 text-text-primary shadow-[0_10px_24px_rgba(0,0,0,0.5)]"
        >
          <span className="w-[18px] shrink-0 text-center font-mono text-[15px] leading-[1.35] text-accent-blue">
            {draggedNode.status !== "done" && draggedNode.entry_type === "event" ? (
              <Calendar size={13} strokeWidth={1.75} className="inline-block align-[-2px]" />
            ) : (
              getEntrySymbol(draggedNode)
            )}
          </span>
          <span className="min-w-0 flex-1 truncate text-[15px] leading-[1.45]">
            {draggedNode.content}
          </span>
          {draggedNode.children.length > 0 && (
            <span className="shrink-0 rounded bg-bg-base px-1.5 py-0.5 font-mono text-[11px] text-text-muted">
              +{draggedNode.children.length}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
