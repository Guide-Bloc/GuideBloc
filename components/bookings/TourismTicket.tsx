"use client";

import Link from "next/link";
import { Calendar, MapPin, Users, ShieldCheck, ExternalLink, Ticket } from "lucide-react";
import { buildGoogleCalendarUrl } from "@/lib/calendar";

export interface TourismTicketProps {
  bookingId: string;
  tourTitle: string;
  location?: string | null;
  meetingPoint?: string | null;
  bookingDate: string | Date;
  bookingTime?: string | null;
  durationHours?: number | null;
  groupSize?: number | null;
  totalPriceUSD: number;
  tokenSymbol?: string | null;
  status?: string | null;
  touristName?: string | null;
  guideName?: string | null;
  txHash?: string | null;
  compact?: boolean;
}

export default function TourismTicket({
  bookingId,
  tourTitle,
  location,
  meetingPoint,
  bookingDate,
  bookingTime,
  durationHours,
  groupSize,
  totalPriceUSD,
  tokenSymbol = "USDC",
  status = "CONFIRMED",
  touristName,
  guideName,
  txHash,
  compact = false,
}: TourismTicketProps) {
  const formattedDate = (() => {
    const d = new Date(bookingDate);
    if (Number.isNaN(d.getTime())) return String(bookingDate);
    return d.toLocaleDateString("en-US", {
      weekday: "short",
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  })();

  const gcalUrl = buildGoogleCalendarUrl({
    bookingId,
    tourTitle,
    bookingDate,
    bookingTime,
    durationHours,
    location,
    meetingPoint,
    guideName,
  });

  const shortCode = bookingId.slice(-8).toUpperCase();

  return (
    <div
      className={`relative w-full rounded-2xl overflow-hidden bg-white border-2 border-blue-600/25 shadow-xl shadow-blue-900/10 text-left ${
        compact ? "text-xs" : "text-sm"
      }`}
    >
      {/* Subtle White & Blue Generated Ticket Background */}
      <div
        className="absolute inset-0 bg-cover bg-center opacity-20 pointer-events-none"
        style={{ backgroundImage: "url('/assets/tourism-ticket-bg.jpg')" }}
      />
      <div className="absolute inset-0 bg-gradient-to-br from-white/90 via-white/85 to-blue-50/90 pointer-events-none" />

      {/* Top Royal Blue Accent Strip */}
      <div className="relative h-2 bg-gradient-to-r from-blue-700 via-blue-600 to-sky-500" />

      <div className={`relative flex flex-col ${compact ? "" : "md:flex-row"}`}>
        {/* Main Ticket Body */}
        <div className={`flex-1 ${compact ? "p-4 space-y-3" : "p-5 sm:p-6 space-y-4"}`}>
          {/* Header with Official GuideBloc Logo from /public */}
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2.5">
              <img
                src="/assets/assemble.png"
                alt="GuideBloc Logo"
                className={`${compact ? "h-6" : "h-7"} w-auto object-contain`}
              />
              <span className="px-2 py-0.5 rounded-full bg-blue-600 text-white text-[10px] font-bold uppercase tracking-wider">
                Tour Pass
              </span>
            </div>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 text-[10px] font-bold uppercase tracking-wider">
              <ShieldCheck className="w-3 h-3 text-blue-600" />
              {status || "CONFIRMED"}
            </span>
          </div>

          {/* Tour Title & Destination */}
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest text-blue-600">
              Verified Experience Pass
            </p>
            <h3
              className={`font-display font-black text-slate-900 leading-snug ${
                compact ? "text-base" : "text-lg sm:text-xl"
              }`}
            >
              {tourTitle}
            </h3>
            {(location || meetingPoint) && (
              <p className="text-xs text-slate-600 flex items-center gap-1 mt-1">
                <MapPin className="w-3.5 h-3.5 text-blue-600 flex-shrink-0" />
                <span className="truncate">{meetingPoint || location}</span>
              </p>
            )}
          </div>

          {/* Details Grid */}
          <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-blue-100">
            <div className="bg-white/80 border border-blue-100 rounded-xl p-2.5">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Date &amp; Time
              </p>
              <p className="font-bold text-slate-900 text-xs mt-0.5">
                {formattedDate}
              </p>
              <p className="text-[11px] text-blue-700 font-semibold">
                {bookingTime || "09:00 AM"}
              </p>
            </div>

            <div className="bg-white/80 border border-blue-100 rounded-xl p-2.5">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Traveler &amp; Guests
              </p>
              <p className="font-bold text-slate-900 text-xs mt-0.5 truncate">
                {touristName || "GuideBloc Traveler"}
              </p>
              <p className="text-[11px] text-slate-600 flex items-center gap-1">
                <Users className="w-3 h-3 text-blue-600" />
                {groupSize || 1} {(groupSize || 1) === 1 ? "Guest" : "Guests"}
              </p>
            </div>
          </div>

          {/* Escrow & Actions Row */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-blue-100">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Escrow Protected
              </p>
              <p className="font-mono font-black text-blue-700 text-sm">
                ${Number(totalPriceUSD || 0).toFixed(2)} {tokenSymbol || "USDC"}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <a
                href={gcalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold transition-colors shadow-sm"
              >
                <Calendar className="w-3.5 h-3.5" />
                Add to Google Calendar
              </a>
              <Link
                href={`/verify?q=${encodeURIComponent(txHash || bookingId)}`}
                target="_blank"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white hover:bg-blue-50 text-blue-700 border border-blue-200 text-[11px] font-bold transition-colors"
              >
                Verify <ExternalLink className="w-3 h-3" />
              </Link>
            </div>
          </div>
        </div>

        {/* Perforated Stub (Right side on desktop, bottom on compact/mobile) */}
        <div
          className={`relative bg-gradient-to-br from-blue-600 to-blue-800 text-white flex flex-col justify-between items-center text-center ${
            compact
              ? "p-3 border-t-2 border-dashed border-white/50 flex-row"
              : "p-5 md:w-48 border-t-2 md:border-t-0 md:border-l-2 border-dashed border-white/50"
          }`}
        >
          <div className={compact ? "text-left" : "space-y-1"}>
            <div className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-widest text-blue-100">
              <Ticket className="w-3.5 h-3.5" />
              Boarding Stub
            </div>
            <p className="font-mono font-black text-sm tracking-widest">
              #{shortCode}
            </p>
          </div>

          {/* Crisp Visual Ticket Pass Stamp */}
          <div
            className={`${
              compact ? "px-2.5 py-1" : "my-3 px-3 py-2.5 w-full"
            } rounded-xl bg-white/15 border border-white/25 backdrop-blur-sm`}
          >
            <p className="text-[9px] uppercase tracking-widest text-blue-100 font-bold">
              Booking Ref
            </p>
            <p className="font-mono text-[10px] text-white break-all mt-0.5">
              {bookingId.slice(0, 14)}...
            </p>
          </div>

          {!compact && (
            <p className="text-[10px] text-blue-100 font-medium leading-tight">
              Present this pass at your Meeting Point
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
