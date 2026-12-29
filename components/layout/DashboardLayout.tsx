"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import toast from "react-hot-toast";
import { Zap, AlertTriangle, Compass, Star, ShieldCheck, CheckCircle2, Clock, ArrowRight, RefreshCw, HelpCircle, X } from "lucide-react";
import Navbar from "./Navbar";
import Footer from "./Footer";
import AdminGasRelayerAlert from "@/components/admin/AdminGasRelayerAlert";
import { pushNotification } from "@/lib/notifications";

interface DashboardLayoutProps {
  children: React.ReactNode;
  role: "guide" | "tourist" | "admin";
}

export default function DashboardLayout({ children, role }: DashboardLayoutProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { data: session } = useSession();
  const user = session?.user as any;
  const [warnings, setWarnings] = useState<any[]>([]);
  const [dismissedWarningIds, setDismissedWarningIds] = useState<string[]>([]);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("guidebloc_dismissed_warnings_v1") || "[]");
      if (Array.isArray(saved)) setDismissedWarningIds(saved);
    } catch {}
  }, []);

  const handleDismissWarning = (warningId: string) => {
    setDismissedWarningIds((prev) => {
      const next = prev.includes(warningId) ? prev : [...prev, warningId];
      try {
        localStorage.setItem("guidebloc_dismissed_warnings_v1", JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  useEffect(() => {
    if (session) {
      fetch("/api/users/profile")
        .then(async (res) => {
          if (!res.ok) return null;
          return res.json();
        })
        .then((data) => {
          if (!data) return;
          if (data.warnings && Array.isArray(data.warnings)) {
            setWarnings(data.warnings);
            try {
              const loggedRaw = localStorage.getItem("guidebloc_logged_warnings_v1") || "[]";
              const loggedIds: string[] = Array.isArray(JSON.parse(loggedRaw)) ? JSON.parse(loggedRaw) : [];
              const newlyLogged: string[] = [];
              for (const warn of data.warnings) {
                if (warn?.id && !loggedIds.includes(warn.id)) {
                  pushNotification({
                    title: "Account Warning Notice",
                    message: `${warn.reason} (Received on ${new Date(warn.createdAt).toLocaleDateString()})`,
                    type: "warning",
                  });
                  newlyLogged.push(warn.id);
                }
              }
              if (newlyLogged.length > 0) {
                localStorage.setItem(
                  "guidebloc_logged_warnings_v1",
                  JSON.stringify([...loggedIds, ...newlyLogged].slice(-50))
                );
              }
            } catch {}
          }

          // Check if profile is incomplete (missing country or bio)
          // Allow visiting profile and wallet pages without redirecting
          if (role !== "admin") {
            const profilePage = role === "guide" ? "/dashboard/guide/profile" : "/dashboard/tourist/profile";
            const walletPage = role === "guide" ? "/dashboard/guide/wallet" : "/dashboard/tourist/wallet";
            const isIncomplete = !data.country || !data.bio;

            if (isIncomplete && pathname !== profilePage && pathname !== walletPage) {
              toast.error("Please complete your profile details (Country and Bio) first!");
              router.replace(profilePage);
            }
          }
        })
        .catch((err) => console.error(err));
    }
  }, [session, pathname, router, role]);

  if (user?.isBlocked) {
    return (
      <div className="min-h-screen bg-dark-50">
        <Navbar />
        <div className="max-w-md mx-auto px-4 py-24">
          <div className="card p-8 text-center flex flex-col items-center gap-6 shadow-xl border border-dark-100 rounded-2xl bg-white animate-in zoom-in duration-200">
            <div className="w-16 h-16 bg-red-50 border border-red-200 text-red-500 rounded-full flex items-center justify-center">
              <Zap className="w-8 h-8 text-red-500 animate-bounce" />
            </div>
            <div className="space-y-2">
              <h2 className="text-2xl font-display font-bold text-red-650">Account Suspended</h2>
              <p className="text-sm text-dark-500 leading-relaxed font-semibold">
                This account has been blocked by the admin moderation team.
              </p>
              <p className="text-xs text-dark-400">
                You have been suspended for violating our platform code of conduct or terms of service. If you wish to appeal this decision, please reach out to system administration.
              </p>
            </div>
            <div className="w-full border-t border-dark-100 pt-4 flex flex-col gap-2">
              <Link href="/" className="btn-primary py-2.5 text-xs font-semibold bg-dark-700 hover:bg-dark-800">
                Back to Home
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (role === "guide" && user?.guideStatus === "PENDING") {
    return (
      <div className="min-h-screen flex flex-col bg-gradient-to-br from-slate-50 via-blue-50/50 to-sky-50">
        <Navbar />
        <main className="flex-1 flex items-center justify-center px-4 py-14 sm:py-20">
          <div className="w-full max-w-xl rounded-3xl overflow-hidden bg-white shadow-[0_24px_70px_rgba(15,23,42,0.10)] border border-slate-200/80">
            {/* Top Dark Gradient Header */}
            <div className="relative bg-gradient-to-br from-slate-900 via-blue-950 to-indigo-950 px-6 sm:px-8 py-8 text-white overflow-hidden">
              <div className="absolute -right-10 -top-10 w-44 h-44 rounded-full bg-blue-500/20 blur-2xl pointer-events-none" />
              <div className="absolute -left-10 -bottom-10 w-36 h-36 rounded-full bg-sky-400/15 blur-2xl pointer-events-none" />

              <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div className="w-14 h-14 rounded-2xl bg-white/10 border border-white/20 backdrop-blur-md flex items-center justify-center shrink-0 shadow-lg">
                    <Compass className="w-7 h-7 text-sky-300" />
                  </div>
                  <div>
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-400/15 border border-amber-300/30 text-amber-200 text-[11px] font-bold uppercase tracking-wider mb-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-ping" />
                      Verification in Progress
                    </span>
                    <h2 className="text-xl sm:text-2xl font-display font-black tracking-tight text-white">
                      Application Under Review
                    </h2>
                  </div>
                </div>
              </div>

              <p className="relative z-10 text-sm text-slate-200/90 mt-4 leading-relaxed">
                Hi <span className="font-bold text-white">{user?.name || "Guide"}</span>, thank you for applying as a Tour Guide on GuideBloc. Our verification team is reviewing your credentials.
              </p>
            </div>

            {/* Body: 3-Step Verification Progress */}
            <div className="p-6 sm:p-8 space-y-6">
              <div className="space-y-3">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Onboarding Progress
                </p>

                {/* Step 1: Done */}
                <div className="flex items-center justify-between p-3.5 rounded-2xl bg-emerald-50/70 border border-emerald-200/80">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-xl bg-emerald-500 text-white flex items-center justify-center shrink-0 shadow-xs">
                      <CheckCircle2 className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-xs sm:text-sm font-bold text-slate-900">
                        Account &amp; Guide Profile Submitted
                      </p>
                      <p className="text-[11px] text-slate-500">
                        Your basic details and certificate are on file
                      </p>
                    </div>
                  </div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 bg-emerald-100 px-2.5 py-1 rounded-full shrink-0">
                    Done
                  </span>
                </div>

                {/* Step 2: In Review */}
                <div className="flex items-center justify-between p-3.5 rounded-2xl bg-blue-50/80 border border-blue-200 shadow-2xs">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                      <Clock className="w-4 h-4 animate-pulse" />
                    </div>
                    <div>
                      <p className="text-xs sm:text-sm font-bold text-slate-900">
                        Administrator Credential Review
                      </p>
                      <p className="text-[11px] text-slate-600">
                        We verify guide licenses to keep travelers safe
                      </p>
                    </div>
                  </div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-blue-700 bg-blue-100 px-2.5 py-1 rounded-full shrink-0">
                    Reviewing
                  </span>
                </div>

                {/* Step 3: Upcoming */}
                <div className="flex items-center justify-between p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 opacity-80">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-xl bg-slate-200 text-slate-600 flex items-center justify-center shrink-0">
                      <ShieldCheck className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-xs sm:text-sm font-bold text-slate-700">
                        Full Guide Dashboard Access
                      </p>
                      <p className="text-[11px] text-slate-500">
                        Publish tours, accept bookings &amp; receive USD payouts
                      </p>
                    </div>
                  </div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 bg-slate-200/70 px-2.5 py-1 rounded-full shrink-0">
                    Pending
                  </span>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="pt-2 border-t border-slate-100 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => window.location.reload()}
                  className="flex-1 py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-2 shadow-md shadow-blue-500/20 transition-all cursor-pointer"
                >
                  <RefreshCw className="w-4 h-4" />
                  <span>Check Approval Status</span>
                </button>
                <Link
                  href="/help-center"
                  className="py-2.5 px-4 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 transition-colors"
                >
                  <HelpCircle className="w-4 h-4 text-slate-500" />
                  <span>Guide Support</span>
                </Link>
                <Link
                  href="/"
                  className="py-2.5 px-4 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 transition-colors"
                >
                  <span>Home</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  if (role === "guide" && user?.guideStatus === "REJECTED") {
    return (
      <div className="min-h-screen bg-dark-50">
        <Navbar />
        <div className="max-w-md mx-auto px-4 py-24">
          <div className="card p-8 text-center flex flex-col items-center gap-6 shadow-xl border border-dark-100 rounded-2xl bg-white">
            <div className="w-16 h-16 bg-red-50 border border-red-200 text-red-500 rounded-full flex items-center justify-center">
              <Star className="w-8 h-8" />
            </div>
            <div className="space-y-2">
              <h2 className="text-2xl font-display font-bold text-danger">Application Rejected</h2>
              <p className="text-sm text-dark-500 leading-relaxed">
                Hi <span className="font-semibold text-dark-800">{user?.name}</span>, we regret to inform you that your guide application has been rejected.
              </p>
              <p className="text-xs text-dark-400">
                If you believe this was an error, please contact our support team to re-submit your credentials.
              </p>
            </div>
            <div className="w-full border-t border-dark-100 pt-4 flex flex-col gap-2">
              <Link href="/" className="btn-primary py-2.5 text-xs font-semibold">
                Back to Home
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const isPlainGuidePage = role === "guide" && (
    pathname.startsWith("/dashboard/guide/bookings") ||
    pathname.startsWith("/dashboard/guide/messages") ||
    pathname.startsWith("/dashboard/guide/wallet")
  );

  if (role === "tourist" || isPlainGuidePage) {
    return (
      <div className="min-h-screen flex flex-col bg-dark-50 relative overflow-x-hidden">
        {/* Top BG.webp Backdrop anchored to very top behind Navbar */}
        <div
          aria-hidden="true"
          className="absolute top-0 left-0 right-0 h-44 sm:h-56 overflow-hidden pointer-events-none select-none z-0"
        >
          <img
            src="/assets/BG.webp"
            alt=""
            className="w-full h-full object-cover object-center -scale-x-100 opacity-85"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-slate-900/15 via-white/80 via-55% to-dark-50" />
        </div>

        <Navbar />

        <div className="flex-1 w-full relative z-10 max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 pt-6 sm:pt-10 pb-12 transition-all duration-500 ease-out">
          {(() => {
            const visibleWarnings = warnings.filter((w) => !dismissedWarningIds.includes(w.id));
            if (visibleWarnings.length === 0) return null;
            return (
              <div className="space-y-3 mb-6 animate-in slide-in-from-top-4 duration-300">
                {visibleWarnings.map((warn) => (
                  <div key={warn.id} className="bg-amber-500/10 border border-amber-500/30 p-4 rounded-xl flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
                      <div>
                        <h4 className="font-bold text-amber-900 text-sm">Account Warning Notice</h4>
                        <p className="text-xs text-amber-850 mt-1 leading-relaxed font-semibold">{warn.reason}</p>
                        <span className="text-[10px] text-amber-600 font-bold block mt-1.5">
                          Received on {new Date(warn.createdAt).toLocaleDateString()}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDismissWarning(warn.id)}
                      aria-label="Dismiss warning notice"
                      className="p-1.5 rounded-lg text-amber-700/70 hover:text-amber-900 hover:bg-amber-500/20 transition-colors cursor-pointer flex-shrink-0"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            );
          })()}
          <main className="min-w-0">
            {children}
          </main>
        </div>
        {!pathname?.includes("/messages") && <Footer />}
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-dark-50 relative overflow-x-hidden">
      {/* Top BG.webp Backdrop anchored to very top behind Navbar */}
      <div
        aria-hidden="true"
        className="absolute top-0 left-0 right-0 h-44 sm:h-56 overflow-hidden pointer-events-none select-none z-0"
      >
        <img
          src="/assets/BG.webp"
          alt=""
          className="w-full h-full object-cover object-center -scale-x-100 opacity-85"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-slate-900/15 via-white/80 via-55% to-dark-50" />
      </div>

      <Navbar />

      <div className="flex-1 w-full relative z-10 max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 pt-6 sm:pt-10 pb-12 transition-all duration-500 ease-out">
        <main className="min-w-0 space-y-6">
          {(() => {
            const visibleWarnings = warnings.filter((w) => !dismissedWarningIds.includes(w.id));
            if (visibleWarnings.length === 0) return null;
            return (
              <div className="space-y-3 mb-6 animate-in slide-in-from-top-4 duration-300">
                {visibleWarnings.map((warn) => (
                  <div key={warn.id} className="bg-amber-500/10 border border-amber-500/30 p-4 rounded-xl flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
                      <div>
                        <h4 className="font-bold text-amber-900 text-sm">Account Warning Notice</h4>
                        <p className="text-xs text-amber-850 mt-1 leading-relaxed font-semibold">{warn.reason}</p>
                        <span className="text-[10px] text-amber-600 font-bold block mt-1.5">
                          Received on {new Date(warn.createdAt).toLocaleDateString()}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDismissWarning(warn.id)}
                      aria-label="Dismiss warning notice"
                      className="p-1.5 rounded-lg text-amber-700/70 hover:text-amber-900 hover:bg-amber-500/20 transition-colors cursor-pointer flex-shrink-0"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            );
          })()}
          {role === "admin" && (
            <div className="mb-6">
              <AdminGasRelayerAlert />
            </div>
          )}
          {children}
        </main>
      </div>
      {!pathname?.includes("/messages") && <Footer />}
    </div>
  );
}
