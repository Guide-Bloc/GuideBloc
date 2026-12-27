"use client";

import Image from "next/image";
import Link from "next/link";
import { MapPin, Check, ChevronLeft, ShieldCheck, Compass } from "lucide-react";

interface AuthVisualSideProps {
  variant?: "story" | "verification";
  backHref?: string;
  backLabel?: string;
}

const SEA_SPOTS = ["Ha Long Bay", "Hoi An", "Bali", "Bangkok"];

export default function AuthVisualSide({
  variant = "story",
  backHref = "/explore",
  backLabel = "Back to explore",
}: AuthVisualSideProps) {
  return (
    <div className="relative w-full h-[260px] sm:h-[300px] lg:h-auto lg:min-h-[520px] flex flex-col justify-between p-5 sm:p-8 lg:p-6 lg:pr-10 overflow-hidden bg-slate-900 lg:bg-transparent text-white select-none">
      {/* Mobile-only Vietnam Photo Header (z-0 so it sits above bg-slate-900 and below z-10 text) */}
      <div className="lg:hidden absolute inset-0 z-0 pointer-events-none">
        <img
          src="/assets/vietnam-auth.jpg"
          alt="Ha Long Bay, Vietnam - GuideBloc"
          className="w-full h-full object-cover object-center"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-900/45 to-slate-950/50" />
      </div>

      {/* Top Navigation & Brand */}
      <div className="relative z-10 flex items-center justify-between gap-3">
        <Link
          href="/"
          className="inline-block transition-transform duration-200 hover:scale-[1.02]"
        >
          <Image
            src="/assets/assemble.webp"
            alt="GuideBloc Logo"
            width={140}
            height={38}
            priority
            className="h-7 sm:h-9 w-auto object-contain brightness-0 invert drop-shadow-md"
          />
        </Link>

        <Link
          href={backHref}
          className="inline-flex items-center gap-1 text-xs font-semibold text-white/90 hover:text-white transition-colors py-1.5 px-3 rounded-full bg-white/15 hover:bg-white/25 backdrop-blur-md border border-white/25 cursor-pointer"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
          <span>{backLabel}</span>
        </Link>
      </div>

      {/* Center / Bottom Editorial Content */}
      <div className="relative z-10 my-auto py-2 lg:py-8">
        {variant === "story" ? (
          <div className="space-y-3 sm:space-y-4">
            {/* Location Pill */}
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 backdrop-blur-md border border-white/25 text-white text-[11px] sm:text-xs font-semibold shadow-sm">
              <MapPin className="w-3.5 h-3.5 text-emerald-300" />
              <span>Ha Long Bay, Vietnam</span>
            </div>

            {/* Editorial Headline */}
            <h2 className="text-2xl sm:text-4xl lg:text-[44px] font-extrabold text-white tracking-tight leading-[1.1] drop-shadow-md font-display max-w-lg">
              Uncover Vietnam &amp; Southeast Asia with locals.
            </h2>

            {/* Subtitle */}
            <p className="hidden sm:block text-white/90 text-sm sm:text-base leading-relaxed max-w-md drop-shadow-xs">
              Explore hidden emerald bays, lantern towns, and authentic street food tours backed by smart-contract escrow.
            </p>

            {/* Destination Pills (Desktop) */}
            <div className="hidden lg:flex flex-wrap items-center gap-2 pt-1">
              {SEA_SPOTS.map((spot) => (
                <span
                  key={spot}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-950/35 backdrop-blur-md border border-white/20 text-xs font-medium text-white/95"
                >
                  <Compass className="w-3 h-3 text-sky-300" />
                  {spot}
                </span>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <h2 className="text-xl sm:text-4xl font-extrabold text-white tracking-tight leading-[1.15] drop-shadow-md font-display">
              Build trust before the journey begins.
            </h2>

            <p className="hidden sm:block text-white/90 text-sm sm:text-base leading-relaxed max-w-md">
              Every guide is reviewed to help travelers book local experiences across Vietnam &amp; Southeast Asia with confidence.
            </p>

            <div className="hidden lg:block space-y-3 max-w-md pt-2">
              <div className="bg-slate-950/55 backdrop-blur-md border border-white/20 rounded-2xl p-4 flex items-center justify-between">
                <div className="flex items-center gap-3.5">
                  <span className="w-7 h-7 rounded-lg bg-white/15 border border-white/20 flex items-center justify-center text-xs font-bold text-white">
                    01
                  </span>
                  <div>
                    <h4 className="text-xs sm:text-sm font-semibold text-white leading-tight">
                      Account connected
                    </h4>
                    <p className="text-[11px] text-white/75 mt-0.5">
                      Your basic profile is ready
                    </p>
                  </div>
                </div>
                <div className="w-5 h-5 rounded-full bg-emerald-500/25 border border-emerald-400/50 flex items-center justify-center text-emerald-300 shrink-0">
                  <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                </div>
              </div>

              <div className="bg-blue-950/65 backdrop-blur-md border border-sky-400/50 rounded-2xl p-4 flex items-center justify-between shadow-lg">
                <div className="flex items-center gap-3.5">
                  <span className="w-7 h-7 rounded-lg bg-blue-600 text-white flex items-center justify-center text-xs font-bold">
                    02
                  </span>
                  <div>
                    <h4 className="text-xs sm:text-sm font-semibold text-white leading-tight">
                      Verify your credentials
                    </h4>
                    <p className="text-[11px] text-sky-200 mt-0.5">
                      Upload one valid guide certificate
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Floating Glass Trust Card (Desktop) */}
      {variant === "story" && (
        <div className="relative z-10 hidden lg:flex items-center gap-3.5 p-3.5 rounded-2xl bg-slate-950/40 backdrop-blur-xl border border-white/20 max-w-md shadow-lg">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center text-emerald-300 shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs font-bold text-white leading-tight">
              Passkey Smart Wallet &amp; Escrow
            </div>
            <div className="text-[11px] text-white/80 leading-tight mt-0.5">
              Zero seed phrases · Protected local tours
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
