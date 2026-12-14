import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { listen } from "@tauri-apps/api/event";
import { MAX_ENTRY_CONTENT_LENGTH } from "../lib/parser";
import { useHexisStore } from "../stores/useHexisStore";
import type { EntryType } from "../types/models";

const TYPE_SYMBOL: Record<EntryType, string> = {
  task: "•",
  priority: "*",
  inspiration: "!",
  event: "○",
  note: "—",
};

const TYPE_PREFIX: Partial<Record<EntryType, string>> = {
  priority: "*",
  inspiration: "!",
  note: "-",
  event: "o",
};

const PREFIX_TO_TYPE: Record<string, EntryType> = {
  "*": "priority",
  "!": "inspiration",
  "-": "note",
  o: "event",
};

const TYPE_COLOR: Record<EntryType, string> = {
  task: "text-text-primary",
  priority: "text-accent-orange",
  inspiration: "text-accent-blue",
  event: "text-text-primary",
  note: "text-text-primary",
};

export function QuickInputBar() {
  const [value, setValue] = useState("");
  const [entryType, setEntryType] = useState<EntryType>("task");
  const inputRef = useRef<HTMLInputElement>(null);
  const addEntry = useHexisStore((s) => s.addEntry);

  useEffect(() => {
    let cancelled = false;
    let unlisten: (() => void) | undefined;
    let rafId: number | null = null;

    const focusInput = () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        rafId = requestAnimationFrame(() => {
          inputRef.current?.focus({ preventScroll: true });
        });
      });
    };

    focusInput();

    listen("drawer:open", () => {
      focusInput();
    })
      .then((fn) => {
        if (cancelled) fn();
        else unlisten = fn;
      })
      .catch(() => undefined);

    const onWindowKeyDown = (e: globalThis.KeyboardEvent) => {
      if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target?.isContentEditable) {
        return;
      }
      e.preventDefault();
      inputRef.current?.focus({ preventScroll: true });
    };
    window.addEventListener("keydown", onWindowKeyDown);

    return () => {
      cancelled = true;
      unlisten?.();
      window.removeEventListener("keydown", onWindowKeyDown);
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, []);

  const handleChange = (next: string) => {
    let rest = next;
    let nextType = entryType;

    if (nextType === "task") {
      const match = /^(\S+)\s+([\s\S]*)$/.exec(rest);
      if (match && match[1] in PREFIX_TO_TYPE) {
        nextType = PREFIX_TO_TYPE[match[1]];
        rest = match[2];
      }
    }

    if (nextType !== entryType) setEntryType(nextType);
    setValue(rest.slice(0, MAX_ENTRY_CONTENT_LENGTH));
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (
      e.key === "ArrowUp" &&
      e.currentTarget.selectionStart === 0 &&
      e.currentTarget.selectionEnd === 0
    ) {
      const rows = document.querySelectorAll<HTMLElement>("[data-entry-row]");
      if (rows.length > 0) {
        e.preventDefault();
        rows[rows.length - 1].focus();
      }
      return;
    }
    if (e.key === "Backspace" && value.length === 0 && entryType !== "task") {
      e.preventDefault();
      setEntryType("task");
    }
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = value.trim();
    if (!trimmed) return;
    const prefix = TYPE_PREFIX[entryType];
    const raw = prefix ? `${prefix} ${trimmed}` : trimmed;
    setValue("");
    setEntryType("task");
    void addEntry(raw);
    inputRef.current?.focus();
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="flex h-[44px] shrink-0 items-center gap-1.5 border-t border-border-subtle bg-bg-elevated px-3 transition-colors focus-within:border-t-accent-blue"
    >
      <span
        className={`inline-block w-[14px] shrink-0 text-center font-mono text-[13px] select-none ${TYPE_COLOR[entryType]}`}
      >
        {TYPE_SYMBOL[entryType]}
      </span>
      <input
        ref={inputRef}
        data-quick-input
        type="text"
        value={value}
        maxLength={MAX_ENTRY_CONTENT_LENGTH}
        onChange={(e) => handleChange(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder="Add task... (*, !, -, o)"
        aria-label="Quick capture entry"
        className="min-w-0 flex-1 bg-transparent text-[13px] leading-[1.45] text-text-primary placeholder:text-text-muted focus:outline-none"
      />
      {value.length >= 200 && (
        <span
          className={`shrink-0 font-mono text-[10px] ${
            value.length >= MAX_ENTRY_CONTENT_LENGTH
              ? "text-accent-blue"
              : "text-text-muted"
          }`}
        >
          {value.length}/{MAX_ENTRY_CONTENT_LENGTH}
        </span>
      )}
    </form>
  );
}
