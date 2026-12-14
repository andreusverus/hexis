import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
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

interface InlineChildInputProps {
  parentId: string;
  onClose: () => void;
  onCreated: (childId: string | null) => void;
}

export function InlineChildInput({ parentId, onClose, onCreated }: InlineChildInputProps) {
  const [value, setValue] = useState("");
  const [entryType, setEntryType] = useState<EntryType>("task");
  const inputRef = useRef<HTMLInputElement>(null);
  const addEntry = useHexisStore((s) => s.addEntry);

  useEffect(() => {
    inputRef.current?.focus({ preventScroll: true });
  }, []);

  const handleChange = (next: string) => {
    const res = consumeLeadingPrefix(next, entryType);
    if (res.entryType !== entryType) setEntryType(res.entryType);
    setValue(res.value);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      onClose();
      return;
    }
    if (e.key === "Backspace" && value.length === 0 && entryType !== "task") {
      e.preventDefault();
      setEntryType("task");
    }
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const trimmed = value.trim();
    if (!trimmed) return;
    const raw = formatPrefixedInput(entryType, trimmed);
    const created = await addEntry(raw, parentId);
    onCreated(created?.id ?? null);
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="flex min-h-[28px] items-center gap-1 px-1 py-1"
    >
      <span className="w-[14px] shrink-0" />
      <span
        className={`w-[18px] shrink-0 text-center font-mono text-[var(--font-entry-size)] leading-[1.35] select-none ${TYPE_COLOR[entryType]}`}
      >
        {entryType === "event" ? (
          <Calendar size={13} strokeWidth={1.75} className="inline-block align-[-2px]" />
        ) : (
          TYPE_SYMBOL[entryType]
        )}
      </span>
      <input
        ref={inputRef}
        type="text"
        value={value}
        maxLength={MAX_ENTRY_CONTENT_LENGTH}
        onChange={(e) => handleChange(e.target.value)}
        onKeyDown={handleKeyDown}
        onBlur={() => {
          if (!value.trim()) onClose();
        }}
        placeholder="Add nested item... (Esc to close)"
        aria-label="Add nested entry"
        className="min-w-0 flex-1 border-b border-accent-blue bg-transparent px-0 text-[var(--font-entry-size)] leading-[1.45] text-text-primary placeholder:text-text-muted focus:outline-none"
      />
    </form>
  );
}
