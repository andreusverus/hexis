import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent,
  type ReactNode,
  type TransitionEvent,
} from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { Pin, X } from "lucide-react";
import { Tooltip } from "./Tooltip";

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
  headerActions?: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
}

function invokeQuietly(command: string, args?: Record<string, unknown>) {
  void invoke(command, args).catch(() => undefined);
}

export function DrawerShell({ headerCenter, headerActions, children, footer }: DrawerShellProps) {
  const [edge, setEdge] = useState<EdgeSide>("right");
  const [pinned, setPinned] = useState(false);
  const [cardVisible, setCardVisible] = useState(false);
  const [closing, setClosing] = useState(false);
  const [dragging, setDragging] = useState(false);
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const rafRef = useRef<number[]>([]);
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    offsetX: number;
    offsetY: number;
    moved: boolean;
    inFlight: boolean;
  } | null>(null);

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

  const handleHeaderPointerDown = (e: PointerEvent<HTMLElement>) => {
    if (e.button !== 0) return;
    if ((e.target as HTMLElement).closest("button, input, a")) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.screenX,
      startY: e.screenY,
      offsetX: e.screenX - window.screenX,
      offsetY: e.screenY - window.screenY,
      moved: false,
      inFlight: false,
    };
  };

  const handleHeaderPointerMove = (e: PointerEvent<HTMLElement>) => {
    const d = dragRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    if (!d.moved) {
      if (Math.hypot(e.screenX - d.startX, e.screenY - d.startY) < 4) return;
      d.moved = true;
      setDragging(true);
    }
    if (d.inFlight) return;
    d.inFlight = true;
    void invoke("drag_drawer", {
      x: e.screenX - d.offsetX,
      y: e.screenY - d.offsetY,
    })
      .catch(() => undefined)
      .finally(() => {
        if (dragRef.current) dragRef.current.inFlight = false;
      });
  };

  const endHeaderDrag = (e: PointerEvent<HTMLElement>) => {
    const d = dragRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    dragRef.current = null;
    setDragging(false);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    if (d.moved) {
      invokeQuietly("snap_drawer");
    }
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
        className="flex h-full w-full flex-col overflow-hidden rounded-[12px] border border-border-subtle bg-bg-base text-text-primary shadow-[0_12px_32px_rgba(0,0,0,0.45)]"
      >
        <header
          onPointerDown={handleHeaderPointerDown}
          onPointerMove={handleHeaderPointerMove}
          onPointerUp={endHeaderDrag}
          onPointerCancel={endHeaderDrag}
          onKeyDown={(e) => {
            if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
              const buttons = Array.from(
                e.currentTarget.querySelectorAll<HTMLButtonElement>("button:not(:disabled)"),
              );
              if (buttons.length === 0) return;
              e.preventDefault();
              const idx = buttons.indexOf(document.activeElement as HTMLButtonElement);
              const nextIdx =
                idx === -1
                  ? 0
                  : e.key === "ArrowRight"
                    ? (idx + 1) % buttons.length
                    : (idx - 1 + buttons.length) % buttons.length;
              buttons[nextIdx].focus();
            } else if (e.key === "ArrowDown") {
              e.preventDefault();
              const firstRow = document.querySelector<HTMLElement>("[data-entry-row]");
              (firstRow ?? document.querySelector<HTMLElement>("[data-quick-input]"))?.focus();
            }
          }}
          className={`flex h-[44px] shrink-0 select-none items-center justify-between border-b border-border-subtle px-3 ${
            dragging ? "cursor-grabbing" : "cursor-grab"
          }`}
        >
          <span className="font-mono text-[13px] font-medium tracking-wide uppercase text-accent-blue">
            HEXIS
          </span>
          {headerCenter}
          <span className="flex items-center gap-1">
            {headerActions}
            <Tooltip content={pinned ? "Unpin drawer" : "Pin drawer"} side="bottom">
              <button
                type="button"
                aria-label={pinned ? "Unpin drawer" : "Pin drawer"}
                aria-pressed={pinned}
                onClick={handlePinClick}
                className={`flex h-7 w-7 cursor-pointer items-center justify-center rounded-[6px] transition-colors hover:bg-bg-elevated focus:ring-1 focus:ring-accent-blue focus:outline-none ${
                  pinned ? "text-accent-blue" : "text-text-muted"
                }`}
              >
                <Pin size={14} strokeWidth={1.75} />
              </button>
            </Tooltip>
            <Tooltip content="Close (Esc)" side="bottom">
              <button
                type="button"
                aria-label="Close drawer"
                onClick={() => invokeQuietly("close_drawer")}
                className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-[6px] text-text-muted transition-colors hover:bg-bg-elevated hover:text-text-primary focus:ring-1 focus:ring-accent-blue focus:outline-none"
              >
                <X size={14} strokeWidth={1.75} />
              </button>
            </Tooltip>
          </span>
        </header>
        <section className="relative flex flex-1 flex-col overflow-hidden">
          {children ?? (
            <div className="flex flex-1 items-center justify-center px-3 text-text-muted">
              <span className="font-mono text-[13px]">Ready</span>
            </div>
          )}
        </section>
        <footer
          onKeyDown={(e) => {
            if (e.key === "ArrowUp") {
              e.preventDefault();
              document.querySelector<HTMLElement>("[data-quick-input]")?.focus();
            } else if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
              const buttons = Array.from(
                e.currentTarget.querySelectorAll<HTMLButtonElement>("button:not(:disabled)"),
              );
              if (buttons.length < 2) return;
              e.preventDefault();
              const idx = buttons.indexOf(document.activeElement as HTMLButtonElement);
              const nextIdx =
                e.key === "ArrowRight"
                  ? (idx + 1) % buttons.length
                  : (idx - 1 + buttons.length) % buttons.length;
              buttons[nextIdx].focus();
            }
          }}
          className="flex h-[34px] shrink-0 items-center justify-between border-t border-border-subtle bg-bg-base px-3 font-mono text-[12px] text-text-muted"
        >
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
