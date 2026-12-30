"use client";

import { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, Calendar, Clock, Users, ArrowRight } from "lucide-react";

interface GuideScheduleCalendarProps {
  bookings: any[];
}

function toDateKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate()
  ).padStart(2, "0")}`;
}

export default function GuideScheduleCalendar({ bookings }: GuideScheduleCalendarProps) {
  const router = useRouter();
  const [viewDate, setViewDate] = useState(() => new Date());
  const [selectedDayKey, setSelectedDayKey] = useState(() => toDateKey(new Date()));

  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const monthLabel = viewDate.toLocaleDateString("en-US", { month: "long", year: "numeric" });
  const dayHeaders = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  // Map every active booking across its full date range [bookingDate .. endDate]
  const bookingsByDay = useMemo(() => {
    const map: Record<string, any[]> = {};
    for (const b of bookings) {
      if (b.status === "CANCELLED" || b.status === "EXPIRED") continue;
      const start = new Date(b.bookingDate);
      if (isNaN(start.getTime())) continue;
      start.setHours(0, 0, 0, 0);

      const durationDays = Math.max(1, Number(b.gig?.durationDays) || 1);
      const end = b.endDate ? new Date(b.endDate) : new Date(start);
      if (!b.endDate && durationDays > 1) {
        end.setDate(end.getDate() + (durationDays - 1));
      }
      end.setHours(0, 0, 0, 0);

      const cursor = new Date(start);
      while (cursor <= end) {
        const key = toDateKey(cursor);
        if (!map[key]) map[key] = [];
        map[key].push(b);
        cursor.setDate(cursor.getDate() + 1);
      }
    }
    return map;
  }, [bookings]);

  const cells: { padding?: boolean; key: string; dayNum?: number }[] = [];
  for (let i = 0; i < firstDay; i++) cells.push({ padding: true, key: `pad-${i}` });
  for (let d = 1; d <= daysInMonth; d++) {
    const key = `${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    cells.push({ key, dayNum: d });
  }

  const todayKey = toDateKey(new Date());
  const selectedDayBookings = bookingsByDay[selectedDayKey] || [];

  const formatSelectedHeader = () => {
    const [y, m, d] = selectedDayKey.split("-").map(Number);
    return new Date(y, m - 1, d).toLocaleDateString("en-US", {
      weekday: "long",
      month: "long",
      day: "numeric",
      year: "numeric",
    });
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
      {/* Monthly Grid */}
      <div className="lg:col-span-2 card p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-extrabold text-dark-900 text-base flex items-center gap-2">
            <Calendar className="w-4 h-4 text-blue-600" />
            {monthLabel}
          </h3>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setViewDate(new Date(year, month - 1, 1))}
              className="p-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 cursor-pointer"
              aria-label="Previous month"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                const now = new Date();
                setViewDate(now);
                setSelectedDayKey(toDateKey(now));
              }}
              className="px-3 py-1.5 rounded-xl border border-blue-200 bg-blue-50 text-blue-700 text-xs font-bold hover:bg-blue-100 cursor-pointer"
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => setViewDate(new Date(year, month + 1, 1))}
              className="p-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 cursor-pointer"
              aria-label="Next month"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-bold text-slate-400">
          {dayHeaders.map((dh) => (
            <div key={dh} className="py-1">
              {dh}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1.5">
          {cells.map((cell) => {
            if (cell.padding) return <div key={cell.key} className="h-16 sm:h-20" />;
            const dayItems = bookingsByDay[cell.key] || [];
            const isSelected = cell.key === selectedDayKey;
            const isToday = cell.key === todayKey;

            return (
              <button
                key={cell.key}
                type="button"
                onClick={() => setSelectedDayKey(cell.key)}
                className={`h-16 sm:h-20 p-1.5 rounded-xl border text-left flex flex-col justify-between transition-all cursor-pointer ${
                  isSelected
                    ? "bg-blue-50 border-blue-500 ring-2 ring-blue-500/15"
                    : dayItems.length > 0
                    ? "bg-sky-50/50 border-sky-200 hover:border-blue-300"
                    : "bg-white border-slate-100 hover:border-slate-300"
                }`}
              >
                <span
                  className={`text-xs font-bold w-6 h-6 rounded-full flex items-center justify-center ${
                    isToday
                      ? "bg-blue-600 text-white"
                      : isSelected
                      ? "text-blue-700"
                      : "text-slate-700"
                  }`}
                >
                  {cell.dayNum}
                </span>

                {dayItems.length > 0 && (
                  <div className="space-y-0.5 overflow-hidden">
                    <div className="truncate px-1.5 py-0.5 rounded-md bg-blue-600 text-white text-[10px] font-bold">
                      {dayItems.length === 1
                        ? dayItems[0].gig?.title || "Tour"
                        : `${dayItems.length} Tours`}
                    </div>
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected Day Agenda */}
      <div className="card p-5 space-y-4">
        <div className="border-b border-slate-100 pb-3">
          <p className="text-[11px] font-bold uppercase tracking-wider text-blue-600">
            Daily Schedule
          </p>
          <h4 className="font-bold text-slate-900 text-sm mt-0.5">{formatSelectedHeader()}</h4>
        </div>

        {selectedDayBookings.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-400">
            No tours scheduled for this date.
          </div>
        ) : (
          <div className="space-y-3">
            {selectedDayBookings.map((b) => {
              const durationDays = Math.max(1, Number(b.gig?.durationDays) || 1);
              return (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => router.push(`/dashboard/guide/bookings/${b.id}`)}
                  className="w-full p-3.5 rounded-2xl border border-slate-200 bg-white hover:border-blue-300 hover:bg-sky-50/40 text-left space-y-2 transition-all cursor-pointer"
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-xs font-extrabold text-slate-900 line-clamp-1">
                      {b.gig?.title}
                    </p>
                    <span className="shrink-0 text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
                      {b.status === "IN_PROGRESS" ? "Active" : b.status}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500 font-medium">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3 h-3 text-blue-500" />
                      {b.bookingTime || "09:00 AM"}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Users className="w-3 h-3 text-emerald-500" />
                      {b.groupSize} {b.groupSize === 1 ? "Guest" : "Guests"}
                    </span>
                    {durationDays > 1 && (
                      <span className="text-[10px] font-bold text-indigo-700 bg-indigo-50 px-1.5 py-0.5 rounded-md">
                        {durationDays}D Multi-Day
                      </span>
                    )}
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-600 pt-1 border-t border-slate-100">
                    <span>Traveler: {b.tourist?.name || "Guest"}</span>
                    <span className="text-blue-600 font-bold inline-flex items-center gap-0.5">
                      Details <ArrowRight className="w-3 h-3" />
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
