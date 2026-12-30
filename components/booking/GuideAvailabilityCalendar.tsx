"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight, Calendar as CalendarIcon, Ban } from "lucide-react";

interface GuideAvailabilityCalendarProps {
  blockedDates: string[]; // YYYY-MM-DD[]
  onChange: (nextDates: string[]) => void;
}

function toDateStr(year: number, month: number, day: number): string {
  return `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export default function GuideAvailabilityCalendar({
  blockedDates,
  onChange,
}: GuideAvailabilityCalendarProps) {
  const [viewDate, setViewDate] = useState(() => new Date());

  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const monthLabel = viewDate.toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });
  const dayHeaders = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const toggleDate = (dateStr: string) => {
    if (blockedDates.includes(dateStr)) {
      onChange(blockedDates.filter((d) => d !== dateStr));
    } else {
      onChange([...blockedDates, dateStr].sort());
    }
  };

  const cells: { padding?: boolean; key: string; dayNum?: number; dateStr?: string; isPast?: boolean }[] = [];
  for (let i = 0; i < firstDay; i++) cells.push({ padding: true, key: `pad-${i}` });
  for (let dayNum = 1; dayNum <= daysInMonth; dayNum++) {
    const dt = new Date(year, month, dayNum);
    dt.setHours(0, 0, 0, 0);
    cells.push({
      key: toDateStr(year, month, dayNum),
      dayNum,
      dateStr: toDateStr(year, month, dayNum),
      isPast: dt < today,
    });
  }

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3 shadow-xs">
      {/* Header */}
      <div className="flex items-center justify-between pb-2 border-b border-slate-100">
        <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
          <CalendarIcon className="w-4 h-4 text-blue-600" />
          <span>{monthLabel}</span>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setViewDate(new Date(year, month - 1, 1))}
            className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600 cursor-pointer"
            aria-label="Previous month"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setViewDate(new Date(year, month + 1, 1))}
            className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600 cursor-pointer"
            aria-label="Next month"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Day Headers */}
      <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-bold text-slate-400">
        {dayHeaders.map((dh) => (
          <div key={dh} className="py-0.5">
            {dh}
          </div>
        ))}
      </div>

      {/* Calendar Cells */}
      <div className="grid grid-cols-7 gap-1.5">
        {cells.map((cell) => {
          if (cell.padding || !cell.dateStr) {
            return <div key={cell.key} className="h-9" />;
          }
          const isBlocked = blockedDates.includes(cell.dateStr);

          if (cell.isPast) {
            return (
              <button
                key={cell.key}
                type="button"
                disabled
                className="h-9 rounded-xl bg-slate-50 text-slate-300 text-xs font-semibold cursor-not-allowed line-through opacity-50"
              >
                {cell.dayNum}
              </button>
            );
          }

          return (
            <button
              key={cell.key}
              type="button"
              onClick={() => toggleDate(cell.dateStr!)}
              title={isBlocked ? "Blocked — click to unblock" : "Available — click to block"}
              className={`h-9 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center justify-center ${
                isBlocked
                  ? "bg-rose-500 text-white border border-rose-600 shadow-xs hover:bg-rose-600"
                  : "bg-white text-slate-800 border border-slate-200 hover:border-rose-300 hover:bg-rose-50"
              }`}
            >
              {cell.dayNum}
            </button>
          );
        })}
      </div>

      {/* Legend & Summary */}
      <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <div className="flex items-center gap-3 text-slate-500 font-medium">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded bg-white border border-slate-300 inline-block" />
            Available
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded bg-rose-500 inline-block" />
            Blocked
          </span>
        </div>

        <div className="flex items-center gap-2">
          <span className="font-bold text-slate-700 inline-flex items-center gap-1">
            <Ban className="w-3 h-3 text-rose-500" />
            {blockedDates.length} {blockedDates.length === 1 ? "date" : "dates"} blocked
          </span>
          {blockedDates.length > 0 && (
            <button
              type="button"
              onClick={() => onChange([])}
              className="text-rose-600 hover:underline font-bold cursor-pointer"
            >
              Clear
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
