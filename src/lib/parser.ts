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
