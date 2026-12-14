import { useEffect, useRef, useState, type DragEvent, type KeyboardEvent } from "react";
import { ChevronDown, ChevronRight, Trash2 } from "lucide-react";
import { addDays, todayLocal } from "../lib/dates";
import { resolveDropNeighbors, resolveSiblingMove } from "../lib/entryReorder";
import { MAX_ENTRY_CONTENT_LENGTH } from "../lib/parser";
import { useHexisStore } from "../stores/useHexisStore";
import type { EntryNode } from "../types/models";

export interface DragInfo {
  id: string;
  parentId: string | null;
}

export interface DropTarget {
  id: string;
  position: "before" | "after";
}

interface EntryRowProps {
  node: EntryNode;
  siblings: readonly EntryNode[];
  parentDone?: boolean;
  activePopover: { id: string; mode: "migrate" | "schedule" } | null;
  setActivePopover: (next: { id: string; mode: "migrate" | "schedule" } | null) => void;
  dragInfo: DragInfo | null;
  setDragInfo: (next: DragInfo | null) => void;
  dropTarget: DropTarget | null;
  setDropTarget: (next: DropTarget | null) => void;
}

function focusRow(id: string) {
  requestAnimationFrame(() => {
    document.querySelector<HTMLElement>(`[data-entry-id="${id}"]`)?.focus({ preventScroll: true });
  });
}

function getSymbol(node: EntryNode): string {
  if (node.status === "done") return "×";
  if (node.status === "migrated") return ">";
  if (node.status === "scheduled") return "<";
  if (node.entry_type === "priority") return "*";
  if (node.entry_type === "inspiration") return "!";
  if (node.entry_type === "event") return "○";
  if (node.entry_type === "note") return "—";
  return "•";
}

