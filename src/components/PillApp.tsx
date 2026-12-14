import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { pillProgressPercent } from "../lib/pillStats";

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
  const percent = pillProgressPercent(stats.done, stats.total);
  const isRight = edge === "right";

  useEffect(() => {
    let cancelled = false;
    const unlisteners: Array<() => void> = [];

    listen<StatsPayload>("stats:updated", (event) => {
      setStats({
        done: Number.isFinite(event.payload.done) ? event.payload.done : 0,
        total: Number.isFinite(event.payload.total) ? event.payload.total : 0,
      });
    }).then((unlisten) => {
      if (cancelled) {
        unlisten();
      } else {
        unlisteners.push(unlisten);
      }
    }).catch(() => undefined);

    listen<PlacementPayload>("placement:updated", (event) => {
      if (event.payload.edge === "left" || event.payload.edge === "right") {
        setEdge(event.payload.edge);
      }
    }).then((unlisten) => {
      if (cancelled) {
        unlisten();
      } else {
        unlisteners.push(unlisten);
      }
    }).catch(() => undefined);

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
      className={`relative flex h-[84px] w-[28px] cursor-pointer flex-col items-center justify-center gap-2 border border-border-subtle bg-bg-base text-text-primary opacity-[0.72] transition-opacity duration-150 hover:opacity-100 focus:outline-none ${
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
      <span className="font-mono text-[10px] leading-none text-text-primary">
        {stats.done}/{stats.total}
      </span>
      <span
        className={`absolute inset-y-2 w-[2px] overflow-hidden rounded bg-border-subtle ${
          isRight ? "left-0" : "right-0"
        }`}
        aria-hidden="true"
      >
        <span
          className="absolute bottom-0 left-0 w-full bg-accent-blue"
          style={{ height: `${percent}%` }}
        />
      </span>
    </button>
  );
}
