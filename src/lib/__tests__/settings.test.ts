import { describe, expect, it } from "vitest";
import {
  DEFAULT_SETTINGS,
  FONT_SIZES,
  TRICOLOR_THEMES,
  formatShortcutFromEvent,
  matchesShortcutEvent,
  normalizeSettings,
  validateShortcutPair,
} from "../settings";

describe("settings helpers", () => {
  it("exposes 4 curated tricolor themes and S/M/L font sizes", () => {
    expect(TRICOLOR_THEMES).toHaveLength(4);
    expect(TRICOLOR_THEMES.map((t) => t.id)).toEqual([
      "sand-blue",
      "cream-amber",
      "fog-mint",
      "ink-crimson",
    ]);
    expect(FONT_SIZES.map((f) => f.id)).toEqual(["s", "m", "l"]);
  });

  it("normalizes partial or invalid settings back to defaults", () => {
    expect(normalizeSettings(null)).toEqual(DEFAULT_SETTINGS);
    expect(
      normalizeSettings({
        edge: "left",
        monitorIndex: 2,
        offsetYPercent: 50,
        launchOnBoot: true,
        globalShortcut: "Ctrl+Shift+H",
        habitsShortcut: "Alt+J",
        settingsShortcut: "Alt+K",
        fontSize: "l",
        theme: "cream-amber",
      }),
    ).toEqual({
      edge: "left",
      monitorIndex: 2,
      offsetYPercent: 50,
      launchOnBoot: true,
      globalShortcut: "Ctrl+Shift+H",
      habitsShortcut: "Alt+J",
      settingsShortcut: "Alt+K",
      fontSize: "l",
      theme: "cream-amber",
    });

    expect(
      normalizeSettings({
        edge: "top" as never,
        theme: "unknown" as never,
        fontSize: "xl" as never,
        globalShortcut: "   ",
      }),
    ).toEqual(DEFAULT_SETTINGS);
  });

  it("formats keyboard events into Tauri accelerator strings and rejects bare keys", () => {
    expect(
      formatShortcutFromEvent({
        key: "q",
        altKey: true,
        ctrlKey: false,
        shiftKey: false,
        metaKey: false,
      }),
    ).toBe("Alt+Q");
    expect(
      formatShortcutFromEvent({
        key: "h",
        altKey: false,
        ctrlKey: true,
        shiftKey: true,
        metaKey: false,
      }),
    ).toBe("Ctrl+Shift+H");
    expect(
      formatShortcutFromEvent({
        key: " ",
        altKey: true,
        ctrlKey: false,
        shiftKey: false,
        metaKey: false,
      }),
    ).toBe("Alt+Space");
    expect(
      formatShortcutFromEvent({
        key: "Alt",
        altKey: true,
        ctrlKey: false,
        shiftKey: false,
        metaKey: false,
      }),
    ).toBeNull();
    expect(
      formatShortcutFromEvent({
        key: "a",
        altKey: false,
        ctrlKey: false,
        shiftKey: false,
        metaKey: false,
      }),
    ).toBeNull();
  });

  it("matches keyboard events against custom shortcut strings", () => {
    expect(
      matchesShortcutEvent("Alt+H", {
        key: "h",
        altKey: true,
        ctrlKey: false,
        shiftKey: false,
        metaKey: false,
      }),
    ).toBe(true);
    expect(
      matchesShortcutEvent("Ctrl+Shift+K", {
        key: "K",
        altKey: false,
        ctrlKey: true,
        shiftKey: true,
        metaKey: false,
      }),
    ).toBe(true);
    expect(
      matchesShortcutEvent("Alt+H", {
        key: "h",
        altKey: true,
        ctrlKey: true,
        shiftKey: false,
        metaKey: false,
      }),
    ).toBe(false);
  });

  it("validates shortcut pairs and rejects conflicts", () => {
    expect(validateShortcutPair("Ctrl+Shift+H", ["Alt+H", "Alt+S"])).toBeNull();
    expect(validateShortcutPair("alt+h", ["Alt+H", "Alt+S"])).toMatch(/already used/i);
    expect(validateShortcutPair("alt+s", ["Alt+H", "Alt+S"])).toMatch(/already used/i);
    expect(validateShortcutPair("", "Alt+H")).toMatch(/modifier/i);
  });
});
