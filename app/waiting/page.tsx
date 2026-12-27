"use client";

import { useEffect, useState, useCallback } from "react";
import { useSession, signOut } from "next-auth/react";
import Link from "next/link";
import Image from "next/image";
import { motion, AnimatePresence } from "framer-motion";
import {
  Compass,
  CheckCircle2,
  ShieldCheck,
  RefreshCw,
  HelpCircle,
  LogOut,
  Lock,
  AlertTriangle,
  Sparkles,
} from "lucide-react";
import toast from "react-hot-toast";

export default function GuideWaitingPage() {
  const { data: session, status, update } = useSession();
  const user = session?.user as any;

  const [guideStatus, setGuideStatus] = useState<string>(
    user?.guideStatus || "PENDING"
  );
  const [checking, setChecking] = useState(false);
  const [lastChecked, setLastChecked] = useState<string>("");

  const getGuideDashboardUrl = () => {
    if (typeof window !== "undefined") {
      const host = window.location.hostname.toLowerCase();
      if (host === "guide.guidebloc.com") {
        return "/dashboard/overview";
      }
    }
    return "/dashboard/guide/overview";
  };

  const checkLiveStatus = useCallback(
    async (manual = false) => {
      if (manual) setChecking(true);
      try {
        const res = await fetch("/api/users/profile", { cache: "no-store" });
        if (!res.ok) return;
        const data = await res.json();
        const freshStatus = data?.guideStatus || data?.user?.guideStatus;
        if (freshStatus) {
          setGuideStatus(freshStatus);
          setLastChecked(
            new Date().toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
              second: "2-digit",
            })
          );

          if (freshStatus === "APPROVED") {
            await update();
            toast.success("Your Guide account has been approved!");
            setTimeout(() => {
              window.location.href = getGuideDashboardUrl();
            }, 1400);
          } else if (manual && freshStatus === "PENDING") {
            toast("Still under review. We'll unlock access as soon as it's approved.", {
              icon: "⏳",
            });
          }
        }
      } catch {
        if (manual) {
          toast.error("Unable to check status right now. Please try again.");
        }
      } finally {
        if (manual) setChecking(false);
      }
    },
    [update]
  );

  // Sync initial session status & redirect if already approved or non-guide
  useEffect(() => {
    if (status === "unauthenticated") {
      window.location.href = "/auth/login";
      return;
    }
    if (status === "authenticated" && user) {
      if (user.role === "TOURIST") {
        window.location.href = "/dashboard/tourist/bookings";
        return;
      }
      if (user.role === "GUIDE" && user.guideStatus === "APPROVED") {
        setGuideStatus("APPROVED");
        window.location.href = getGuideDashboardUrl();
        return;
      }
      if (user.guideStatus) {
        setGuideStatus(user.guideStatus);
      }
    }
  }, [status, user]);

  // Auto-poll approval status every 12 seconds
  useEffect(() => {
    if (status !== "authenticated" || guideStatus === "APPROVED") return;
    checkLiveStatus(false);
    const interval = setInterval(() => {
      checkLiveStatus(false);
    }, 12000);
    return () => clearInterval(interval);
  }, [status, guideStatus, checkLiveStatus]);

  return (
    <div className="min-h-screen relative flex flex-col justify-between overflow-x-hidden bg-slate-950 text-slate-900">
      {/* Subtle SEA Vietnam Backdrop with Deep Atmospheric Overlay */}
      <div
        aria-hidden="true"
        className="fixed inset-0 z-0 pointer-events-none select-none"
      >
        <img
          src="/assets/vietnam-auth.jpg"
          alt="Vietnam Landscape"
          className="w-full h-full object-cover object-center opacity-35"
        />
        <div className="absolute inset-0 bg-gradient-to-br from-slate-950/90 via-blue-950/80 to-slate-950/95" />
      </div>

      {/* Minimal Top Bar (No Guide Dashboard Navigation) */}
      <header className="relative z-10 w-full max-w-5xl mx-auto px-4 sm:px-6 pt-5 flex items-center justify-between gap-3">
        <Link href="/" className="inline-flex items-center">
          <Image
            src="/assets/assemble.webp"
            alt="GuideBloc"
            width={136}
            height={36}
            priority
            className="h-8 w-auto object-contain brightness-0 invert"
          />
        </Link>

        <div className="flex items-center gap-2.5">
          {user?.email && (
            <span className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/10 border border-white/15 backdrop-blur-md text-xs font-medium text-white/90">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
              {user.email}
            </span>
          )}
          <button
            type="button"
            onClick={() => signOut({ callbackUrl: "/auth/login" })}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/20 backdrop-blur-md text-xs font-semibold text-white transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </header>

      {/* Main Centered Animated Waiting Card */}
      <main className="relative z-10 flex-1 flex items-center justify-center px-4 py-8 sm:py-12">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
          className="w-full max-w-lg rounded-[28px] bg-white/95 backdrop-blur-xl border border-white/80 shadow-[0_30px_90px_rgba(0,0,0,0.45)] p-6 sm:p-9 text-center"
        >
          <AnimatePresence mode="wait">
            {guideStatus === "APPROVED" ? (
              /* ══════════════ APPROVED STATE ══════════════ */
              <motion.div
                key="approved"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                transition={{ duration: 0.35 }}
                className="flex flex-col items-center py-4"
              >
                <div className="relative w-24 h-24 rounded-full bg-emerald-50 border border-emerald-200 flex items-center justify-center mb-5 shadow-inner">
                  <motion.svg
                    className="w-12 h-12 text-emerald-600"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth="2.5"
                  >
                    <motion.path
                      initial={{ pathLength: 0 }}
                      animate={{ pathLength: 1 }}
                      transition={{ duration: 0.5, delay: 0.15, ease: "easeOut" }}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M5 13l4 4L19 7"
                    />
                  </motion.svg>
                </div>

                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-bold uppercase tracking-wider mb-3">
                  <Sparkles className="w-3.5 h-3.5" /> Account Approved
                </span>

                <h1 className="text-2xl font-display font-black text-slate-900 mb-2">
                  Welcome to GuideBloc!
                </h1>
                <p className="text-sm text-slate-500 mb-6 leading-relaxed">
                  Your Tour Guide credentials have been verified. Redirecting you to your Guide Dashboard...
                </p>

                <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                  <motion.div
                    initial={{ width: "0%" }}
                    animate={{ width: "100%" }}
                    transition={{ duration: 1.3, ease: "easeInOut" }}
                    className="h-full bg-gradient-to-r from-blue-600 to-emerald-500"
                  />
                </div>
              </motion.div>
            ) : guideStatus === "REJECTED" ? (
              /* ══════════════ REJECTED STATE ══════════════ */
              <motion.div
                key="rejected"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                transition={{ duration: 0.35 }}
                className="flex flex-col items-center py-2"
              >
                <div className="w-20 h-20 rounded-2xl bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center mb-5 shadow-xs">
                  <AlertTriangle className="w-9 h-9" />
                </div>

                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-bold uppercase tracking-wider mb-2.5">
                  Verification Declined
                </span>

                <h1 className="text-2xl font-display font-black text-slate-900 mb-2">
                  Application Not Approved
                </h1>
                <p className="text-sm text-slate-500 mb-6 leading-relaxed">
                  Hi <span className="font-semibold text-slate-800">{user?.name || "Guide"}</span>, unfortunately our administrator could not approve your submitted credentials at this time.
                </p>

                <div className="w-full flex flex-col sm:flex-row gap-2.5">
                  <Link
                    href="/help-center"
                    className="flex-1 py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-colors"
                  >
                    <HelpCircle className="w-4 h-4" />
                    <span>Contact Guide Support</span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => signOut({ callbackUrl: "/auth/login" })}
                    className="py-2.5 px-4 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>Sign Out</span>
                  </button>
                </div>
              </motion.div>
            ) : (
              /* ══════════════ WAITING (PENDING) STATE ══════════════ */
              <motion.div
                key="waiting"
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.96 }}
                transition={{ duration: 0.35 }}
                className="flex flex-col items-center"
              >
                {/* Animated Radar Pulse + Orbital Ring + Floating Badge */}
                <div className="relative w-28 h-28 flex items-center justify-center mb-5">
                  {/* Outer Ripple Pulse 1 */}
                  <motion.div
                    className="absolute inset-2 rounded-full bg-blue-500/20 border border-blue-400/40"
                    animate={{ scale: [1, 1.55], opacity: [0.75, 0] }}
                    transition={{ duration: 2.2, repeat: Infinity, ease: "easeOut" }}
                  />
                  {/* Outer Ripple Pulse 2 (Delayed) */}
                  <motion.div
                    className="absolute inset-2 rounded-full bg-sky-400/15 border border-sky-300/30"
                    animate={{ scale: [1, 1.8], opacity: [0.55, 0] }}
                    transition={{
                      duration: 2.2,
                      delay: 0.75,
                      repeat: Infinity,
                      ease: "easeOut",
                    }}
                  />
                  {/* Rotating Orbital Dashed Ring */}
                  <motion.div
                    className="absolute inset-3 rounded-full border-2 border-dashed border-blue-300/80"
                    animate={{ rotate: 360 }}
                    transition={{ duration: 12, repeat: Infinity, ease: "linear" }}
                  />

                  {/* Center Floating Badge */}
                  <motion.div
                    animate={{ y: [0, -4, 0] }}
                    transition={{ duration: 2.6, repeat: Infinity, ease: "easeInOut" }}
                    className="relative z-10 w-16 h-16 rounded-2xl bg-gradient-to-tr from-blue-600 via-sky-500 to-indigo-600 flex items-center justify-center shadow-xl shadow-blue-500/30 text-white"
                  >
                    <Compass className="w-8 h-8" />
                  </motion.div>
                </div>

                {/* Live Status Pill */}
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-700 text-[11px] font-bold uppercase tracking-wider mb-3">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-ping" />
                  Waiting for Approval
                </span>

                <h1 className="text-2xl sm:text-[26px] font-display font-black text-slate-900 tracking-tight mb-2">
                  Your Guide Account is in Queue
                </h1>
                <p className="text-xs sm:text-sm text-slate-500 leading-relaxed mb-5 max-w-md">
                  Hi <span className="font-bold text-slate-800">{user?.name || "Guide"}</span>, your guide dashboard is locked while our team verifies your certification. This page updates automatically once approved.
                </p>

                {/* Animated 3-Step Verification Progress */}
                <div className="w-full space-y-2.5 mb-5 text-left">
                  {/* Step 1 */}
                  <div className="flex items-center justify-between p-3 rounded-2xl bg-emerald-50/75 border border-emerald-200/80">
                    <div className="flex items-center gap-3">
                      <div className="w-7 h-7 rounded-xl bg-emerald-500 text-white flex items-center justify-center shrink-0">
                        <CheckCircle2 className="w-4 h-4" />
                      </div>
                      <div>
                        <p className="text-xs font-bold text-slate-900">
                          Registration &amp; Documents Submitted
                        </p>
                        <p className="text-[11px] text-slate-500">
                          Profile &amp; certification received
                        </p>
                      </div>
                    </div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">
                      Done
                    </span>
                  </div>

                  {/* Step 2 (Active Animated Spinner) */}
                  <div className="flex items-center justify-between p-3 rounded-2xl bg-blue-50/80 border border-blue-200">
                    <div className="flex items-center gap-3">
                      <div className="w-7 h-7 rounded-xl bg-white border border-blue-200 flex items-center justify-center shrink-0">
                        <motion.div
                          animate={{ rotate: 360 }}
                          transition={{
                            duration: 1.4,
                            repeat: Infinity,
                            ease: "linear",
                          }}
                          className="w-4 h-4 rounded-full border-2 border-blue-600 border-t-transparent"
                        />
                      </div>
                      <div>
                        <p className="text-xs font-bold text-slate-900">
                          Admin Credential Review
                        </p>
                        <p className="text-[11px] text-blue-700 font-medium">
                          Waiting for administrator approval...
                        </p>
                      </div>
                    </div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-blue-700 bg-blue-100 px-2 py-0.5 rounded-full">
                      Reviewing
                    </span>
                  </div>

                  {/* Step 3 (Locked) */}
                  <div className="flex items-center justify-between p-3 rounded-2xl bg-slate-50 border border-slate-200/80">
                    <div className="flex items-center gap-3">
                      <div className="w-7 h-7 rounded-xl bg-slate-200 text-slate-500 flex items-center justify-center shrink-0">
                        <Lock className="w-3.5 h-3.5" />
                      </div>
                      <div>
                        <p className="text-xs font-bold text-slate-700">
                          Guide Dashboard Access
                        </p>
                        <p className="text-[11px] text-slate-500">
                          Unlocks automatically once approved
                        </p>
                      </div>
                    </div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 bg-slate-200/70 px-2 py-0.5 rounded-full">
                      Locked
                    </span>
                  </div>
                </div>

                {/* Animated Shimmering Progress Bar */}
                <div className="w-full mb-5">
                  <div className="w-full h-1.5 rounded-full bg-slate-100 overflow-hidden">
                    <motion.div
                      className="h-full w-1/3 rounded-full bg-gradient-to-r from-blue-500 via-sky-400 to-blue-600"
                      animate={{ x: ["-100%", "320%"] }}
                      transition={{
                        duration: 1.8,
                        repeat: Infinity,
                        ease: "easeInOut",
                      }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-400 mt-1.5">
                    <span className="inline-flex items-center gap-1">
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
                      Auto-checking every 12s
                    </span>
                    {lastChecked && <span>Last checked: {lastChecked}</span>}
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="w-full flex flex-col sm:flex-row gap-2.5">
                  <button
                    type="button"
                    onClick={() => checkLiveStatus(true)}
                    disabled={checking}
                    className="flex-1 py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-2 shadow-md shadow-blue-500/20 transition-all cursor-pointer disabled:opacity-60"
                  >
                    <RefreshCw
                      className={`w-4 h-4 ${checking ? "animate-spin" : ""}`}
                    />
                    <span>
                      {checking ? "Checking..." : "Check Approval Status"}
                    </span>
                  </button>
                  <Link
                    href="/help-center"
                    className="py-2.5 px-4 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <HelpCircle className="w-4 h-4 text-slate-500" />
                    <span>Guide Support</span>
                  </Link>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      </main>

      {/* Subtle Bottom Note */}
      <footer className="relative z-10 text-center pb-5 px-4 text-xs text-slate-400">
        GuideBloc Verification Desk &middot; Trusted Local Travel Across Southeast Asia
      </footer>
    </div>
  );
}
