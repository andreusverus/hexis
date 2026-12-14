import { ChevronLeft, ChevronRight } from "lucide-react";
import { formatHeaderDate, todayLocal } from "../lib/dates";
import { useHexisStore } from "../stores/useHexisStore";
import { Tooltip } from "./Tooltip";

export function DateNav() {
  const date = useHexisStore((s) => s.date);
  const shiftDate = useHexisStore((s) => s.shiftDate);
  const setView = useHexisStore((s) => s.setView);
  const isToday = date === todayLocal();

  return (
    <div className="flex items-center gap-1 font-mono text-[13px] tracking-wide uppercase">
      <Tooltip content="Previous day" side="bottom">
        <button
          type="button"
          aria-label="Previous day"
          onClick={() => void shiftDate(-1)}
          className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-[6px] text-text-muted transition-colors hover:bg-bg-elevated hover:text-text-primary focus:ring-1 focus:ring-accent-blue focus:outline-none"
        >
          <ChevronLeft size={14} strokeWidth={1.75} />
        </button>
      </Tooltip>
      <Tooltip content={isToday ? "Today" : "Jump to Today"} side="bottom">
        <button
          type="button"
          data-header-today
          onClick={() => void setView("daily", todayLocal())}
          className={`cursor-pointer rounded-[6px] px-1.5 py-0.5 transition-colors hover:bg-bg-elevated focus:ring-1 focus:ring-accent-blue focus:outline-none ${
            isToday ? "text-text-primary" : "text-accent-blue"
          }`}
        >
          {formatHeaderDate(date)}
        </button>
      </Tooltip>
      <Tooltip content="Next day" side="bottom">
        <button
          type="button"
          aria-label="Next day"
          onClick={() => void shiftDate(1)}
          className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-[6px] text-text-muted transition-colors hover:bg-bg-elevated hover:text-text-primary focus:ring-1 focus:ring-accent-blue focus:outline-none"
        >
          <ChevronRight size={14} strokeWidth={1.75} />
        </button>
      </Tooltip>
    </div>
  );
}
