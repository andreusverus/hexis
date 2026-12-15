import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { applyAppearance, loadSettings, type ThemeId } from "../lib/settings";

type EdgeSide = "left" | "right";

interface StatsPayload {
  done: number;
  total: number;
}

interface PlacementPayload {
  edge: EdgeSide;
}

export function PillApp() {
  const [stats, setStats] = useState<StatsPayload>({ done: 0, total: 0 });
  const [edge, setEdge] = useState<EdgeSide>("right");
  const isRight = edge === "right";

  useEffect(() => {
    let cancelled = false;
    void loadSettings().then((s) => {
      if (!cancelled) setEdge(s.edge);
    });
    const unlisteners: Array<() => void> = [];
    const track = (promise: Promise<() => void>) => {
      promise
        .then((unlisten) => (cancelled ? unlisten() : unlisteners.push(unlisten)))
        .catch(() => undefined);
    };

    track(
      listen<{ theme: ThemeId }>("settings:updated", (event) => {
        applyAppearance(event.payload);
      }),
    );

    track(
      listen<StatsPayload>("stats:updated", (event) => {
        setStats({
          done: Number.isFinite(event.payload.done) ? event.payload.done : 0,
          total: Number.isFinite(event.payload.total) ? event.payload.total : 0,
        });
      }),
    );

    track(
      listen<PlacementPayload>("placement:updated", (event) => {
        if (event.payload.edge === "left" || event.payload.edge === "right") {
          setEdge(event.payload.edge);
        }
      }),
    );

    return () => {
      cancelled = true;
      unlisteners.forEach((unlisten) => unlisten());
    };
  }, []);

  return (
    <button
      type="button"
      aria-label="Open Hexis"
      onClick={() => {
        void invoke("open_drawer").catch(() => undefined);
      }}
      className={`relative flex h-[84px] w-[36px] cursor-pointer flex-col items-center justify-center gap-2 border border-border-subtle bg-bg-base px-1 text-text-primary opacity-[0.72] transition-opacity duration-150 hover:opacity-100 focus:outline-none ${
        isRight ? "rounded-l-[10px] border-r-0" : "rounded-r-[10px] border-l-0"
      }`}
    >
      <span className="grid grid-cols-2 gap-[2px]" aria-hidden="true">
        <span className="h-[2px] w-[2px] rounded-full bg-text-muted" />
        <span className="h-[2px] w-[2px] rounded-full bg-text-muted" />
        <span className="h-[2px] w-[2px] rounded-full bg-text-muted" />
        <span className="h-[2px] w-[2px] rounded-full bg-text-muted" />
        <span className="h-[2px] w-[2px] rounded-full bg-text-muted" />
        <span className="h-[2px] w-[2px] rounded-full bg-text-muted" />
      </span>
      <span className="font-mono text-[11px] leading-none whitespace-nowrap text-text-primary">
        {stats.done}/{stats.total}
      </span>
    </button>
  );
}
