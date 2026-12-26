"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import toast from "react-hot-toast";
import { Zap, AlertTriangle, Compass, Star } from "lucide-react";
import Navbar from "./Navbar";
import Footer from "./Footer";
import AdminGasRelayerAlert from "@/components/admin/AdminGasRelayerAlert";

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

  useEffect(() => {
    if (session) {
      fetch("/api/users/profile")
        .then(async (res) => {
          if (!res.ok) return null;
          return res.json();
        })
        .then((data) => {
          if (!data) return;
          if (data.warnings) {
            setWarnings(data.warnings);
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
      <div className="min-h-screen bg-dark-50">
        <Navbar />
        <div className="max-w-md mx-auto px-4 py-24">
          <div className="card p-8 text-center flex flex-col items-center gap-6 shadow-xl border border-dark-100 rounded-2xl bg-white">
            <div className="w-16 h-16 bg-amber-50 border border-amber-200 text-amber-500 rounded-full flex items-center justify-center animate-pulse">
              <Compass className="w-8 h-8" />
            </div>
            <div className="space-y-2">
              <h2 className="text-2xl font-display font-bold text-dark-900">Application Under Review</h2>
              <p className="text-sm text-dark-500 leading-relaxed">
                Hi <span className="font-semibold text-dark-800">{user?.name}</span>, thank you for registering as a Tour Guide on GuideBloc.!
              </p>
              <p className="text-xs text-dark-400">
                Your submitted certification and details are currently being verified by our administrator. You will be granted full dashboard access once approved.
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
          {warnings.length > 0 && (
            <div className="space-y-3 mb-6 animate-in slide-in-from-top-4 duration-300">
              {warnings.map((warn) => (
                <div key={warn.id} className="bg-amber-500/10 border border-amber-500/30 p-4 rounded-xl flex items-start gap-3">
                  <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
                  <div>
                    <h4 className="font-bold text-amber-900 text-sm">Account Warning Notice</h4>
                    <p className="text-xs text-amber-850 mt-1 leading-relaxed font-semibold">{warn.reason}</p>
                    <span className="text-[10px] text-amber-600 font-bold block mt-1.5">
                      Received on {new Date(warn.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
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
          {warnings.length > 0 && (
            <div className="space-y-3 mb-6 animate-in slide-in-from-top-4 duration-300">
              {warnings.map((warn) => (
                <div key={warn.id} className="bg-amber-500/10 border border-amber-500/30 p-4 rounded-xl flex items-start gap-3">
                  <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
                  <div>
                    <h4 className="font-bold text-amber-900 text-sm">Account Warning Notice</h4>
                    <p className="text-xs text-amber-850 mt-1 leading-relaxed font-semibold">{warn.reason}</p>
                    <span className="text-[10px] text-amber-600 font-bold block mt-1.5">
                      Received on {new Date(warn.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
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
