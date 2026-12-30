"use client";

import { useState } from "react";
import { CalendarClock, Check, X, Loader2 } from "lucide-react";
import toast from "react-hot-toast";

export interface RescheduleBookingInfo {
  id: string;
  status: string;
  bookingDate: string | Date;
  bookingTime?: string | null;
  startedAt?: string | Date | null;
  rescheduleStatus?: string | null;
  rescheduleRequestedBy?: string | null;
  rescheduleProposedDate?: string | Date | null;
  rescheduleProposedTime?: string | null;
  rescheduleReason?: string | null;
  rescheduleCount?: number | null;
  gig?: {
    title?: string;
    availableTimes?: string[];
  } | null;
}

function parseTimeSlotMinutes(timeStr: string): number | null {
  const match = timeStr.trim().match(/^(\d{1,2}):(\d{2})(?:\s*(AM|PM))?$/i);
  if (!match) return null;
  let hours = parseInt(match[1], 10);
  const minutes = parseInt(match[2], 10);
  const meridiem = match[3]?.toUpperCase();
  if (meridiem === "PM" && hours < 12) hours += 12;
  if (meridiem === "AM" && hours === 12) hours = 0;
  return hours * 60 + minutes;
}

export default function RescheduleControls({
  booking,
  role,
  onUpdated,
  variant = "pill",
}: {
  booking: RescheduleBookingInfo;
  role: "TOURIST" | "GUIDE";
  onUpdated: () => void;
  variant?: "pill" | "card";
}) {
  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const now = new Date();
  const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(
    now.getDate()
  ).padStart(2, "0")}`;

  const rawSlots =
    booking.gig?.availableTimes && booking.gig.availableTimes.length > 0
      ? booking.gig.availableTimes
      : ["08:00 AM", "09:00 AM", "10:00 AM", "01:00 PM", "04:00 PM"];

  const [newDate, setNewDate] = useState(todayStr);
  const [newTime, setNewTime] = useState(rawSlots[0]);
  const [reason, setReason] = useState("");

  const canReschedule =
    ["CONFIRMED", "FUNDED", "PAID"].includes(booking.status) && !booking.startedAt;

  if (!canReschedule) return null;

  const getFilteredSlots = (dateStr: string) => {
    if (dateStr !== todayStr) return rawSlots;
    const nowMin = now.getHours() * 60 + now.getMinutes();
    return rawSlots.filter((s) => {
      const m = parseTimeSlotMinutes(s);
      return m === null || m > nowMin;
    });
  };

  const validSlots = getFilteredSlots(newDate);
  const count = booking.rescheduleCount || 0;
  const status = booking.rescheduleStatus || "NONE";
  const otherLabel = role === "TOURIST" ? "Guide" : "Traveler";

  const callRescheduleApi = async (payload: Record<string, any>) => {
    setSubmitting(true);
    const toastId = toast.loading("Updating schedule...");
    try {
      const res = await fetch(`/api/bookings/${booking.id}/reschedule`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || "Failed to process reschedule");
      }
      toast.success(data.message || "Schedule updated!", { id: toastId });
      setModalOpen(false);
      setReason("");
      onUpdated();
    } catch (err: any) {
      toast.error(err?.message || "Reschedule failed", { id: toastId });
    } finally {
      setSubmitting(false);
    }
  };

  const proposedDateFormatted = booking.rescheduleProposedDate
    ? new Date(booking.rescheduleProposedDate).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : "";

  return (
    <>
      {status === "PENDING" ? (
        booking.rescheduleRequestedBy === role ? (
          <div className="mt-2 p-2.5 rounded-xl bg-sky-50 border border-sky-200 text-xs flex flex-wrap items-center justify-between gap-2">
            <div className="text-sky-900 font-medium">
              <span className="font-bold">Reschedule Pending:</span> {proposedDateFormatted} ·{" "}
              {booking.rescheduleProposedTime || "09:00 AM"} (waiting for {otherLabel})
            </div>
            <button
              type="button"
              disabled={submitting}
              onClick={() => callRescheduleApi({ action: "cancel_request" })}
              className="px-2.5 py-1 rounded-lg bg-white border border-sky-200 text-sky-700 font-bold hover:bg-sky-100 cursor-pointer disabled:opacity-50"
            >
              Withdraw
            </button>
          </div>
        ) : (
          <div className="mt-2 p-3 rounded-xl bg-blue-50 border border-blue-200 text-xs space-y-2">
            <div className="text-blue-950 font-medium">
              <span className="font-bold">{otherLabel} requested reschedule:</span>{" "}
              {proposedDateFormatted} · {booking.rescheduleProposedTime || "09:00 AM"}
              {booking.rescheduleReason && (
                <p className="text-[11px] text-blue-700 mt-0.5">Reason: {booking.rescheduleReason}</p>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={submitting}
                onClick={() => callRescheduleApi({ action: "approve" })}
                className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
              >
                {submitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                Approve
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => callRescheduleApi({ action: "decline" })}
                className="px-3 py-1.5 rounded-lg bg-white border border-rose-200 text-rose-700 hover:bg-rose-50 font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
              >
                <X className="w-3.5 h-3.5" />
                Decline
              </button>
            </div>
          </div>
        )
      ) : (
        count < 2 && (
          variant === "card" ? (
            <button
              type="button"
              onClick={() => {
                const initialSlots = getFilteredSlots(todayStr);
                if (initialSlots.length > 0) {
                  setNewDate(todayStr);
                  setNewTime(initialSlots[0]);
                } else {
                  const tmr = new Date(now);
                  tmr.setDate(tmr.getDate() + 1);
                  const tmrStr = `${tmr.getFullYear()}-${String(tmr.getMonth() + 1).padStart(
                    2,
                    "0"
                  )}-${String(tmr.getDate()).padStart(2, "0")}`;
                  setNewDate(tmrStr);
                  setNewTime(rawSlots[0]);
                }
                setModalOpen(true);
              }}
              className="w-full p-3.5 rounded-2xl border border-slate-200 bg-white hover:border-blue-300 hover:bg-sky-50/50 text-left flex items-center gap-3 cursor-pointer transition-all group"
            >
              <div className="w-10 h-10 rounded-xl bg-sky-50 border border-sky-100 text-sky-600 flex items-center justify-center shrink-0 group-hover:bg-sky-600 group-hover:text-white transition-colors">
                <CalendarClock className="w-4 h-4" />
              </div>
              <div>
                <p className="text-sm font-bold text-slate-900">Reschedule Tour</p>
                <p className="text-[11px] text-slate-500">
                  {2 - count} reschedule{2 - count === 1 ? "" : "s"} remaining
                </p>
              </div>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                const initialSlots = getFilteredSlots(todayStr);
                if (initialSlots.length > 0) {
                  setNewDate(todayStr);
                  setNewTime(initialSlots[0]);
                } else {
                  const tmr = new Date(now);
                  tmr.setDate(tmr.getDate() + 1);
                  const tmrStr = `${tmr.getFullYear()}-${String(tmr.getMonth() + 1).padStart(
                    2,
                    "0"
                  )}-${String(tmr.getDate()).padStart(2, "0")}`;
                  setNewDate(tmrStr);
                  setNewTime(rawSlots[0]);
                }
                setModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-blue-200 bg-blue-50/80 hover:bg-blue-100 text-blue-700 text-xs font-bold cursor-pointer transition-colors"
            >
              <CalendarClock className="w-3.5 h-3.5" />
              Reschedule ({2 - count} left)
            </button>
          )
        )
      )}

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4"
          onClick={() => !submitting && setModalOpen(false)}
        >
          <div
            className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-5 shadow-xl space-y-4 text-left"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                <CalendarClock className="w-4 h-4 text-blue-600" />
                Request Tour Reschedule
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-500">
              Propose a new date and departure time. The {otherLabel.toLowerCase()} must approve before your schedule updates.
            </p>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">New Tour Date</label>
                <input
                  type="date"
                  min={todayStr}
                  value={newDate}
                  onChange={(e) => {
                    const picked = e.target.value;
                    setNewDate(picked);
                    const nextSlots = getFilteredSlots(picked);
                    if (nextSlots.length > 0 && !nextSlots.includes(newTime)) {
                      setNewTime(nextSlots[0]);
                    }
                  }}
                  className="input text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">New Departure Time</label>
                {validSlots.length === 0 ? (
                  <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-xl p-2.5 font-semibold">
                    No departure times remaining for today. Please pick another date.
                  </p>
                ) : (
                  <select
                    value={newTime}
                    onChange={(e) => setNewTime(e.target.value)}
                    className="input text-sm font-semibold"
                  >
                    {validSlots.map((slot) => (
                      <option key={slot} value={slot}>
                        {slot}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Reason (Optional)
                </label>
                <textarea
                  rows={2}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="e.g. Flight delayed, weather adjustment..."
                  className="input text-xs resize-none"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submitting || validSlots.length === 0 || !newDate}
                onClick={() =>
                  callRescheduleApi({
                    action: "request",
                    newDate,
                    newTime,
                    reason,
                  })
                }
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50 inline-flex items-center gap-1.5"
              >
                {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Send Reschedule Request
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
