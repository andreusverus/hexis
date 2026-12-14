import { useEffect, useState } from "react";
import { useHexisStore } from "../stores/useHexisStore";

const UNDO_TIMEOUT_MS = 5000;

export function UndoToast() {
  const lastDeleted = useHexisStore((s) => s.lastDeleted);
  const lastDeletedHabits = useHexisStore((s) => s.lastDeletedHabits);
  const undoDelete = useHexisStore((s) => s.undoDelete);
  const undoDeleteHabits = useHexisStore((s) => s.undoDeleteHabits);
  const [visible, setVisible] = useState(false);

  const hasEntries = Boolean(lastDeleted && lastDeleted.length > 0);
  const hasHabits = Boolean(lastDeletedHabits && lastDeletedHabits.length > 0);

  useEffect(() => {
    if (!hasEntries && !hasHabits) {
      setVisible(false);
      return;
    }
    setVisible(true);
    const timer = setTimeout(() => setVisible(false), UNDO_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [lastDeleted, lastDeletedHabits, hasEntries, hasHabits]);

  const handleUndo = () => {
    setVisible(false);
    if (hasHabits) {
      void undoDeleteHabits();
    } else if (hasEntries) {
      void undoDelete();
    }
  };

  useEffect(() => {
    if (!visible) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === "INPUT" || tag === "TEXTAREA") return;
        e.preventDefault();
        setVisible(false);
        if (hasHabits) {
          void undoDeleteHabits();
        } else if (hasEntries) {
          void undoDelete();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [visible, hasHabits, hasEntries, undoDelete, undoDeleteHabits]);

  if (!visible || (!hasEntries && !hasHabits)) return null;

  const label = hasHabits
    ? `Deleted ${lastDeletedHabits!.length > 1 ? `${lastDeletedHabits!.length} habits` : "habit"}`
    : `Deleted ${lastDeleted!.length > 1 ? `${lastDeleted!.length} entries` : "entry"}`;

  return (
    <div
      role="status"
      className="absolute right-3 bottom-[52px] left-3 z-30 flex items-center justify-between rounded-[8px] border border-border-subtle bg-bg-elevated px-3 py-1.5 text-[14px] text-text-primary shadow-[0_8px_20px_rgba(0,0,0,0.45)]"
    >
      <span className="truncate text-text-muted">{label}</span>
      <button
        type="button"
        onClick={handleUndo}
        className="ml-2 shrink-0 cursor-pointer font-mono text-[13px] text-accent-blue hover:underline focus:outline-none"
      >
        Undo (Ctrl+Z)
      </button>
    </div>
  );
}
