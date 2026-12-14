import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { ArrowLeft, ChevronDown, ChevronUp, Plus } from "lucide-react";
import { Tooltip } from "./Tooltip";
import { formatFrequencyDetail, formatFrequencyMask, maskToWeekdays, weekdaysToMask } from "../lib/dates";
import { useHexisStore } from "../stores/useHexisStore";
import type { Habit } from "../types/models";

const DAY_LABELS = ["S", "M", "T", "W", "T", "F", "S"] as const;
const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const;

const inputCls =
  "rounded-[6px] border border-border-subtle bg-bg-base px-2.5 py-1 text-[13px] text-text-primary placeholder:text-text-muted focus:border-accent-blue focus:ring-1 focus:ring-accent-blue focus:outline-none";
const iconBtnCls =
  "flex h-[24px] w-[24px] shrink-0 cursor-pointer items-center justify-center rounded-[6px] text-text-muted transition-colors hover:bg-bg-elevated hover:text-text-primary disabled:cursor-not-allowed disabled:opacity-40 focus:ring-1 focus:ring-accent-blue focus:outline-none";

function WeekdayChips({
  days,
  onToggle,
  label,
}: {
  days: readonly boolean[];
  onToggle: (index: number) => void;
  label: string;
}) {
  return (
    <div className="flex items-center gap-1" role="group" aria-label={label}>
      {days.map((on, i) => (
        <Tooltip key={i} content={DAY_NAMES[i]}>
          <button
            type="button"
            aria-pressed={on}
            aria-label={DAY_NAMES[i]}
            onClick={() => onToggle(i)}
            className={`flex h-[24px] w-[24px] shrink-0 cursor-pointer items-center justify-center rounded-[6px] border font-mono text-[11px] transition-colors focus:ring-1 focus:ring-accent-blue focus:outline-none ${
              on
                ? "border-accent-blue bg-accent-blue-soft text-text-primary"
                : "border-border-subtle bg-bg-elevated text-text-muted hover:text-text-primary"
            }`}
          >
            {DAY_LABELS[i]}
          </button>
        </Tooltip>
      ))}
    </div>
  );
}

