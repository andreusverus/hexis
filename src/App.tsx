import { useEffect, useState } from "react";
import { listen } from "@tauri-apps/api/event";
import { ChevronRight, Settings } from "lucide-react";
import { DateNav } from "./components/DateNav";
import { Tooltip } from "./components/Tooltip";
import { DrawerShell } from "./components/DrawerShell";
import { EntryTree } from "./components/EntryTree";
import { HabitsDrawer } from "./components/HabitsDrawer";
import { QuickInputBar } from "./components/QuickInputBar";
import { SettingsDrawer } from "./components/SettingsDrawer";
import { UndoToast } from "./components/UndoToast";
import { countTreeTasks } from "./lib/entryReorder";
import {
  DEFAULT_SETTINGS,
  loadSettings,
  matchesShortcutEvent,
  saveSettings,
  type HexisSettings,
} from "./lib/settings";
import { useHexisStore } from "./stores/useHexisStore";

export function App() {
  const collection = useHexisStore((s) => s.collection);
  const tree = useHexisStore((s) => s.tree);
  const habits = useHexisStore((s) => s.habits);
  const [habitsOpen, setHabitsOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settings, setSettings] = useState<HexisSettings>(DEFAULT_SETTINGS);

  useEffect(() => {
    void useHexisStore.getState().init().catch((e) => console.error("Hexis init failed", e));
    void loadSettings().then(setSettings);
  }, []);

  // Reset nested drawers on fresh drawer open so Alt+Q always lands on Quick-Input.
  useEffect(() => {
    let cancelled = false;
    const unlisteners: Array<() => void> = [];
    const track = (promise: Promise<() => void>) => {
      promise
        .then((fn) => (cancelled ? fn() : unlisteners.push(fn)))
        .catch(() => undefined);
    };
    track(
      listen("drawer:open", () => {
        setHabitsOpen(false);
        setSettingsOpen(false);
      }),
    );
    track(
      listen<{ edge?: "left" | "right"; monitorIndex?: number; offsetYPercent?: number }>(
        "placement:updated",
        (event) => {
          setSettings((prev) => {
            const next: HexisSettings = {
              ...prev,
              edge: event.payload.edge === "left" || event.payload.edge === "right" ? event.payload.edge : prev.edge,
              monitorIndex: typeof event.payload.monitorIndex === "number" ? event.payload.monitorIndex : prev.monitorIndex,
              offsetYPercent:
                typeof event.payload.offsetYPercent === "number" ? event.payload.offsetYPercent : prev.offsetYPercent,
            };
            void saveSettings(next);
            return next;
          });
        },
      ),
    );
    return () => {
      cancelled = true;
      unlisteners.forEach((fn) => fn());
    };
  }, []);

  // Custom habits & settings shortcuts toggle their nested slide-over drawers.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (matchesShortcutEvent(settings.settingsShortcut, e)) {
        e.preventDefault();
        setHabitsOpen(false);
        setSettingsOpen((open) => !open);
        return;
      }
      if (matchesShortcutEvent(settings.habitsShortcut, e)) {
        if (useHexisStore.getState().collection !== "daily") return;
        e.preventDefault();
        setSettingsOpen(false);
        setHabitsOpen((open) => !open);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [settings.habitsShortcut, settings.settingsShortcut]);

  const stats = countTreeTasks(tree);
  const habitsDone = habits.filter((h) => h.completedToday).length;
  const allHabitsDone = habits.length > 0 && habitsDone === habits.length;
  const isDaily = collection === "daily";

  return (
    <DrawerShell
      headerCenter={<DateNav />}
      headerActions={
        <Tooltip content={`Settings (${settings.settingsShortcut})`} side="bottom">
          <button
            type="button"
            aria-label="Settings"
            aria-expanded={settingsOpen}
            onClick={() => {
              setHabitsOpen(false);
              setSettingsOpen((o) => !o);
            }}
            className={`flex h-7 w-7 cursor-pointer items-center justify-center rounded-[6px] transition-colors hover:bg-bg-elevated focus:ring-1 focus:ring-accent-blue focus:outline-none ${
              settingsOpen ? "text-accent-blue" : "text-text-muted"
            }`}
          >
            <Settings size={14} strokeWidth={1.75} />
          </button>
        </Tooltip>
      }
      footer={
        <>
          <span className="flex items-center gap-2">
            <span>
              {stats.done}/{stats.total} tasks
            </span>
            {isDaily && (
              <Tooltip content={`Daily habits (${settings.habitsShortcut})`} side="top">
                <button
                  type="button"
                  data-footer-habits
                  aria-expanded={habitsOpen}
                  onClick={() => {
                    setSettingsOpen(false);
                    setHabitsOpen((o) => !o);
                  }}
                  className={`flex h-[24px] cursor-pointer items-center gap-1 rounded-[6px] border px-2 font-mono text-[11px] transition-colors focus:ring-1 focus:ring-accent-blue focus:outline-none ${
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
              </Tooltip>
            )}
          </span>
          <span>{settings.globalShortcut}</span>
        </>
      }
    >
      <EntryTree />
      <UndoToast />
      <QuickInputBar />
      {isDaily && <HabitsDrawer open={habitsOpen} onClose={() => setHabitsOpen(false)} />}
      <SettingsDrawer
        open={settingsOpen}
        settings={settings}
        onChange={setSettings}
        onClose={() => setSettingsOpen(false)}
      />
    </DrawerShell>
  );
}
