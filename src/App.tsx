import { useEffect, useState } from "react";
import { listen } from "@tauri-apps/api/event";
import { ChevronRight } from "lucide-react";
import { DateNav } from "./components/DateNav";
import { DrawerShell } from "./components/DrawerShell";
import { EntryTree } from "./components/EntryTree";
import { HabitsDrawer } from "./components/HabitsDrawer";
import { QuickInputBar } from "./components/QuickInputBar";
import { UndoToast } from "./components/UndoToast";
import { countTreeTasks } from "./lib/entryReorder";
import { useHexisStore } from "./stores/useHexisStore";

export function App() {
  const collection = useHexisStore((s) => s.collection);
  const tree = useHexisStore((s) => s.tree);
  const habits = useHexisStore((s) => s.habits);
  const [habitsOpen, setHabitsOpen] = useState(false);

  useEffect(() => {
    void useHexisStore.getState().init().catch((e) => console.error("Hexis init failed", e));
  }, []);

  // Reset nested Habits drawer on fresh drawer open so Alt+Q always lands on Quick-Input.
  useEffect(() => {
    let cancelled = false;
    let unlisten: (() => void) | undefined;
    listen("drawer:open", () => setHabitsOpen(false))
      .then((fn) => {
        if (cancelled) fn();
        else unlisten = fn;
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
      unlisten?.();
    };
  }, []);

  // Alt+H toggles the nested Habits check-in drawer in Daily view.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.altKey && !e.ctrlKey && !e.metaKey && e.key.toLowerCase() === "h") {
        if (useHexisStore.getState().collection !== "daily") return;
        e.preventDefault();
        setHabitsOpen((open) => !open);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const stats = countTreeTasks(tree);
  const habitsDone = habits.filter((h) => h.completedToday).length;
  const allHabitsDone = habits.length > 0 && habitsDone === habits.length;
  const isDaily = collection === "daily";

  return (
    <DrawerShell
      headerCenter={<DateNav />}
      footer={
        <>
          <span className="flex items-center gap-2">
            <span>
              {stats.done}/{stats.total} tasks
            </span>
            {isDaily && (
              <button
                type="button"
                aria-expanded={habitsOpen}
                title="Daily habits (Alt+H)"
                onClick={() => setHabitsOpen((o) => !o)}
                className={`flex h-[24px] cursor-pointer items-center gap-1 rounded-[6px] border px-2 font-mono text-[11px] transition-colors focus:outline-none ${
                  habitsOpen
                    ? "border-accent-blue bg-accent-blue-soft text-accent-blue"
                    : allHabitsDone
                      ? "border-accent-blue/70 bg-accent-blue-soft text-text-primary hover:border-accent-blue"
                      : "border-border-subtle bg-bg-elevated text-text-primary hover:border-accent-blue/60 hover:text-accent-blue"
                }`}
              >
                <span>
                  {habitsDone}/{habits.length} habits
                </span>
                <ChevronRight
                  size={12}
                  strokeWidth={2}
                  className={`transition-transform duration-150 ${habitsOpen ? "rotate-180 text-accent-blue" : "text-text-muted"}`}
                />
              </button>
            )}
          </span>
          <span>Alt+Q</span>
        </>
      }
    >
      <EntryTree />
      <UndoToast />
      <QuickInputBar />
      {isDaily && <HabitsDrawer open={habitsOpen} onClose={() => setHabitsOpen(false)} />}
    </DrawerShell>
  );
}
