import { ChevronLeft, ChevronRight } from "lucide-react";
import { formatHeaderDate, todayLocal } from "../lib/dates";
import { useHexisStore } from "../stores/useHexisStore";

export function DateNav() {
  const date = useHexisStore((s) => s.date);
  const shiftDate = useHexisStore((s) => s.shiftDate);
  const setView = useHexisStore((s) => s.setView);
  const isToday = date === todayLocal();

  return (
    <div className="flex items-center gap-1 font-mono text-[11px] tracking-wide uppercase">
      <button
        type="button"
        aria-label="Previous day"
        onClick={() => void shiftDate(-1)}
        className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-[6px] text-text-muted transition-colors hover:bg-bg-elevated hover:text-text-primary focus:outline-none"
      >
        <ChevronLeft size={14} strokeWidth={1.75} />
      </button>
      <button
        type="button"
        onClick={() => void setView("daily", todayLocal())}
        title={isToday ? "Today" : "Jump to Today"}
        className={`cursor-pointer rounded-[6px] px-1.5 py-0.5 transition-colors hover:bg-bg-elevated focus:outline-none ${
          isToday ? "text-text-primary" : "text-accent-blue"
        }`}
      >
        {formatHeaderDate(date)}
      </button>
      <button
        type="button"
        aria-label="Next day"
        onClick={() => void shiftDate(1)}
        className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-[6px] text-text-muted transition-colors hover:bg-bg-elevated hover:text-text-primary focus:outline-none"
      >
        <ChevronRight size={14} strokeWidth={1.75} />
      </button>
    </div>
  );
}