export function EntryRow({
  node,
  siblings,
  parentDone = false,
  activePopover,
  setActivePopover,
  dragInfo,
  setDragInfo,
  dropTarget,
  setDropTarget,
}: EntryRowProps) {
  const activeDate = useHexisStore((s) => s.date);
  const toggleDone = useHexisStore((s) => s.toggleDone);
  const editContent = useHexisStore((s) => s.editContent);
  const cycleEntryType = useHexisStore((s) => s.cycleEntryType);
  const toggleEntryType = useHexisStore((s) => s.toggleEntryType);
  const setCollapsed = useHexisStore((s) => s.setCollapsed);
  const deleteEntry = useHexisStore((s) => s.deleteEntry);
  const indent = useHexisStore((s) => s.indent);
  const outdent = useHexisStore((s) => s.outdent);
  const reorder = useHexisStore((s) => s.reorder);
  const migrate = useHexisStore((s) => s.migrate);
  const schedule = useHexisStore((s) => s.schedule);

  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(node.content);
  const [textExpanded, setTextExpanded] = useState(false);
  const [targetDate, setTargetDate] = useState(() => addDays(activeDate, 1));
  const [targetMonth, setTargetMonth] = useState(() => activeDate.slice(0, 7));
  const editRef = useRef<HTMLTextAreaElement>(null);

  const syncTextareaHeight = (el: HTMLTextAreaElement) => {
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  };

  useEffect(() => {
    if (editing && editRef.current) {
      const textarea = editRef.current;
      syncTextareaHeight(textarea);
      textarea.focus({ preventScroll: true });
      const end = textarea.value.length;
      textarea.setSelectionRange(end, end);
    }
  }, [editing]);

  const popoverMode = activePopover?.id === node.id ? activePopover.mode : null;
  const isMuted = node.status !== "open";
  const isDone = node.status === "done";
  const isStruck = isDone || parentDone;
  const canToggleTask =
    (node.entry_type === "task" || node.entry_type === "priority") &&
    (node.status === "open" || node.status === "done");
  const hasChildren = node.children.length > 0;
  const isCollapsed = node.is_collapsed === 1;

  const commitEdit = (restoreFocus = false) => {
    const trimmed = draft.trim().slice(0, MAX_ENTRY_CONTENT_LENGTH);
    setEditing(false);
    if (trimmed && trimmed !== node.content) {
      void editContent(node.id, trimmed).then(() => {
        if (restoreFocus) focusRow(node.id);
      });
    } else {
      setDraft(node.content);
      if (restoreFocus) focusRow(node.id);
    }
  };

  const handleRowKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (editing || popoverMode) return;
    if (e.key === "Tab") {
      e.preventDefault();
      const op = e.shiftKey ? outdent(node.id) : indent(node.id);
      void op.then(() => focusRow(node.id));
      return;
    }
    if (e.altKey && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
      e.preventDefault();
      const move = resolveSiblingMove(siblings, node.id, e.key === "ArrowUp" ? "up" : "down");
      if (move) {
        void reorder(node.id, move.prevId, move.nextId).then(() => focusRow(node.id));
      }
      return;
    }
    if (e.key === "ArrowUp" || e.key === "ArrowDown") {
      e.preventDefault();
      const rows = Array.from(document.querySelectorAll<HTMLElement>("[data-entry-row]"));
      const idx = rows.indexOf(e.currentTarget);
      if (e.key === "ArrowUp" && idx > 0) {
        rows[idx - 1].focus();
      } else if (e.key === "ArrowDown") {
        if (idx >= 0 && idx < rows.length - 1) rows[idx + 1].focus();
        else document.querySelector<HTMLElement>("[data-quick-input]")?.focus();
      }
      return;
    }
    if (e.key === " " && canToggleTask) {
      e.preventDefault();
      void toggleDone(node.id).then(() => focusRow(node.id));
      return;
    }
    if (e.key === "Enter") {
      e.preventDefault();
      setDraft(node.content);
      setEditing(true);
      return;
    }
    if (e.shiftKey && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
      e.preventDefault();
      void cycleEntryType(node.id, e.key === "ArrowRight" ? 1 : -1).then(() => focusRow(node.id));
      return;
    }
    if (e.key === "*") {
      e.preventDefault();
      void toggleEntryType(node.id, "priority").then(() => focusRow(node.id));
      return;
    }
    if (e.key === "!") {
      e.preventDefault();
      void toggleEntryType(node.id, "inspiration").then(() => focusRow(node.id));
      return;
    }
    if (((e.key === "ArrowLeft" || e.key === "ArrowRight") || (!e.ctrlKey && !e.metaKey && !e.altKey && (e.key === "c" || e.key === "C"))) && hasChildren) {
      e.preventDefault();
      const nextCollapsed = e.key === "ArrowLeft" ? true : e.key === "ArrowRight" ? false : !isCollapsed;
      void setCollapsed(node.id, nextCollapsed).then(() => focusRow(node.id));
      return;
    }
    if (e.key === "Delete" || e.key === "Backspace") {
      e.preventDefault();
      const rows = Array.from(document.querySelectorAll<HTMLElement>("[data-entry-row]"));
      const idx = rows.indexOf(e.currentTarget);
      const nextFocus = rows[idx + 1] ?? rows[idx - 1] ?? document.querySelector<HTMLElement>("[data-quick-input]");
      void deleteEntry(node.id).then(() => nextFocus?.focus());
    }
  };

  const handleEditKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      commitEdit(true);
    } else if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      setDraft(node.content);
      setEditing(false);
      focusRow(node.id);
    }
  };

  const handlePopoverKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      setActivePopover(null);
      focusRow(node.id);
    }
  };

  const handleDragStart = (e: DragEvent<HTMLDivElement>) => {
    if (editing) {
      e.preventDefault();
      return;
    }
    e.stopPropagation();
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", node.id);
    setDragInfo({ id: node.id, parentId: node.parent_id });
  };

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    if (!dragInfo || dragInfo.id === node.id || dragInfo.parentId !== node.parent_id) return;
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = "move";
    const rect = e.currentTarget.getBoundingClientRect();
    const position = e.clientY - rect.top < rect.height / 2 ? "before" : "after";
    if (dropTarget?.id !== node.id || dropTarget.position !== position) {
      setDropTarget({ id: node.id, position });
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    if (!dragInfo || dragInfo.id === node.id || dragInfo.parentId !== node.parent_id) return;
    e.preventDefault();
    e.stopPropagation();
    const position = dropTarget?.id === node.id ? dropTarget.position : "after";
    const neighbors = resolveDropNeighbors(siblings, dragInfo.id, node.id, position);
    setDragInfo(null);
    setDropTarget(null);
    if (neighbors) {
      void reorder(dragInfo.id, neighbors.prevId, neighbors.nextId);
    }
  };

  const dropIndicatorClass =
    dropTarget?.id === node.id
      ? dropTarget.position === "before"
        ? "border-t-2 border-t-accent-blue"
        : "border-b-2 border-b-accent-blue"
      : "";

  return (
    <div>
      <div
        data-entry-row
        data-entry-id={node.id}
        tabIndex={0}
        draggable={!editing}
        onKeyDown={handleRowKeyDown}
        onDragStart={handleDragStart}
        onDragOver={handleDragOver}
        onDrop={handleDrop}
        onDragEnd={() => {
          setDragInfo(null);
          setDropTarget(null);
        }}
        className={`group flex min-h-[28px] items-start gap-1 rounded-[6px] px-1 py-1 hover:bg-bg-elevated focus:bg-bg-elevated focus:outline-none ${
          editing ? "bg-bg-elevated" : ""
        } ${dropIndicatorClass}`}
      >
        <span className="mt-[2px] flex w-[14px] shrink-0 items-center justify-center">
          {hasChildren ? (
            <button
              type="button"
              aria-label={isCollapsed ? "Expand children" : "Collapse children"}
              onClick={() => void setCollapsed(node.id, !isCollapsed)}
              className="flex h-4 w-4 cursor-pointer items-center justify-center rounded text-text-muted hover:text-text-primary focus:outline-none"
            >
              {isCollapsed ? (
                <ChevronRight size={12} strokeWidth={1.75} />
              ) : (
                <ChevronDown size={12} strokeWidth={1.75} />
              )}
            </button>
          ) : null}
        </span>

        <button
          type="button"
          disabled={!canToggleTask}
          aria-label={canToggleTask ? (isDone ? "Mark task open" : "Mark task done") : undefined}
          onClick={() => canToggleTask && void toggleDone(node.id)}
          className={`mt-[1px] w-[18px] shrink-0 text-center font-mono text-[13px] leading-[1.35] select-none focus:outline-none ${
            canToggleTask ? "cursor-pointer hover:text-accent-blue" : "cursor-default"
          } ${
            isMuted || parentDone
              ? "text-text-muted"
              : node.entry_type === "priority"
                ? "text-accent-orange"
                : node.entry_type === "inspiration"
                  ? "text-accent-blue"
                  : "text-text-primary"
          }`}
        >
          {getSymbol(node)}
        </button>

        {editing ? (
          <textarea
            ref={editRef}
            rows={1}
            value={draft}
            maxLength={MAX_ENTRY_CONTENT_LENGTH}
            onChange={(e) => {
              setDraft(e.target.value);
              syncTextareaHeight(e.currentTarget);
            }}
            onKeyDown={handleEditKeyDown}
            onBlur={() => commitEdit(false)}
            aria-label="Edit entry content"
            className="min-w-0 flex-1 resize-none overflow-hidden border-b border-accent-blue bg-transparent px-0 text-[13px] leading-[1.45] text-text-primary focus:outline-none"
          />
        ) : (
          <div className="min-w-0 flex-1">
            <span
              onClick={() => {
                setDraft(node.content);
                setEditing(true);
              }}
              className={`cursor-text break-words text-[13px] leading-[1.45] ${
                node.content.length > 70 && !textExpanded
                  ? "line-clamp-2 overflow-hidden"
                  : "block"
              } ${
                isStruck
                  ? "text-text-muted line-through"
                  : isMuted
                    ? "text-text-muted"
                    : "text-text-primary"
              }`}
            >
              {node.content}
            </span>
            {node.content.length > 70 && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setTextExpanded((v) => !v);
                }}
                className="cursor-pointer font-mono text-[10px] text-text-muted hover:text-accent-blue focus:outline-none"
              >
                {textExpanded ? "less" : "more"}
              </button>
            )}
          </div>
        )}

        {!editing && (
          <span className="flex shrink-0 items-center gap-0.5 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100">
          {node.status === "open" && (
            <>
              <button
                type="button"
                title="Migrate (>)"
                aria-label="Migrate entry"
                onClick={() => {
                  setTargetDate(addDays(activeDate, 1));
                  setActivePopover(
                    popoverMode === "migrate" ? null : { id: node.id, mode: "migrate" },
                  );
                }}
                className="flex h-5 w-5 cursor-pointer items-center justify-center rounded font-mono text-[12px] text-text-muted hover:bg-bg-base hover:text-text-primary focus:outline-none"
              >
                &gt;
              </button>
              <button
                type="button"
                title="Schedule to Future (<)"
                aria-label="Schedule entry"
                onClick={() => {
                  setTargetMonth(activeDate.slice(0, 7));
                  setActivePopover(
                    popoverMode === "schedule" ? null : { id: node.id, mode: "schedule" },
                  );
                }}
                className="flex h-5 w-5 cursor-pointer items-center justify-center rounded font-mono text-[12px] text-text-muted hover:bg-bg-base hover:text-text-primary focus:outline-none"
              >
                &lt;
              </button>
            </>
          )}
          <button
            type="button"
            title="Delete"
            aria-label="Delete entry"
            onClick={() => void deleteEntry(node.id)}
            className="flex h-5 w-5 cursor-pointer items-center justify-center rounded text-text-muted hover:bg-bg-base hover:text-text-primary focus:outline-none"
          >
            <Trash2 size={13} strokeWidth={1.75} />
          </button>
        </span>
        )}
      </div>

      {popoverMode === "migrate" && (
        <div
          onKeyDown={handlePopoverKeyDown}
          className="mt-1 ml-6 flex items-center gap-1.5 rounded-[6px] border border-border-subtle bg-bg-elevated p-1.5 text-[11px]"
        >
          <button
            type="button"
            onClick={() => {
              setActivePopover(null);
              void migrate(node.id, todayLocal());
            }}
            className="cursor-pointer rounded bg-accent-blue px-2 py-0.5 font-mono text-text-primary focus:outline-none"
          >
            Today
          </button>
          <input
            type="date"
            value={targetDate}
            onChange={(e) => setTargetDate(e.target.value)}
            aria-label="Migrate target date"
            className="min-w-0 flex-1 rounded border border-border-subtle bg-bg-base px-1.5 py-0.5 font-mono text-[11px] text-text-primary focus:border-accent-blue focus:outline-none"
          />
          <button
            type="button"
            onClick={() => {
              if (!targetDate) return;
              setActivePopover(null);
              void migrate(node.id, targetDate);
            }}
            className="cursor-pointer rounded border border-border-subtle px-2 py-0.5 font-mono text-text-primary hover:border-accent-blue focus:outline-none"
          >
            Move
          </button>
        </div>
      )}

      {popoverMode === "schedule" && (
        <div
          onKeyDown={handlePopoverKeyDown}
          className="mt-1 ml-6 flex items-center gap-1.5 rounded-[6px] border border-border-subtle bg-bg-elevated p-1.5 text-[11px]"
        >
          <input
            type="month"
            value={targetMonth}
            onChange={(e) => setTargetMonth(e.target.value)}
            aria-label="Schedule target month"
            className="min-w-0 flex-1 rounded border border-border-subtle bg-bg-base px-1.5 py-0.5 font-mono text-[11px] text-text-primary focus:border-accent-blue focus:outline-none"
          />
          <button
            type="button"
            onClick={() => {
              setActivePopover(null);
              void schedule(node.id, targetMonth || null);
            }}
            className="cursor-pointer rounded bg-accent-blue px-2 py-0.5 font-mono text-text-primary focus:outline-none"
          >
            Month
          </button>
          <button
            type="button"
            onClick={() => {
              setActivePopover(null);
              void schedule(node.id, null);
            }}
            className="cursor-pointer rounded border border-border-subtle px-2 py-0.5 font-mono text-text-muted hover:text-text-primary focus:outline-none"
          >
            Undated
          </button>
        </div>
      )}
    </div>
  );
}
