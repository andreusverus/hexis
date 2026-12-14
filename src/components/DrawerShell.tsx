import { useCallback, useEffect, useRef, useState, type ReactNode, type TransitionEvent } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { Pin, X } from "lucide-react";

type EdgeSide = "left" | "right";

interface DrawerOpenPayload {
  edge: EdgeSide;
  isPinned: boolean;
}

interface PlacementPayload {
  edge: EdgeSide;
}

interface DrawerShellProps {
  headerCenter?: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
}

function invokeQuietly(command: string, args?: Record<string, unknown>) {
  void invoke(command, args).catch(() => undefined);
}

export function DrawerShell({ headerCenter, children, footer }: DrawerShellProps) {
  const [edge, setEdge] = useState<EdgeSide>("right");
  const [pinned, setPinned] = useState(false);
  const [cardVisible, setCardVisible] = useState(false);
  const [closing, setClosing] = useState(false);
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const rafRef = useRef<number[]>([]);

  const clearHideTimer = useCallback(() => {
    if (hideTimerRef.current !== null) {
      clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
  }, []);

  const requestHide = useCallback(() => {
    clearHideTimer();
    invokeQuietly("hide_drawer");
  }, [clearHideTimer]);

  useEffect(() => {
    let cancelled = false;
    const unlisteners: Array<() => void> = [];

    const track = (promise: Promise<() => void>) => {
      promise
        .then((unlisten) => {
          if (cancelled) {
            unlisten();
          } else {
            unlisteners.push(unlisten);
          }
        })
        .catch(() => undefined);
    };

    track(
      listen<DrawerOpenPayload>("drawer:open", (event) => {
        clearHideTimer();
        rafRef.current.forEach((id) => cancelAnimationFrame(id));
        rafRef.current = [];
        if (event.payload.edge === "left" || event.payload.edge === "right") {
          setEdge(event.payload.edge);
        }
        setPinned(event.payload.isPinned === true);
        setClosing(false);
        setCardVisible(false);
        const outer = requestAnimationFrame(() => {
          const inner = requestAnimationFrame(() => setCardVisible(true));
          rafRef.current.push(inner);
        });
        rafRef.current.push(outer);
      }),
    );

    track(
      listen("drawer:close", () => {
        setClosing(true);
        setCardVisible(false);
        clearHideTimer();
        hideTimerRef.current = setTimeout(requestHide, 180);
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
      clearHideTimer();
      rafRef.current.forEach((id) => cancelAnimationFrame(id));
    };
  }, [clearHideTimer, requestHide]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented && (cardVisible || closing)) {
        invokeQuietly("close_drawer");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [cardVisible, closing]);

  const handleTransitionEnd = (event: TransitionEvent<HTMLElement>) => {
    if (event.target !== event.currentTarget) return;
    if (closing && event.propertyName === "transform") {
      requestHide();
    }
  };

  const handlePinClick = () => {
    const next = !pinned;
    setPinned(next);
    invokeQuietly("set_pinned", { pinned: next });
  };

  const isRight = edge === "right";

  return (
    <div
      className={`flex h-full w-full p-3 ${isRight ? "justify-end" : "justify-start"} ${
        cardVisible || closing ? "pointer-events-auto" : "pointer-events-none"
      }`}
    >
      <main
        onTransitionEnd={handleTransitionEnd}
        style={{
          transform: `translateX(${cardVisible ? "0" : isRight ? "100%" : "-100%"})`,
          opacity: cardVisible ? 1 : 0,
          transitionProperty: "transform, opacity",
          transitionDuration: closing ? "150ms" : "180ms",
          transitionTimingFunction: "cubic-bezier(0.16, 1, 0.3, 1)",
        }}
        className="flex h-full w-[340px] flex-col overflow-hidden rounded-[12px] border border-border-subtle bg-bg-base text-text-primary shadow-[0_12px_32px_rgba(0,0,0,0.45)]"
      >
        <header className="flex h-[44px] shrink-0 items-center justify-between border-b border-border-subtle px-3">
          <span className="font-mono text-[13px] font-medium tracking-wide uppercase text-accent-blue">
            HEXIS
          </span>
          {headerCenter}
          <span className="flex items-center gap-1">
            <button
              type="button"
              aria-label={pinned ? "Unpin drawer" : "Pin drawer"}
              aria-pressed={pinned}
              onClick={handlePinClick}
              className={`flex h-7 w-7 cursor-pointer items-center justify-center rounded-[6px] transition-colors hover:bg-bg-elevated focus:outline-none ${
                pinned ? "text-accent-blue" : "text-text-muted"
              }`}
            >
              <Pin size={14} strokeWidth={1.75} />
            </button>
            <button
              type="button"
              aria-label="Close drawer"
              onClick={() => invokeQuietly("close_drawer")}
              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-[6px] text-text-muted transition-colors hover:bg-bg-elevated hover:text-text-primary focus:outline-none"
            >
              <X size={14} strokeWidth={1.75} />
            </button>
          </span>
        </header>
        <section className="relative flex flex-1 flex-col overflow-hidden">
          {children ?? (
            <div className="flex flex-1 items-center justify-center px-3 text-text-muted">
              <span className="font-mono text-[13px]">Ready</span>
            </div>
          )}
        </section>
        <footer className="flex h-[28px] shrink-0 items-center justify-between border-t border-border-subtle bg-bg-base px-3 font-mono text-[12px] text-text-muted">
          {footer ?? (
            <>
              <span>0/0 tasks · 0/0 habits</span>
              <span>v0.1.0</span>
            </>
          )}
        </footer>
      </main>
    </div>
  );
}
