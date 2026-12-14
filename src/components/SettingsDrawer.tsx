import { useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { emit } from "@tauri-apps/api/event";
import { ArrowLeft, RotateCcw } from "lucide-react";
import { Tooltip } from "./Tooltip";
import {
  DEFAULT_SETTINGS,
  DRAWER_SIZES,
  TRICOLOR_THEMES,
  formatShortcutFromEvent,
  saveSettings,
  validateShortcutPair,
  type DrawerSizeId,
  type EdgeSide,
  type HexisSettings,
  type ThemeId,
} from "../lib/settings";

interface MonitorInfo {
  index: number;
  name: string;
  isPrimary: boolean;
}

interface SettingsDrawerProps {
  open: boolean;
  settings: HexisSettings;
  onChange: (next: HexisSettings) => void;
  onClose: () => void;
}

export function SettingsDrawer({ open, settings, onChange, onClose }: SettingsDrawerProps) {
  const [monitors, setMonitors] = useState<MonitorInfo[]>([]);
  const [recording, setRecording] = useState<"global" | "habits" | "settings" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) {
      setRecording(null);
      setError(null);
      return;
    }
    const raf = requestAnimationFrame(() => {
      const first = panelRef.current?.querySelector<HTMLElement>("button:not(:disabled), select:not(:disabled)");
      first?.focus({ preventScroll: true });
    });
    invoke<MonitorInfo[]>("get_monitors")
      .then((list) => setMonitors(list))
      .catch(() => undefined);
    invoke<boolean>("get_launch_on_boot")
      .then((enabled) => {
        if (enabled !== settings.launchOnBoot) {
          const synced = { ...settings, launchOnBoot: enabled };
          onChange(synced);
          void saveSettings(synced);
        }
      })
      .catch(() => undefined);
    return () => cancelAnimationFrame(raf);
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleClose = () => {
    onClose();
    requestAnimationFrame(() => {
      document.querySelector<HTMLElement>("[data-quick-input]")?.focus({ preventScroll: true });
    });
  };

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (recording) {
        e.preventDefault();
        e.stopPropagation();
        if (e.key === "Escape") {
          setRecording(null);
          return;
        }
        const formatted = formatShortcutFromEvent(e);
        if (!formatted) return;
        const others =
          recording === "global"
            ? [settings.habitsShortcut, settings.settingsShortcut]
            : recording === "habits"
              ? [settings.globalShortcut, settings.settingsShortcut]
              : [settings.globalShortcut, settings.habitsShortcut];
        const err = validateShortcutPair(formatted, others);
        if (err) {
          setError(err);
          return;
        }
        setError(null);
        const target = recording;
        setRecording(null);
        if (target === "global") {
          void applyGlobalShortcut(formatted);
        } else if (target === "habits") {
          void commit({ ...settings, habitsShortcut: formatted });
        } else {
          void commit({ ...settings, settingsShortcut: formatted });
        }
        return;
      }
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        handleClose();
        return;
      }
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        const controls = Array.from(
          panelRef.current?.querySelectorAll<HTMLElement>("button:not(:disabled), select:not(:disabled)") ?? [],
        );
        if (controls.length === 0) return;
        e.preventDefault();
        const idx = controls.indexOf(document.activeElement as HTMLElement);
        const nextIdx =
          idx === -1
            ? 0
            : e.key === "ArrowDown"
              ? (idx + 1) % controls.length
              : (idx - 1 + controls.length) % controls.length;
        controls[nextIdx].focus();
        return;
      }
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        const active = document.activeElement as HTMLElement | null;
        if (!active) return;
        const group = active.closest<HTMLElement>("[data-setting-group]");
        if (group) {
          const buttons = Array.from(group.querySelectorAll<HTMLButtonElement>("button:not(:disabled)"));
          if (buttons.length < 2) return;
          e.preventDefault();
          const idx = buttons.indexOf(active as HTMLButtonElement);
          const nextIdx =
            e.key === "ArrowRight"
              ? (idx + 1) % buttons.length
              : (idx - 1 + buttons.length) % buttons.length;
          buttons[nextIdx].focus();
          buttons[nextIdx].click();
          return;
        }
        if (active.tagName === "SELECT" && monitors.length > 1) {
          e.preventDefault();
          const curIdx = Math.max(0, monitors.findIndex((m) => m.index === settings.monitorIndex));
          const nextIdx =
            e.key === "ArrowRight"
              ? (curIdx + 1) % monitors.length
              : (curIdx - 1 + monitors.length) % monitors.length;
          void applyPlacement(settings.edge, monitors[nextIdx].index);
        }
      }
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [open, recording, settings, onClose]);

  const commit = async (next: HexisSettings) => {
    onChange(next);
    await saveSettings(next);
    await emit("settings:updated", { theme: next.theme }).catch(() => undefined);
  };

  const applyPlacement = async (
    edge: EdgeSide,
    monitorIndex: number,
    drawerSize: DrawerSizeId = settings.drawerSize,
  ) => {
    const next: HexisSettings = { ...settings, edge, monitorIndex, offsetYPercent: 50, drawerSize };
    await commit(next);
    await invoke("update_placement", {
      config: { monitorIndex, edge, offsetYPercent: 50, drawerSize },
    }).catch(() => undefined);
  };

  const applyGlobalShortcut = async (shortcut: string) => {
    try {
      await invoke("set_global_shortcut", { shortcut });
      setError(null);
      await commit({ ...settings, globalShortcut: shortcut });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  const toggleBoot = async () => {
    const nextVal = !settings.launchOnBoot;
    try {
      await invoke("set_launch_on_boot", { enabled: nextVal });
      setError(null);
      await commit({ ...settings, launchOnBoot: nextVal });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  const setTheme = (theme: ThemeId) => {
    void commit({ ...settings, theme });
  };

  return (
    <div
      ref={panelRef}
      data-settings-drawer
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
      <div className="flex h-[40px] shrink-0 items-center justify-between border-b border-border-subtle px-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-label="Back to daily log"
            onClick={handleClose}
            className="flex h-[24px] w-[24px] cursor-pointer items-center justify-center rounded-[6px] text-text-muted transition-colors hover:bg-bg-elevated hover:text-text-primary focus:ring-1 focus:ring-accent-blue focus:outline-none"
          >
            <ArrowLeft size={14} strokeWidth={1.75} />
          </button>
          <span className="font-mono text-[12px] tracking-wide text-text-primary uppercase">Settings</span>
        </div>
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto px-3 py-3 text-[13px]">
        {error && (
          <div className="rounded-[6px] border border-accent-blue bg-accent-blue-soft px-2.5 py-1.5 font-mono text-[11px] text-text-primary">
            {error}
          </div>
        )}

        <section className="space-y-2">
          <h3 className="font-mono text-[11px] uppercase tracking-wider text-text-muted">Window & OS</h3>
          <div className="flex items-center justify-between">
            <span className="text-text-primary">Edge side</span>
            <div data-setting-group="edge" className="flex overflow-hidden rounded-[6px] border border-border-subtle">
              {(["left", "right"] as const).map((side) => (
                <button
                  key={side}
                  type="button"
                  onClick={() => void applyPlacement(side, settings.monitorIndex)}
                  className={`cursor-pointer px-2.5 py-1 font-mono text-[11px] capitalize transition-colors focus:ring-1 focus:ring-accent-blue focus:outline-none ${
                    settings.edge === side
                      ? "bg-accent-blue-soft text-accent-blue"
                      : "bg-bg-elevated text-text-muted hover:text-text-primary"
                  }`}
                >
                  {side}
                </button>
              ))}
            </div>
          </div>

          {monitors.length > 0 && (
            <div className="flex items-center justify-between gap-2">
              <span className="text-text-primary">Monitor</span>
              <select
                aria-label="Monitor"
                value={settings.monitorIndex}
                onChange={(e) => void applyPlacement(settings.edge, Number(e.target.value))}
                className="max-w-[175px] cursor-pointer rounded-[6px] border border-border-subtle bg-bg-elevated px-2 py-1 font-mono text-[11px] text-text-primary focus:border-accent-blue focus:ring-1 focus:ring-accent-blue focus:outline-none"
              >
                {monitors.map((m) => (
                  <option key={m.index} value={m.index}>
                    {m.index + 1}: {m.name || "Display"}
                    {m.isPrimary ? " (Primary)" : ""}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="flex items-center justify-between">
            <span className="text-text-primary">Drawer size</span>
            <div data-setting-group="drawer-size" className="flex overflow-hidden rounded-[6px] border border-border-subtle">
              {DRAWER_SIZES.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => void applyPlacement(settings.edge, settings.monitorIndex, d.id)}
                  className={`cursor-pointer px-2.5 py-1 font-mono text-[11px] transition-colors focus:ring-1 focus:ring-accent-blue focus:outline-none ${
                    settings.drawerSize === d.id
                      ? "bg-accent-blue-soft text-accent-blue"
                      : "bg-bg-elevated text-text-muted hover:text-text-primary"
                  }`}
                >
                  {d.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-text-primary">Launch on startup</span>
            <button
              type="button"
              role="switch"
              aria-checked={settings.launchOnBoot}
              onClick={() => void toggleBoot()}
              className={`cursor-pointer rounded-[6px] border px-2.5 py-1 font-mono text-[11px] transition-colors focus:ring-1 focus:ring-accent-blue focus:outline-none ${
                settings.launchOnBoot
                  ? "border-accent-blue bg-accent-blue-soft text-accent-blue"
                  : "border-border-subtle bg-bg-elevated text-text-muted hover:text-text-primary"
              }`}
            >
              {settings.launchOnBoot ? "On" : "Off"}
            </button>
          </div>
        </section>

        <section className="space-y-2 border-t border-border-subtle pt-3">
          <h3 className="font-mono text-[11px] uppercase tracking-wider text-text-muted">Hotkeys</h3>
          <div className="flex items-center justify-between gap-2">
            <span className="text-text-primary">Toggle drawer</span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setRecording(recording === "global" ? null : "global");
                }}
                className={`min-w-[88px] cursor-pointer rounded-[6px] border px-2 py-1 text-center font-mono text-[11px] transition-colors focus:ring-1 focus:ring-accent-blue focus:outline-none ${
                  recording === "global"
                    ? "border-accent-blue bg-accent-blue-soft text-accent-blue"
                    : "border-border-subtle bg-bg-elevated text-text-primary hover:border-accent-blue/60"
                }`}
              >
                {recording === "global" ? "Press keys..." : settings.globalShortcut}
              </button>
              {settings.globalShortcut !== DEFAULT_SETTINGS.globalShortcut && (
                <Tooltip content="Reset to Alt+Q">
                  <button
                    type="button"
                    aria-label="Reset global shortcut"
                    onClick={() => void applyGlobalShortcut(DEFAULT_SETTINGS.globalShortcut)}
                    className="flex h-6 w-6 cursor-pointer items-center justify-center rounded text-text-muted hover:bg-bg-elevated hover:text-text-primary focus:ring-1 focus:ring-accent-blue focus:outline-none"
                  >
                    <RotateCcw size={12} />
                  </button>
                </Tooltip>
              )}
            </div>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-text-primary">Toggle habits</span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setRecording(recording === "habits" ? null : "habits");
                }}
                className={`min-w-[88px] cursor-pointer rounded-[6px] border px-2 py-1 text-center font-mono text-[11px] transition-colors focus:ring-1 focus:ring-accent-blue focus:outline-none ${
                  recording === "habits"
                    ? "border-accent-blue bg-accent-blue-soft text-accent-blue"
                    : "border-border-subtle bg-bg-elevated text-text-primary hover:border-accent-blue/60"
                }`}
              >
                {recording === "habits" ? "Press keys..." : settings.habitsShortcut}
              </button>
              {settings.habitsShortcut !== DEFAULT_SETTINGS.habitsShortcut && (
                <Tooltip content="Reset to Alt+H">
                  <button
                    type="button"
                    aria-label="Reset habits shortcut"
                    onClick={() => void commit({ ...settings, habitsShortcut: DEFAULT_SETTINGS.habitsShortcut })}
                    className="flex h-6 w-6 cursor-pointer items-center justify-center rounded text-text-muted hover:bg-bg-elevated hover:text-text-primary focus:ring-1 focus:ring-accent-blue focus:outline-none"
                  >
                    <RotateCcw size={12} />
                  </button>
                </Tooltip>
              )}
            </div>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-text-primary">Toggle settings</span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setRecording(recording === "settings" ? null : "settings");
                }}
                className={`min-w-[88px] cursor-pointer rounded-[6px] border px-2 py-1 text-center font-mono text-[11px] transition-colors focus:ring-1 focus:ring-accent-blue focus:outline-none ${
                  recording === "settings"
                    ? "border-accent-blue bg-accent-blue-soft text-accent-blue"
                    : "border-border-subtle bg-bg-elevated text-text-primary hover:border-accent-blue/60"
                }`}
              >
                {recording === "settings" ? "Press keys..." : settings.settingsShortcut}
              </button>
              {settings.settingsShortcut !== DEFAULT_SETTINGS.settingsShortcut && (
                <Tooltip content="Reset to Alt+S">
                  <button
                    type="button"
                    aria-label="Reset settings shortcut"
                    onClick={() => void commit({ ...settings, settingsShortcut: DEFAULT_SETTINGS.settingsShortcut })}
                    className="flex h-6 w-6 cursor-pointer items-center justify-center rounded text-text-muted hover:bg-bg-elevated hover:text-text-primary focus:ring-1 focus:ring-accent-blue focus:outline-none"
                  >
                    <RotateCcw size={12} />
                  </button>
                </Tooltip>
              )}
            </div>
          </div>
        </section>

        <section className="space-y-2 border-t border-border-subtle pt-3">
          <h3 className="font-mono text-[11px] uppercase tracking-wider text-text-muted">Appearance</h3>
          <div className="space-y-1.5">
            <span className="block text-text-primary">Tricolor theme</span>
            <div className="space-y-1">
              {TRICOLOR_THEMES.map((t) => {
                const active = settings.theme === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTheme(t.id)}
                    className={`flex w-full cursor-pointer items-center justify-between rounded-[6px] border px-2.5 py-1.5 text-left transition-colors focus:ring-1 focus:ring-accent-blue focus:outline-none ${
                      active
                        ? "border-accent-blue bg-accent-blue-soft text-text-primary"
                        : "border-border-subtle bg-bg-elevated text-text-muted hover:border-accent-blue/60 hover:text-text-primary"
                    }`}
                  >
                    <span className="font-mono text-[11px]">{t.label}</span>
                    <span className="flex items-center gap-1">
                      {t.swatches.map((hex) => (
                        <span
                          key={hex}
                          className="h-3 w-3 rounded-full border border-border-subtle"
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
