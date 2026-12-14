import type { EntryType } from "../types/models";

export const MAX_ENTRY_CONTENT_LENGTH = 280;

export interface ParsedInput {
  entry_type: EntryType;
  content: string;
}

const PREFIX_MAP: Record<string, EntryType> = {
  "*": "priority",
  "!": "inspiration",
  "-": "note",
  o: "event",
};

const TYPE_PREFIX: Partial<Record<EntryType, string>> = {
  priority: "*",
  inspiration: "!",
  note: "-",
  event: "o",
};

export const TYPE_SYMBOL: Record<EntryType, string> = {
  task: "•",
  priority: "*",
  inspiration: "!",
  event: "○",
  note: "—",
};

export const TYPE_COLOR: Record<EntryType, string> = {
  task: "text-text-primary",
  priority: "text-accent-orange",
  inspiration: "text-accent-blue",
  event: "text-text-primary",
  note: "text-text-primary",
};

/** Consume a single whitespace-delimited leading prefix when current type is `task`. */
export function consumeLeadingPrefix(
  input: string,
  currentType: EntryType,
): { entryType: EntryType; value: string } {
  if (currentType === "task") {
    const match = /^(\S+)\s+([\s\S]*)$/.exec(input);
    if (match && match[1] in PREFIX_MAP) {
      return {
        entryType: PREFIX_MAP[match[1]],
        value: match[2].slice(0, MAX_ENTRY_CONTENT_LENGTH),
      };
    }
  }
  return { entryType: currentType, value: input.slice(0, MAX_ENTRY_CONTENT_LENGTH) };
}

/** Combine an active entryType and trimmed text into raw quick-input string. */
export function formatPrefixedInput(entryType: EntryType, trimmed: string): string {
  const prefix = TYPE_PREFIX[entryType];
  return prefix ? `${prefix} ${trimmed}` : trimmed;
}

/**
 * Quick-input grammar: optional single `*` (priority), `!` (inspiration),
 * `-` (note), or `o` (event) whitespace-delimited prefix, then content.
 */
export function parseQuickInput(input: string): ParsedInput {
  const rest = input.trim();
  const match = /^(\S+)(?:\s+([\s\S]*))?$/.exec(rest);
  if (match && match[1] in PREFIX_MAP) {
    return { entry_type: PREFIX_MAP[match[1]], content: (match[2] ?? "").trimStart() };
  }
  return { entry_type: "task", content: rest };
}