function ManageHabitRow({
  habit,
  isFirst,
  isLast,
  selected,
  onToggleSelect,
  editing,
  onToggleEdit,
}: {
  habit: Habit;
  isFirst: boolean;
  isLast: boolean;
  selected: boolean;
  onToggleSelect: () => void;
  editing: boolean;
  onToggleEdit: () => void;
}) {
  const updateHabit = useHexisStore((s) => s.updateHabit);
  const deleteHabits = useHexisStore((s) => s.deleteHabits);
  const reorderHabit = useHexisStore((s) => s.reorderHabit);

  const [name, setName] = useState(habit.name);
  const [days, setDays] = useState(() => maskToWeekdays(habit.frequency_mask));
  const [daysOpen, setDaysOpen] = useState(false);
  const nameInputRef = useRef<HTMLInputElement>(null);

  // Resync only day chips after mask commit so an active name draft is never clobbered.
  useEffect(() => {
    setDays(maskToWeekdays(habit.frequency_mask));
  }, [habit.frequency_mask]);

  useEffect(() => {
    if (editing) {
      setName(habit.name);
      requestAnimationFrame(() => {
        nameInputRef.current?.focus({ preventScroll: true });
      });
    } else {
      setDaysOpen(false);
    }
  }, [editing, habit.name]);

  const commitName = () => {
    const trimmed = name.trim();
    if (!trimmed) {
      setName(habit.name);
      return;
    }
    if (trimmed !== habit.name) {
      setName(trimmed);
      void updateHabit(habit.id, { name: trimmed });
    }
  };

  const toggleDay = (index: number) => {
    const next = days.map((d, i) => (i === index ? !d : d));
    const mask = weekdaysToMask(next);
    if (mask === 0) return;
    setDays(next);
    void updateHabit(habit.id, { frequency_mask: mask });
  };

  const onNameKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      commitName();
      onToggleEdit();
    } else if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      setName(habit.name);
      onToggleEdit();
    }
  };

  if (!editing) {
    return (
      <div className="flex h-[38px] items-center justify-between gap-2 border-b border-border-subtle px-1 last:border-b-0">
        <span className="flex min-w-0 flex-1 items-center gap-2">
          <button
            type="button"
            aria-pressed={selected}
            aria-label={`Select ${habit.name}`}
            onClick={onToggleSelect}
            className={`w-[16px] shrink-0 cursor-pointer text-center font-mono text-[14px] transition-colors focus:ring-1 focus:ring-accent-blue focus:outline-none ${
              selected ? "text-accent-blue" : "text-text-muted hover:text-text-primary"
            }`}
          >
            {selected ? "☑" : "□"}
          </button>
          <button
            type="button"
            onClick={onToggleEdit}
            className="flex min-w-0 flex-1 cursor-pointer items-center gap-1.5 text-left focus:ring-1 focus:ring-accent-blue focus:outline-none"
          >
            {habit.icon && habit.icon !== "•" && (
              <span aria-hidden="true" className="shrink-0 text-[13px]">
                {habit.icon}
              </span>
            )}
            <span className="truncate text-[14px] text-text-primary">{habit.name}</span>
          </button>
        </span>
        <span className="flex shrink-0 items-center gap-2">
          <Tooltip content={formatFrequencyDetail(habit.frequency_mask)}>
            <span className="font-mono text-[11px] text-text-muted">
              {formatFrequencyMask(habit.frequency_mask)}
            </span>
          </Tooltip>
          <button
            type="button"
            aria-expanded={false}
            onClick={onToggleEdit}
            className="cursor-pointer rounded-[5px] px-1.5 py-0.5 font-mono text-[11px] text-text-muted transition-colors hover:bg-bg-elevated hover:text-text-primary focus:ring-1 focus:ring-accent-blue focus:outline-none"
          >
            Edit
          </button>
        </span>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2 border-b border-border-subtle px-1 py-2 last:border-b-0">
      <div className="flex items-center gap-1.5">
        <input
          ref={nameInputRef}
          aria-label={`Name for ${habit.name}`}
          value={name}
          onChange={(e) => setName(e.target.value)}
          onBlur={commitName}
          onKeyDown={onNameKeyDown}
          className="min-w-0 flex-1 border-b border-accent-blue bg-transparent py-0.5 text-[14px] text-text-primary focus:ring-1 focus:ring-accent-blue focus:outline-none"
        />
        <button
          type="button"
          aria-label={`Move ${habit.name} up`}
          disabled={isFirst}
          onClick={() => void reorderHabit(habit.id, -1)}
          className={iconBtnCls}
        >
          <ChevronUp size={14} strokeWidth={1.75} />
        </button>
        <button
          type="button"
          aria-label={`Move ${habit.name} down`}
          disabled={isLast}
          onClick={() => void reorderHabit(habit.id, 1)}
          className={iconBtnCls}
        >
          <ChevronDown size={14} strokeWidth={1.75} />
        </button>
        <button
          type="button"
          onClick={() => {
            commitName();
            onToggleEdit();
          }}
          className="cursor-pointer rounded-[5px] px-1.5 py-0.5 font-mono text-[11px] text-accent-blue hover:bg-accent-blue-soft focus:ring-1 focus:ring-accent-blue focus:outline-none"
        >
          Done
        </button>
      </div>

      <div className="flex items-center justify-between gap-2">
        <Tooltip content={formatFrequencyDetail(habit.frequency_mask)}>
          <button
            type="button"
            aria-expanded={daysOpen}
            onClick={() => setDaysOpen((o) => !o)}
            className="cursor-pointer font-mono text-[11px] text-text-muted transition-colors hover:text-text-primary focus:ring-1 focus:ring-accent-blue focus:outline-none"
          >
            Days: <span className="text-text-primary">{formatFrequencyMask(habit.frequency_mask)}</span>{" "}
            <span className="text-accent-blue">{daysOpen ? "Hide" : "Change"}</span>
          </button>
        </Tooltip>

        <button
          type="button"
          onClick={() => {
            onToggleEdit();
            void deleteHabits([habit.id]);
          }}
          className="shrink-0 cursor-pointer rounded-[6px] px-1.5 py-0.5 font-mono text-[11px] text-text-muted hover:bg-bg-elevated hover:text-text-primary focus:ring-1 focus:ring-accent-blue focus:outline-none"
        >
          Delete
        </button>
      </div>

      {daysOpen && (
        <WeekdayChips days={days} onToggle={toggleDay} label={`Schedule for ${habit.name}`} />
      )}
    </div>
  );
}

