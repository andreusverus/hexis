import { useEffect, useState } from "react";
import { useHexisStore } from "../stores/useHexisStore";

const UNDO_TIMEOUT_MS = 5000;

export function UndoToast() {
  const lastDeleted = useHexisStore((s) => s.lastDeleted);
  const undoDelete = useHexisStore((s) => s.undoDelete);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!lastDeleted || lastDeleted.length === 0) {
      setVisible(false);
      return;
    }
    setVisible(true);
    const timer = setTimeout(() => setVisible(false), UNDO_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [lastDeleted]);

  useEffect(() => {
    if (!visible) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === "INPUT" || tag === "TEXTAREA") return;
        e.preventDefault();
        setVisible(false);
        void undoDelete();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [visible, undoDelete]);

  if (!visible || !lastDeleted) return null;

  return (
    <div
      role="status"
      className="absolute right-3 bottom-[52px] left-3 flex items-center justify-between rounded-[8px] border border-border-subtle bg-bg-elevated px-3 py-1.5 text-[14px] text-text-primary shadow-[0_8px_20px_rgba(0,0,0,0.45)]"
    >
      <span className="truncate text-text-muted">
        Deleted {lastDeleted.length > 1 ? `${lastDeleted.length} entries` : "entry"}
      </span>
      <button
        type="button"
        onClick={() => {
          setVisible(false);
          void undoDelete();
        }}
        className="ml-2 shrink-0 cursor-pointer font-mono text-[13px] text-accent-blue hover:underline focus:outline-none"
      >
        Undo (Ctrl+Z)
      </button>
    </div>
  );
}
