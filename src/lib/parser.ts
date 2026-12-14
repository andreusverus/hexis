import type { EntryType } from "../types/models";

export interface ParsedInput {
  entry_type: EntryType;
  is_priority: 0 | 1;
  is_inspiration: 0 | 1;
  content: string;
}

/**
 * Quick-input grammar: optional `*` / `!` signifiers (each once, any order),
 * then an optional `-` (note) or `o` (event) type prefix, then content.
 * Prefixes must be whole whitespace-delimited tokens.
 */
export function parseQuickInput(input: string): ParsedInput {
  let rest = input.trim();
  let is_priority: 0 | 1 = 0;
  let is_inspiration: 0 | 1 = 0;
  let entry_type: EntryType = "task";

  const take = (): string | null => {
    const m = /^(\S+)(?:\s+([\s\S]*))?$/.exec(rest);
    return m ? m[1] : null;
  };
  const drop = (token: string) => {
    rest = rest.slice(token.length).trimStart();
  };

  for (;;) {
    const token = take();
    if (token === "*" && !is_priority) {
      is_priority = 1;
    } else if (token === "!" && !is_inspiration) {
      is_inspiration = 1;
    } else {
      break;
    }
    drop(token);
  }

  const token = take();
  if (token === "-" || token === "o") {
    entry_type = token === "-" ? "note" : "event";
    drop(token);
  }

  return { entry_type, is_priority, is_inspiration, content: rest };
}
