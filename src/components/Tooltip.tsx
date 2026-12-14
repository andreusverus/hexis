import { cloneElement, isValidElement, useEffect, useRef, useState, type ReactElement, type ReactNode } from "react";
import { createPortal } from "react-dom";

interface TooltipProps {
  content: ReactNode;
  side?: "top" | "bottom";
  delayMs?: number;
  children: ReactElement<Record<string, unknown>>;
}

interface Coords {
  top: number;
  left: number;
  placement: "top" | "bottom";
}

export function Tooltip({ content, side = "top", delayMs = 280, children }: TooltipProps) {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<Coords | null>(null);
  const triggerRef = useRef<HTMLElement | null>(null);
  const tipRef = useRef<HTMLDivElement | null>(null);
  const timerRef = useRef<number | null>(null);

  const clearTimer = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  const show = () => {
    clearTimer();
    timerRef.current = window.setTimeout(() => setOpen(true), delayMs);
  };

  const hide = () => {
    clearTimer();
    setOpen(false);
  };

  useEffect(() => clearTimer, []);

  useEffect(() => {
    if (!open || !triggerRef.current) return;
    const updatePosition = () => {
      const anchor = triggerRef.current;
      const tip = tipRef.current;
      if (!anchor || !tip) return;
      const rect = anchor.getBoundingClientRect();
      const tipRect = tip.getBoundingClientRect();
      const gap = 6;
      const prefersTop = side === "top";
      const fitsTop = rect.top - tipRect.height - gap >= 6;
      const fitsBottom = rect.bottom + tipRect.height + gap <= window.innerHeight - 6;
      const placement: "top" | "bottom" = prefersTop
        ? fitsTop || !fitsBottom
          ? "top"
          : "bottom"
        : fitsBottom || !fitsTop
          ? "bottom"
          : "top";

      const rawLeft = rect.left + rect.width / 2 - tipRect.width / 2;
      const left = Math.max(8, Math.min(rawLeft, window.innerWidth - tipRect.width - 8));
      const top =
        placement === "top" ? rect.top - tipRect.height - gap : rect.bottom + gap;
      setCoords({ top, left, placement });
    };

    const raf = requestAnimationFrame(updatePosition);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") hide();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, side, content]);

  if (!isValidElement(children) || !content) return children;

  const childProps = children.props as Record<string, unknown>;
  const existingRef = (children as unknown as { ref?: React.Ref<HTMLElement> }).ref;

  const mergedRef = (el: HTMLElement | null) => {
    triggerRef.current = el;
    if (typeof existingRef === "function") existingRef(el);
    else if (existingRef && typeof existingRef === "object" && "current" in existingRef) {
      (existingRef as { current: HTMLElement | null }).current = el;
    }
  };

  const trigger = cloneElement(children, {
    ref: mergedRef,
    onMouseEnter: (e: unknown) => {
      (childProps.onMouseEnter as ((ev: unknown) => void) | undefined)?.(e);
      show();
    },
    onMouseLeave: (e: unknown) => {
      (childProps.onMouseLeave as ((ev: unknown) => void) | undefined)?.(e);
      hide();
    },
    onFocus: (e: unknown) => {
      (childProps.onFocus as ((ev: unknown) => void) | undefined)?.(e);
      show();
    },
    onBlur: (e: unknown) => {
      (childProps.onBlur as ((ev: unknown) => void) | undefined)?.(e);
      hide();
    },
    onPointerDown: (e: unknown) => {
      (childProps.onPointerDown as ((ev: unknown) => void) | undefined)?.(e);
      hide();
    },
  });

  return (
    <>
      {trigger}
      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={tipRef}
            role="tooltip"
            style={{
              top: coords ? `${coords.top}px` : "-9999px",
              left: coords ? `${coords.left}px` : "-9999px",
              opacity: coords ? 1 : 0,
            }}
            className="pointer-events-none fixed z-50 rounded-[6px] border border-border-subtle bg-bg-elevated px-2 py-1 font-mono text-[11px] leading-tight whitespace-nowrap text-text-primary shadow-[0_6px_16px_rgba(0,0,0,0.35)] transition-opacity duration-100"
          >
            {content}
          </div>,
          document.body,
        )}
    </>
  );
}
