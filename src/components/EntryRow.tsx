import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent as ReactPointerEvent } from "react";
import { Calendar, ChevronDown, ChevronRight, Play, Redo2, Trash2, Undo2 } from "lucide-react";
import { Tooltip } from "./Tooltip";
import { resolveMigrateBounds } from "../lib/dates";
import { resolveSiblingMove, type DropZone } from "../lib/entryReorder";
import { MAX_ENTRY_CONTENT_LENGTH } from "../lib/parser";
import { useHexisStore } from "../stores/useHexisStore";
import type { EntryNode } from "../types/models";

export interface DropTarget {
  id: string;
  zone: DropZone;
}

interface EntryRowProps {
  node: EntryNode;
  siblings: readonly EntryNode[];
  parentDone?: boolean;
  resetToken: number;
  activePopover: string | null;
  setActivePopover: (next: string | null) => void;
  setAddingChildForId: (next: string | null) => void;
  isDragging: boolean;
  dropTarget: DropTarget | null;
  onRowPointerDown: (id: string, e: ReactPointerEvent<HTMLDivElement>) => void;
  wasJustDragged: () => boolean;
}

function focusRow(id: string) {
  requestAnimationFrame(() => {
    document.querySelector<HTMLElement>(`[data-entry-id="${id}"]`)?.focus({ preventScroll: true });
  });
}

export function getEntrySymbol(node: EntryNode): string {
  if (node.status === "done") {
    return node.entry_type === "task" || node.entry_type === "priority" ? "☑" : "×";
  }
  if (node.entry_type === "priority") return "*";
  if (node.status === "doing") return "▶";
  if (node.entry_type === "inspiration") return "!";
  if (node.entry_type === "event") return "📅";
  if (node.entry_type === "note") return "—";
  return "□";
}

