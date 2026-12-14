import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { listen } from "@tauri-apps/api/event";
import { Calendar } from "lucide-react";
import {
  MAX_ENTRY_CONTENT_LENGTH,
  TYPE_COLOR,
  TYPE_SYMBOL,
  consumeLeadingPrefix,
  formatPrefixedInput,
} from "../lib/parser";
import { useHexisStore } from "../stores/useHexisStore";
import type { EntryType } from "../types/models";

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
    const res = consumeLeadingPrefix(next, entryType);
    if (res.entryType !== entryType) setEntryType(res.entryType);
    setValue(res.value);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (
      e.key === "ArrowUp" &&
      e.currentTarget.selectionStart === 0 &&
      e.currentTarget.selectionEnd === 0
    ) {
      e.preventDefault();
      const rows = document.querySelectorAll<HTMLElement>("[data-entry-row]");
      if (rows.length > 0) {
        rows[rows.length - 1].focus();
      } else {
        const headerTarget =
          document.querySelector<HTMLElement>("[data-header-today]") ??
          document.querySelector<HTMLElement>("header button:not(:disabled)");
        headerTarget?.focus();
      }
      return;
    }
    if (
      e.key === "ArrowDown" &&
      e.currentTarget.selectionStart === value.length &&
      e.currentTarget.selectionEnd === value.length
    ) {
      const habitsBtn = document.querySelector<HTMLElement>("[data-footer-habits]");
      if (habitsBtn) {
        e.preventDefault();
        habitsBtn.focus();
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
    const raw = formatPrefixedInput(entryType, trimmed);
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
        className={`inline-block w-[14px] shrink-0 text-center font-mono text-[15px] select-none ${TYPE_COLOR[entryType]}`}
      >
        {entryType === "event" ? (
          <Calendar size={13} strokeWidth={1.75} className="inline-block align-[-2px]" />
        ) : (
          TYPE_SYMBOL[entryType]
        )}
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
        className="min-w-0 flex-1 bg-transparent text-[15px] leading-[1.45] text-text-primary placeholder:text-text-muted focus:outline-none"
      />
      {value.length >= 200 && (
        <span
          className={`shrink-0 font-mono text-[12px] ${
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
