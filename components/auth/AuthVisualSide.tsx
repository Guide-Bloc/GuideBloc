"use client";

import Image from "next/image";
import Link from "next/link";
import { MapPin, Check, ChevronLeft, ShieldCheck } from "lucide-react";

interface AuthVisualSideProps {
  variant?: "story" | "verification";
  backHref?: string;
  backLabel?: string;
}

const SEA_HUBS = ["Indonesia", "Thailand", "Vietnam", "Singapore"];

export default function AuthVisualSide({
  variant = "story",
  backHref = "/explore",
  backLabel = "Back to explore",
}: AuthVisualSideProps) {
  return (
    <div className="relative w-full h-[250px] min-h-[250px] sm:h-[300px] sm:min-h-[300px] lg:h-full lg:min-h-[660px] flex flex-col justify-between p-5 sm:p-9 lg:p-11 overflow-hidden bg-slate-900 text-white select-none">
      {/* Southeast Asia Scenic Backdrop */}
      <Image
        src="/assets/BG.webp"
        alt="Southeast Asia - GuideBloc Experience"
        fill
        priority
        className="object-cover object-center -scale-x-100 scale-105"
      />

      {/* Tropical Ocean-Blue & Twilight Scrim for Crisp Readability */}
      <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-blue-950/50 to-sky-950/35" />
      <div className="absolute inset-0 bg-gradient-to-b from-slate-950/60 via-transparent to-transparent" />

      {/* Top / Main Visual Content */}
      <div className="relative z-10">
        {/* Back Link */}
        <Link
          href={backHref}
          className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-white/85 hover:text-white transition-colors duration-150 py-1 px-2.5 -ml-2.5 rounded-lg hover:bg-white/15 group cursor-pointer w-fit mb-2.5 sm:mb-3"
        >
          <ChevronLeft className="w-4 h-4 text-white/80 group-hover:text-white transition-transform duration-150 group-hover:-translate-x-0.5" />
          <span>{backLabel}</span>
        </Link>

        {/* White GuideBloc Logo */}
        <div className="mb-3 sm:mb-5">
          <Link href="/" className="inline-block transition-transform duration-200 hover:scale-[1.02]">
            <Image
              src="/assets/assemble.webp"
              alt="GuideBloc Logo"
              width={140}
              height={38}
              priority
              className="h-7 sm:h-9 w-auto object-contain brightness-0 invert drop-shadow-sm"
            />
          </Link>
        </div>

        {variant === "story" ? (
          <div>
            {/* SEA Location Pill */}
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 backdrop-blur-md border border-white/25 text-white text-[11px] sm:text-xs font-semibold mb-3 sm:mb-5 shadow-sm">
              <MapPin className="w-3.5 h-3.5 text-sky-300" />
              <span>Southeast Asia</span>
            </div>

            {/* Main Headline */}
            <h2 className="text-2xl sm:text-4xl lg:text-[42px] font-extrabold text-white tracking-tight leading-[1.12] mb-2 sm:mb-3.5 drop-shadow-sm font-display">
              Explore Southeast Asia with locals.
            </h2>

            {/* Subtitle */}
            <p className="hidden sm:block text-sky-100/90 text-sm sm:text-base leading-relaxed max-w-sm">
              Discover curated city walks, island adventures, and cultural gems protected by smart-contract escrow.
            </p>

            {/* SEA Destination Chips (Desktop) */}
            <div className="hidden lg:flex flex-wrap items-center gap-2 mt-5">
              {SEA_HUBS.map((hub) => (
                <span
                  key={hub}
                  className="px-3 py-1 rounded-full bg-white/10 backdrop-blur-md border border-white/20 text-[11px] font-semibold text-white/95"
                >
                  {hub}
                </span>
              ))}
            </div>
          </div>
        ) : (
          <div>
            <h2 className="text-xl sm:text-4xl font-extrabold text-white tracking-tight leading-[1.15] mb-2 sm:mb-4 drop-shadow-sm font-display">
              Build trust before the journey begins.
            </h2>

            <p className="hidden sm:block text-sky-100/90 text-sm sm:text-base leading-relaxed max-w-sm mb-8">
              Every guide is reviewed to help travelers book local experiences across Southeast Asia with confidence.
            </p>

            {/* Step Indicators */}
            <div className="hidden lg:block space-y-3 max-w-md">
              <div className="bg-slate-900/70 backdrop-blur-md border border-white/15 rounded-2xl p-4 flex items-center justify-between transition-all">
                <div className="flex items-center gap-3.5">
                  <span className="w-7 h-7 rounded-lg bg-slate-800 border border-white/15 flex items-center justify-center text-xs font-bold text-slate-300">
                    01
                  </span>
                  <div>
                    <h4 className="text-xs sm:text-sm font-semibold text-white leading-tight">
                      Account connected
                    </h4>
                    <p className="text-[11px] text-slate-300 mt-0.5">
                      Your basic profile is ready
                    </p>
                  </div>
                </div>
                <div className="w-5 h-5 rounded-full bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400 shrink-0">
                  <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                </div>
              </div>

              <div className="bg-blue-950/75 backdrop-blur-md border border-sky-400/50 rounded-2xl p-4 flex items-center justify-between shadow-lg shadow-blue-500/10 ring-1 ring-sky-400/30">
                <div className="flex items-center gap-3.5">
                  <span className="w-7 h-7 rounded-lg bg-blue-600 text-white flex items-center justify-center text-xs font-bold shadow-xs">
                    02
                  </span>
                  <div>
                    <h4 className="text-xs sm:text-sm font-semibold text-white leading-tight">
                      Verify your credentials
                    </h4>
                    <p className="text-[11px] text-sky-200/90 mt-0.5">
                      Upload one valid guide certificate
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Trust Strip (Desktop) */}
      {variant === "story" && (
        <div className="relative z-10 hidden lg:flex pt-6 mt-auto border-t border-white/15 items-center gap-3.5">
          <div className="w-10 h-10 rounded-2xl bg-sky-400/20 border border-sky-300/35 flex items-center justify-center text-sky-200 shrink-0 backdrop-blur-md">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs font-bold text-white leading-tight">
              Passkey Smart Wallet &amp; Escrow
            </div>
            <div className="text-[11px] text-sky-100/80 leading-tight mt-0.5">
              Verified local tours across Southeast Asia
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