interface HabitsDrawerProps {
  open: boolean;
  onClose: () => void;
}

export function HabitsDrawer({ open, onClose }: HabitsDrawerProps) {
  const habits = useHexisStore((s) => s.habits);
  const allHabits = useHexisStore((s) => s.allHabits);
  const toggleHabit = useHexisStore((s) => s.toggleHabit);
  const createHabit = useHexisStore((s) => s.createHabit);
  const deleteHabits = useHexisStore((s) => s.deleteHabits);
  const updateHabitsFrequency = useHexisStore((s) => s.updateHabitsFrequency);

  const [mode, setMode] = useState<"checkin" | "manage">("checkin");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkDaysOpen, setBulkDaysOpen] = useState(false);
  const [bulkDays, setBulkDays] = useState<boolean[]>(() => maskToWeekdays(127));
  const [newName, setNewName] = useState("");
  const [newDays, setNewDays] = useState<boolean[]>(() => maskToWeekdays(127));
  const [customDaysOpen, setCustomDaysOpen] = useState(false);

  const panelRef = useRef<HTMLDivElement>(null);
  const addInputRef = useRef<HTMLInputElement>(null);

  const doneCount = habits.filter((h) => h.completedToday).length;
  const newMask = weekdaysToMask(newDays);
  const bulkMask = weekdaysToMask(bulkDays);
  const canAdd = newName.trim().length > 0 && newMask !== 0;

  // Prune stale IDs from selection whenever active habits change.
  useEffect(() => {
    const activeSet = new Set(allHabits.map((h) => h.id));
    setSelectedIds((prev) => {
      const next = prev.filter((id) => activeSet.has(id));
      return next.length === prev.length ? prev : next;
    });
  }, [allHabits]);

  // Reset to Check-in mode whenever the nested drawer closes.
  useEffect(() => {
    if (!open) {
      setMode("checkin");
      setEditingId(null);
      setSelectedIds([]);
      setBulkDaysOpen(false);
      setCustomDaysOpen(false);
      return;
    }
    const raf = requestAnimationFrame(() => {
      const firstRow = panelRef.current?.querySelector<HTMLElement>("[data-habit-row]");
      if (firstRow) {
        firstRow.focus({ preventScroll: true });
      } else {
        panelRef.current?.querySelector<HTMLElement>("[data-habit-empty-cta]")?.focus({ preventScroll: true });
      }
    });
    return () => cancelAnimationFrame(raf);
  }, [open]);

  // Clear multi-select when leaving Manage mode; focus add input when entering Manage mode.
  useEffect(() => {
    if (mode !== "manage") {
      setSelectedIds([]);
      setBulkDaysOpen(false);
      setEditingId(null);
      return;
    }
    if (!open) return;
    const raf = requestAnimationFrame(() => {
      addInputRef.current?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(raf);
  }, [open, mode]);

  // Capture-phase Esc so closing the nested drawer does not also collapse the outer drawer.
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: globalThis.KeyboardEvent) => {
      if (e.key !== "Escape") return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === "INPUT" && target?.closest("[data-habits-drawer]")) {
        if (target === addInputRef.current) {
          e.preventDefault();
          e.stopPropagation();
          addInputRef.current.blur();
        }
        return;
      }
      e.preventDefault();
      e.stopPropagation();
      if (mode === "manage") {
        if (editingId !== null) {
          setEditingId(null);
        } else if (selectedIds.length > 0) {
          setSelectedIds([]);
          setBulkDaysOpen(false);
        } else {
          setMode("checkin");
        }
      } else {
        onClose();
        requestAnimationFrame(() => {
          document.querySelector<HTMLElement>("[data-quick-input]")?.focus({ preventScroll: true });
        });
      }
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [open, mode, editingId, selectedIds.length, onClose]);

  const handleCheckinKeyDown = (e: KeyboardEvent<HTMLButtonElement>, index: number) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    const rows = panelRef.current?.querySelectorAll<HTMLElement>("[data-habit-row]");
    if (!rows || rows.length === 0) return;
    e.preventDefault();
    if (e.key === "ArrowUp" && index === 0) {
      panelRef.current?.querySelector<HTMLElement>("[data-habits-header] button")?.focus();
      return;
    }
    const nextIndex = e.key === "ArrowDown" ? (index + 1) % rows.length : (index - 1 + rows.length) % rows.length;
    rows[nextIndex].focus({ preventScroll: true });
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const allSelected = allHabits.length > 0 && selectedIds.length === allHabits.length;

  const submitAdd = (e: FormEvent) => {
    e.preventDefault();
    if (!canAdd) return;
    void createHabit({
      name: newName.trim(),
      icon: "•",
      frequency_mask: newMask,
    });
    setNewName("");
    setNewDays(maskToWeekdays(127));
    setCustomDaysOpen(false);
    addInputRef.current?.focus({ preventScroll: true });
  };

  const applyBulkDays = () => {
    if (selectedIds.length === 0 || bulkMask === 0) return;
    void updateHabitsFrequency(selectedIds, bulkMask);
    setBulkDaysOpen(false);
    setSelectedIds([]);
  };

  const handleBulkDelete = () => {
    if (selectedIds.length === 0) return;
    const ids = [...selectedIds];
    setSelectedIds([]);
    setBulkDaysOpen(false);
    setEditingId(null);
    void deleteHabits(ids);
  };

  const handleClose = () => {
    onClose();
    requestAnimationFrame(() => {
      document.querySelector<HTMLElement>("[data-quick-input]")?.focus({ preventScroll: true });
    });
  };

  return (
    <div
      ref={panelRef}
      data-habits-drawer
      aria-hidden={!open}
      inert={!open}
      style={{
        transform: `translateX(${open ? "0%" : "100%"})`,
        opacity: open ? 1 : 0,
        transitionProperty: "transform, opacity",
        transitionDuration: "160ms",
        transitionTimingFunction: "cubic-bezier(0.16, 1, 0.3, 1)",
      }}
      className={`absolute inset-0 z-20 flex flex-col bg-bg-base ${
        open ? "pointer-events-auto" : "pointer-events-none"
      }`}
    >
      <div
        data-habits-header
        onKeyDown={(e) => {
          if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
            const buttons = Array.from(e.currentTarget.querySelectorAll<HTMLButtonElement>("button:not(:disabled)"));
            if (buttons.length < 2) return;
            e.preventDefault();
            const idx = buttons.indexOf(document.activeElement as HTMLButtonElement);
            const nextIdx =
              e.key === "ArrowRight" ? (idx + 1) % buttons.length : (idx - 1 + buttons.length) % buttons.length;
            buttons[nextIdx].focus();
          } else if (e.key === "ArrowDown") {
            e.preventDefault();
            const target =
              mode === "checkin"
                ? panelRef.current?.querySelector<HTMLElement>("[data-habit-row], [data-habit-empty-cta]")
                : addInputRef.current;
            target?.focus({ preventScroll: true });
          }
        }}
        className="flex h-[40px] shrink-0 items-center justify-between border-b border-border-subtle px-3"
      >
        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-label="Back to daily log"
            onClick={handleClose}
            className="flex h-[24px] w-[24px] cursor-pointer items-center justify-center rounded-[6px] text-text-muted transition-colors hover:bg-bg-elevated hover:text-text-primary focus:ring-1 focus:ring-accent-blue focus:outline-none"
          >
            <ArrowLeft size={14} strokeWidth={1.75} />
          </button>
          <span className="font-mono text-[12px] tracking-wide text-text-primary uppercase">Habits</span>
          <span className="font-mono text-[11px] text-text-muted">
            {mode === "checkin" ? `${doneCount}/${habits.length}` : `${allHabits.length} total`}
          </span>
        </div>

        <button
          type="button"
          onClick={() => setMode((m) => (m === "checkin" ? "manage" : "checkin"))}
          className={`cursor-pointer rounded-[6px] px-2 py-0.5 font-mono text-[11px] transition-colors focus:ring-1 focus:ring-accent-blue focus:outline-none ${
            mode === "manage"
              ? "border border-accent-blue bg-accent-blue-soft text-accent-blue"
              : "border border-border-subtle bg-bg-elevated text-text-muted hover:text-text-primary"
          }`}
        >
          {mode === "manage" ? "Done" : "Manage"}
        </button>
      </div>

      {mode === "checkin" ? (
        <div className="flex flex-1 flex-col gap-1.5 overflow-y-auto px-3 py-2.5">
          {habits.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-2.5 text-center">
              <p className="font-mono text-[12px] text-text-muted">
                {allHabits.length === 0 ? "No habits yet." : "Nothing scheduled for this day."}
              </p>
              <button
                type="button"
                data-habit-empty-cta
                onClick={() => setMode("manage")}
                className="flex cursor-pointer items-center gap-1 rounded-[6px] border border-accent-blue bg-accent-blue-soft px-2.5 py-1 font-mono text-[11px] text-accent-blue transition-colors hover:bg-accent-blue/20 focus:ring-1 focus:ring-accent-blue focus:outline-none"
              >
                <Plus size={13} strokeWidth={1.75} />
                <span>{allHabits.length === 0 ? "Add habit" : "Manage habits"}</span>
              </button>
            </div>
          ) : (
            habits.map((h, i) => (
              <button
                key={h.id}
                type="button"
                data-habit-row
                aria-pressed={h.completedToday}
                aria-label={`${h.name}${h.streak > 0 ? `, streak ${h.streak}` : ""}${h.completedToday ? ", completed" : ""}`}
                onClick={() => void toggleHabit(h.id)}
                onKeyDown={(e) => handleCheckinKeyDown(e, i)}
                className={`flex min-h-[42px] w-full shrink-0 cursor-pointer items-center justify-between gap-2.5 rounded-[8px] border border-border-subtle px-2.5 py-2 text-left transition-colors focus:ring-1 focus:ring-accent-blue focus:ring-1 focus:ring-accent-blue focus:outline-none ${
                  h.completedToday
                    ? "bg-bg-elevated/30 text-text-muted"
                    : "bg-bg-elevated/70 text-text-primary hover:bg-bg-elevated"
                }`}
              >
                <span className="flex min-w-0 items-center gap-2">
                  <span
                    aria-hidden="true"
                    className={`inline-block w-[18px] shrink-0 text-center font-mono text-[15px] ${
                      h.completedToday ? "text-accent-blue" : "text-text-muted"
                    }`}
                  >
                    {h.completedToday ? "●" : "○"}
                  </span>
                  {h.icon && h.icon !== "•" && (
                    <span aria-hidden="true" className="shrink-0 text-[14px]">
                      {h.icon}
                    </span>
                  )}
                  <span
                    className={`truncate text-[14px] leading-snug ${
                      h.completedToday ? "line-through decoration-text-muted/60" : ""
                    }`}
                  >
                    {h.name}
                  </span>
                </span>
                {h.streak > 0 && (
                  <span className="shrink-0 font-mono text-[11px] text-text-muted">· {h.streak}</span>
                )}
              </button>
            ))
          )}
        </div>
      ) : (
        <div className="flex flex-1 flex-col overflow-hidden">
          <form onSubmit={submitAdd} className="flex shrink-0 flex-col gap-2 border-b border-border-subtle px-3 py-2.5">
            <div className="flex items-center gap-1.5">
              <input
                ref={addInputRef}
                aria-label="New habit name"
                placeholder="New habit (Daily)…"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                className={`${inputCls} min-w-0 flex-1`}
              />
              <button
                type="submit"
                disabled={!canAdd}
                className="shrink-0 cursor-pointer rounded-[6px] border border-accent-blue px-2.5 py-1 font-mono text-[11px] text-accent-blue disabled:cursor-not-allowed disabled:opacity-40 focus:ring-1 focus:ring-accent-blue focus:outline-none"
              >
                Add
              </button>
            </div>

            <div className="flex items-center justify-between gap-2">
              <Tooltip content={newMask === 0 ? "Pick at least one day" : formatFrequencyDetail(newMask)}>
                <button
                  type="button"
                  aria-expanded={customDaysOpen}
                  onClick={() => setCustomDaysOpen((o) => !o)}
                  className="cursor-pointer font-mono text-[11px] text-text-muted transition-colors hover:text-text-primary focus:ring-1 focus:ring-accent-blue focus:outline-none"
                >
                  Schedule:{" "}
                  <span className="text-text-primary">
                    {newMask === 0 ? "Pick a day" : formatFrequencyMask(newMask)}
                  </span>{" "}
                  <span className="text-accent-blue">{customDaysOpen ? "Hide" : "Custom"}</span>
                </button>
              </Tooltip>
              {newMask !== 127 && (
                <button
                  type="button"
                  onClick={() => setNewDays(maskToWeekdays(127))}
                  className="cursor-pointer font-mono text-[11px] text-text-muted hover:text-text-primary focus:ring-1 focus:ring-accent-blue focus:outline-none"
                >
                  Reset Daily
                </button>
              )}
            </div>

            {customDaysOpen && (
              <WeekdayChips
                days={newDays}
                label="New habit schedule"
                onToggle={(i) => setNewDays((ds) => ds.map((d, j) => (j === i ? !d : d)))}
              />
            )}
          </form>

          {selectedIds.length > 0 && (
            <div className="flex shrink-0 flex-col gap-2 border-b border-border-subtle bg-bg-elevated/70 px-3 py-2">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 font-mono text-[11px] text-text-primary">
                  <span>{selectedIds.length} selected</span>
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedIds(allSelected ? [] : allHabits.map((h) => h.id))
                    }
                    className="cursor-pointer text-text-muted hover:text-text-primary focus:ring-1 focus:ring-accent-blue focus:outline-none"
                  >
                    {allSelected ? "Clear" : "All"}
                  </button>
                </span>
                <span className="flex items-center gap-1.5">
                  <button
                    type="button"
                    aria-expanded={bulkDaysOpen}
                    onClick={() => setBulkDaysOpen((o) => !o)}
                    className={`cursor-pointer rounded-[5px] border px-2 py-0.5 font-mono text-[11px] transition-colors focus:ring-1 focus:ring-accent-blue focus:outline-none ${
                      bulkDaysOpen
                        ? "border-accent-blue bg-accent-blue-soft text-accent-blue"
                        : "border-border-subtle bg-bg-base text-text-primary hover:border-accent-blue/60"
                    }`}
                  >
                    Days
                  </button>
                  <button
                    type="button"
                    onClick={handleBulkDelete}
                    className="cursor-pointer rounded-[5px] border border-border-subtle bg-bg-base px-2 py-0.5 font-mono text-[11px] text-text-primary hover:border-accent-blue/60 focus:ring-1 focus:ring-accent-blue focus:outline-none"
                  >
                    Delete
                  </button>
                </span>
              </div>

              {bulkDaysOpen && (
                <div className="flex items-center justify-between gap-2">
                  <WeekdayChips
                    days={bulkDays}
                    label="Bulk habit schedule"
                    onToggle={(i) => setBulkDays((ds) => ds.map((d, j) => (j === i ? !d : d)))}
                  />
                  <button
                    type="button"
                    disabled={bulkMask === 0}
                    onClick={applyBulkDays}
                    className="shrink-0 cursor-pointer rounded-[5px] border border-accent-blue px-2 py-0.5 font-mono text-[11px] text-accent-blue disabled:cursor-not-allowed disabled:opacity-40 focus:ring-1 focus:ring-accent-blue focus:outline-none"
                  >
                    Apply
                  </button>
                </div>
              )}
            </div>
          )}

          <div className="flex-1 overflow-y-auto px-3 py-1">
            {allHabits.length === 0 ? (
              <p className="py-4 text-center font-mono text-[12px] text-text-muted">No habits yet.</p>
            ) : (
              allHabits.map((h, i) => (
                <ManageHabitRow
                  key={h.id}
                  habit={h}
                  isFirst={i === 0}
                  isLast={i === allHabits.length - 1}
                  selected={selectedIds.includes(h.id)}
                  onToggleSelect={() => toggleSelect(h.id)}
                  editing={editingId === h.id}
                  onToggleEdit={() => setEditingId((cur) => (cur === h.id ? null : h.id))}
                />
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
