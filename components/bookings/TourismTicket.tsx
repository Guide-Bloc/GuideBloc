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
      className={`relative w-full rounded-2xl overflow-hidden bg-white border border-blue-200 shadow-2xl shadow-blue-950/15 text-left ${
        compact ? "text-xs" : "text-sm"
      }`}
    >
      {/* Full Generated White & Blue Ticket Background */}
      <img
        src="/assets/tourism-ticket-bg.jpg"
        alt=""
        aria-hidden="true"
        className="absolute inset-0 w-full h-full object-cover pointer-events-none select-none"
      />

      <div className={`relative z-10 flex flex-col ${compact ? "" : "md:flex-row"}`}>
        {/* Main Ticket Body (Left 3/4 matching generated perforated line) */}
        <div
          className={`flex-1 ${
            compact ? "p-4 space-y-3" : "p-5 sm:p-6 md:w-3/4 space-y-4"
          }`}
        >
          {/* Header with Official GuideBloc /assets/logo.png */}
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2 bg-white/85 backdrop-blur-xs px-2.5 py-1 rounded-xl border border-blue-100 shadow-xs">
              <img
                src="/assets/logo.png"
                alt="GuideBloc Logo"
                className={`${compact ? "h-5 w-5" : "h-6 w-6"} object-contain`}
              />
              <span className="font-display font-black text-slate-900 tracking-tight text-sm sm:text-base">
                Guide<span className="text-blue-600">Bloc.</span>
              </span>
              <span className="ml-1 px-2 py-0.5 rounded-full bg-blue-600 text-white text-[9px] font-bold uppercase tracking-wider">
                Tour Pass
              </span>
            </div>

            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/90 text-blue-700 border border-blue-200 text-[10px] font-bold uppercase tracking-wider shadow-xs">
              <ShieldCheck className="w-3 h-3 text-blue-600" />
              {status || "CONFIRMED"}
            </span>
          </div>

          {/* Tour Title & Destination */}
          <div className="pt-1">
            <p className="text-[10px] font-bold uppercase tracking-widest text-blue-600">
              Verified Experience Pass
            </p>
            <h3
              className={`font-display font-black text-slate-900 leading-snug ${
                compact ? "text-base" : "text-xl sm:text-2xl"
              }`}
            >
              {tourTitle}
            </h3>
            {(location || meetingPoint) && (
              <p className="text-xs text-slate-600 flex items-center gap-1 mt-1 font-medium">
                <MapPin className="w-3.5 h-3.5 text-blue-600 flex-shrink-0" />
                <span className="truncate">{meetingPoint || location}</span>
              </p>
            )}
          </div>

          {/* Details Grid */}
          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <div className="bg-white/80 backdrop-blur-xs border border-blue-100/90 rounded-xl p-2.5">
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

            <div className="bg-white/80 backdrop-blur-xs border border-blue-100/90 rounded-xl p-2.5">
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
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-blue-100/80">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Escrow Protected
              </p>
              <p className="font-mono font-black text-blue-700 text-sm sm:text-base">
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
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/90 hover:bg-blue-50 text-blue-700 border border-blue-200 text-[11px] font-bold transition-colors"
              >
                Verify <ExternalLink className="w-3 h-3" />
              </Link>
            </div>
          </div>
        </div>

        {/* Perforated Stub Overlay (Transparent over generated compass rose stub!) */}
        <div
          className={`relative flex flex-col justify-between items-center text-center ${
            compact
              ? "p-3 border-t border-dashed border-blue-300/70 flex-row"
              : "p-5 md:w-1/4"
          }`}
        >
          <div className={compact ? "text-left" : "space-y-1 pt-2"}>
            <div className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-widest text-blue-700">
              <Ticket className="w-3.5 h-3.5" />
              Boarding Stub
            </div>
            <p className="font-mono font-black text-sm tracking-widest text-slate-900">
              #{shortCode}
            </p>
          </div>

          <div
            className={`${
              compact ? "px-2.5 py-1" : "my-3 px-3 py-2.5 w-full"
            } rounded-xl bg-white/80 border border-blue-200/80 backdrop-blur-xs shadow-xs`}
          >
            <p className="text-[9px] uppercase tracking-widest text-blue-600 font-bold">
              Booking Ref
            </p>
            <p className="font-mono text-[10px] text-slate-800 break-all mt-0.5 font-semibold">
              {bookingId.slice(0, 14)}...
            </p>
          </div>

          {!compact && (
            <p className="text-[10px] text-slate-600 font-semibold leading-tight bg-white/75 px-2 py-1 rounded-lg">
              Present at Meeting Point
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