export function EntryRow({
  node,
  siblings,
  parentDone = false,
  resetToken,
  activePopover,
  setActivePopover,
  setAddingChildForId,
  isDragging,
  dropTarget,
  onRowPointerDown,
  wasJustDragged,
}: EntryRowProps) {
  const activeDate = useHexisStore((s) => s.date);
  const toggleDone = useHexisStore((s) => s.toggleDone);
  const toggleDoing = useHexisStore((s) => s.toggleDoing);
  const editContent = useHexisStore((s) => s.editContent);
  const cycleEntryType = useHexisStore((s) => s.cycleEntryType);
  const toggleEntryType = useHexisStore((s) => s.toggleEntryType);
  const setCollapsed = useHexisStore((s) => s.setCollapsed);
  const deleteEntry = useHexisStore((s) => s.deleteEntry);
  const indent = useHexisStore((s) => s.indent);
  const outdent = useHexisStore((s) => s.outdent);
  const reorder = useHexisStore((s) => s.reorder);
  const migrate = useHexisStore((s) => s.migrate);
  const unmigrate = useHexisStore((s) => s.unmigrate);

  const migrateBounds = resolveMigrateBounds(activeDate);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(node.content);
  const [textExpanded, setTextExpanded] = useState(false);
  const [targetDate, setTargetDate] = useState(() => migrateBounds.defaultDate);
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

  // Cancel active inline editing when the drawer closes or reopens.
  useEffect(() => {
    if (resetToken === 0) return;
    setEditing(false);
    setDraft(node.content);
  }, [resetToken, node.content]);

  const isMigrateOpen = activePopover === node.id;
  const isDoing = node.status === "doing";
  const isDone = node.status === "done";
  const isMigrated = node.status === "migrated";
  const isMuted = node.status !== "open" && node.status !== "doing";
  const isStruck = isDone || parentDone;
  const isTaskLike = node.entry_type === "task" || node.entry_type === "priority";
  const canToggleTask = isTaskLike && (node.status === "open" || node.status === "doing" || node.status === "done");
  const canToggleDoing = isTaskLike && (node.status === "open" || node.status === "doing");
  const canMigrate = isTaskLike && (node.status === "open" || node.status === "doing");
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
    if (editing || isMigrateOpen) return;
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
      if (e.key === "ArrowUp") {
        if (idx > 0) rows[idx - 1].focus();
        else {
          const headerTarget =
            document.querySelector<HTMLElement>("[data-header-today]") ??
            document.querySelector<HTMLElement>("header button:not(:disabled)");
          headerTarget?.focus();
        }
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
    if (!e.ctrlKey && !e.metaKey && !e.altKey && (e.key === "w" || e.key === "W") && canToggleDoing) {
      e.preventDefault();
      void toggleDoing(node.id).then(() => focusRow(node.id));
      return;
    }
    if (e.key === "Enter" && e.shiftKey) {
      e.preventDefault();
      if (hasChildren && isCollapsed) void setCollapsed(node.id, false);
      setAddingChildForId(node.id);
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

  const isDropTarget = dropTarget?.id === node.id;
  const dropZone = isDropTarget ? dropTarget.zone : null;
  const shiftClass =
    dropZone === "before"
      ? "translate-y-[4px]"
      : dropZone === "after"
        ? "-translate-y-[4px]"
        : "translate-y-0";

  return (
    <div className="relative">
      {dropZone === "before" && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-[1px] right-1 left-1 z-20 flex items-center"
        >
          <span className="h-[6px] w-[6px] shrink-0 rounded-full bg-accent-blue" />
          <span className="h-[2px] flex-1 bg-accent-blue" />
        </div>
      )}
      <div
        data-entry-row
        data-entry-id={node.id}
        tabIndex={0}
        onKeyDown={handleRowKeyDown}
        onPointerDown={(e) => {
          if (!editing) onRowPointerDown(node.id, e);
        }}
        className={`group flex min-h-[28px] items-start gap-1 rounded-[6px] px-1 py-1 transition-[transform,opacity,background-color] duration-150 ease-[cubic-bezier(0.16,1,0.3,1)] hover:bg-bg-elevated focus:bg-bg-elevated focus:outline-none ${shiftClass} ${
          editing ? "bg-bg-elevated" : "select-none touch-none cursor-grab"
        } ${
          isDoing ? "bg-accent-blue-soft/50 shadow-[inset_2px_0_0_var(--accent-blue)]" : ""
        } ${
          isDragging ? "cursor-grabbing opacity-25 ring-1 ring-dashed ring-border-subtle" : ""
        } ${
          dropZone === "inside" ? "bg-accent-blue-soft ring-1 ring-accent-blue/80" : ""
        }`}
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
          className={`mt-[1px] w-[18px] shrink-0 text-center font-mono text-[15px] leading-[1.35] select-none focus:outline-none ${
            canToggleTask ? "cursor-pointer hover:text-accent-blue" : "cursor-default"
          } ${
            isMuted || parentDone
              ? "text-text-muted"
              : isDoing
                ? "text-accent-blue"
                : node.entry_type === "priority"
                  ? "text-accent-orange"
                  : node.entry_type === "inspiration"
                    ? "text-accent-blue"
                    : "text-text-primary"
          }`}
        >
          {node.status !== "done" && node.entry_type === "event" ? (
            <Calendar size={13} strokeWidth={1.75} className="inline-block align-[-2px]" />
          ) : (
            getEntrySymbol(node)
          )}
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
            className="min-w-0 flex-1 resize-none overflow-hidden border-b border-accent-blue bg-transparent px-0 text-[15px] leading-[1.45] text-text-primary focus:outline-none"
          />
        ) : (
          <div className="min-w-0 flex-1">
            <span
              onClick={() => {
                if (wasJustDragged()) return;
                setDraft(node.content);
                setEditing(true);
              }}
              className={`break-words text-[15px] leading-[1.45] ${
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
            {isMigrated && (
              <span className="ml-1.5 font-mono text-[12px] text-text-muted/70 select-none">
                moved
              </span>
            )}
            {node.content.length > 70 && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setTextExpanded((v) => !v);
                }}
                className="cursor-pointer font-mono text-[12px] text-text-muted hover:text-accent-blue focus:outline-none"
              >
                {textExpanded ? "less" : "more"}
              </button>
            )}
          </div>
        )}

        {!editing && (
          <span className="flex shrink-0 items-center gap-0.5 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100">
            {canToggleDoing && (
              <Tooltip content={isDoing ? "Stop working (W)" : "Start working (W)"}>
                <button
                  type="button"
                  aria-label={isDoing ? "Stop working" : "Start working"}
                  aria-pressed={isDoing}
                  onClick={() => void toggleDoing(node.id)}
                  className={`flex h-5 w-5 cursor-pointer items-center justify-center rounded hover:bg-bg-base focus:outline-none ${
                    isDoing ? "text-accent-blue" : "text-text-muted hover:text-text-primary"
                  }`}
                >
                  <Play size={12} strokeWidth={1.75} className={isDoing ? "fill-current" : undefined} />
                </button>
              </Tooltip>
            )}
            {canMigrate && (
              <Tooltip content={`Move to ${migrateBounds.quickLabel.toLowerCase()}`}>
                <button
                  type="button"
                  aria-label={`Move to ${migrateBounds.quickLabel.toLowerCase()}`}
                  onClick={() => {
                    setTargetDate(migrateBounds.defaultDate);
                    setActivePopover(isMigrateOpen ? null : node.id);
                  }}
                  className="flex h-5 w-5 cursor-pointer items-center justify-center rounded text-text-muted hover:bg-bg-base hover:text-text-primary focus:outline-none"
                >
                  <Redo2 size={13} strokeWidth={1.75} />
                </button>
              </Tooltip>
            )}
            {isMigrated && (
              <Tooltip content="Undo move">
                <button
                  type="button"
                  aria-label="Undo move"
                  onClick={() => void unmigrate(node.id)}
                  className="flex h-5 w-5 cursor-pointer items-center justify-center rounded text-text-muted hover:bg-bg-base hover:text-text-primary focus:outline-none"
                >
                  <Undo2 size={13} strokeWidth={1.75} />
                </button>
              </Tooltip>
            )}
            <Tooltip content="Delete">
              <button
                type="button"
                aria-label="Delete entry"
                onClick={() => void deleteEntry(node.id)}
                className="flex h-5 w-5 cursor-pointer items-center justify-center rounded text-text-muted hover:bg-bg-base hover:text-text-primary focus:outline-none"
              >
                <Trash2 size={13} strokeWidth={1.75} />
              </button>
            </Tooltip>
          </span>
        )}
      </div>

      {dropZone === "after" && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-1 -bottom-[1px] left-1 z-20 flex items-center"
        >
          <span className="h-[6px] w-[6px] shrink-0 rounded-full bg-accent-blue" />
          <span className="h-[2px] flex-1 bg-accent-blue" />
        </div>
      )}
      {dropZone === "inside" && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-1 -bottom-[1px] left-7 z-20 flex items-center gap-1"
        >
          <span className="h-[6px] w-[6px] shrink-0 rounded-full bg-accent-blue" />
          <span className="h-[2px] flex-1 bg-accent-blue" />
          <span className="rounded bg-bg-elevated px-1 font-mono text-[10px] text-accent-blue">
            nest
          </span>
        </div>
      )}

      {isMigrateOpen && (
        <div
          onKeyDown={handlePopoverKeyDown}
          className="mt-1 ml-6 flex items-center gap-1.5 rounded-[6px] border border-border-subtle bg-bg-elevated p-1.5 text-[13px]"
        >
          <button
            type="button"
            onClick={() => {
              setActivePopover(null);
              void migrate(node.id, migrateBounds.quickDate);
            }}
            className="cursor-pointer rounded bg-accent-blue px-2 py-0.5 font-mono text-text-primary focus:outline-none"
          >
            {migrateBounds.quickLabel}
          </button>
          <input
            type="date"
            min={migrateBounds.minDate}
            value={targetDate}
            onChange={(e) => setTargetDate(e.target.value)}
            aria-label="Move target date"
            className="min-w-0 flex-1 rounded border border-border-subtle bg-bg-base px-1.5 py-0.5 font-mono text-[13px] text-text-primary focus:border-accent-blue focus:outline-none"
          />
          <button
            type="button"
            disabled={!targetDate || targetDate < migrateBounds.minDate}
            onClick={() => {
              if (!targetDate || targetDate < migrateBounds.minDate) return;
              setActivePopover(null);
              void migrate(node.id, targetDate);
            }}
            className="cursor-pointer rounded border border-border-subtle px-2 py-0.5 font-mono text-text-primary hover:border-accent-blue disabled:cursor-not-allowed disabled:opacity-40 focus:outline-none"
          >
            Move
          </button>
        </div>
      )}
    </div>
  );
}
