export type CollectionType = "daily" | "inbox" | "future";
export type EntryType = "task" | "event" | "note";
export type EntryStatus = "open" | "done" | "migrated" | "scheduled";

export interface Entry {
  id: string;
  collection: CollectionType;
  log_date: string | null; // 'YYYY-MM-DD' | 'YYYY-MM' | null
  parent_id: string | null;
  sort_order: number;
  entry_type: EntryType;
  status: EntryStatus;
  is_priority: 0 | 1; // *
  is_inspiration: 0 | 1; // !
  is_collapsed: 0 | 1;
  content: string;
  origin_entry_id: string | null;
  migrated_to_id: string | null;
  created_at: string;
  updated_at: string;
  completed_at: string | null;
}

export interface EntryNode extends Entry {
  children: EntryNode[];
}

export interface Habit {
  id: string;
  name: string;
  icon: string;
  frequency_mask: number; // 1..127 (default 127)
  sort_order: number;
  is_archived: 0 | 1;
  created_at: string;
}

export interface HabitWithStatus extends Habit {
  completedToday: boolean;
  streak: number;
}

export interface PlacementSettings {
  edge: "right" | "left";
  monitorIndex: number;
  offsetYPercent: number; // 0..100 (default 50 = vertically centered)
  shortcut: string; // default 'Alt+J'
  autostart: boolean;
}
