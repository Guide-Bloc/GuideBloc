"use client";

import { useState, useEffect } from "react";
import DashboardLayout from "@/components/layout/DashboardLayout";
import Link from "next/link";
import {
  DollarSign, Calendar, TrendingUp, PlusCircle,
  Users, Star, BarChart3, Clock, AlertCircle, Trophy, Award, Sparkles,
  CheckCircle2, ShieldCheck
} from "lucide-react";
import toast from "react-hot-toast";
import Leaderboard from "@/components/gamification/Leaderboard";
import Inbox from "@/components/gamification/Inbox";
import { getGuideRankInfo } from "@/lib/gamification";

type UpcomingTour = {
  id: string;
  title: string;
  date: string;
  guests: number;
  status: string;
};

type RecentTx = {
  id: string;
  title: string;
  amount: string;
  status: string;
  rawStatus?: string;
  createdAt?: string;
  expiresAt?: string;
};

function formatRemainingTime(expiresAt?: string, createdAt?: string): string {
  const target = expiresAt
    ? new Date(expiresAt).getTime()
    : createdAt
    ? new Date(createdAt).getTime() + 24 * 60 * 60 * 1000
    : 0;

  if (!target) return "";
  const diff = target - Date.now();
  if (diff <= 0) return "Expired";

  const hours = Math.floor(diff / (1000 * 60 * 60));
  const mins = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));

  if (hours > 0) {
    return `${hours}h ${mins}m left`;
  }
  return `${mins}m left`;
}

type GuideStats = {
  totalEarnings: number;
  pendingRelease: number;
  activeBookingsCount: number;
  avgRating: string;
  reviewCount: number;
  upcomingTours: UpcomingTour[];
  recentTransactions: RecentTx[];
};

export default function GuideOverviewPage() {
  const [stats, setStats] = useState<GuideStats | null>(null);
  const [profile, setProfile] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"overview" | "inbox" | "leaderboard">("overview");

  useEffect(() => {
    fetchStats();
    fetchProfile();
  }, []);

  const fetchProfile = async () => {
    try {
      const res = await fetch("/api/users/profile");
      if (res.ok) {
        const data = await res.json();
        setProfile(data);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const fetchStats = async () => {
    try {
      const res = await fetch("/api/guide/stats");
      if (res.ok) {
        const data = await res.json();
        setStats(data);
      } else {
        toast.error("Failed to load dashboard statistics");
      }
    } catch (err) {
      console.error(err);
      toast.error("Error loading dashboard data");
    } finally {
      setLoading(false);
    }
  };

  return (
    <DashboardLayout role="guide">
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-dark-900">Dashboard Overview</h1>
            <p className="text-dark-500">Welcome back! Here&apos;s your performance summary.</p>
          </div>
          <Link href="/dashboard/guide/gigs/create" className="btn-primary flex items-center gap-2 cursor-pointer">
            <PlusCircle className="w-4 h-4" /> New Gig
          </Link>
        </div>

        {/* Gamification Rank & Level Progress Card (Bright Ocean-Blue Theme) */}
        {profile && (() => {
          const rankInfo = getGuideRankInfo(profile.level, profile.xp);
          return (
            <div className="relative overflow-hidden rounded-2xl border border-blue-200 bg-gradient-to-br from-white via-sky-50/90 to-blue-50 p-5 sm:p-6 shadow-sm shadow-blue-500/10">
              {/* Subtle bright blue decorative glow */}
              <div className="pointer-events-none absolute -top-12 -right-12 w-44 h-44 rounded-full bg-sky-200/45 blur-2xl" />

              <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-5">
                <div className="flex items-center gap-4">
                  {/* Rank Emblem */}
                  <div className="relative shrink-0">
                    <img
                      src="/assets/rank-emblem.jpg"
                      alt={rankInfo.currentRank.name}
                      className="w-14 h-14 rounded-2xl object-cover border border-blue-200 shadow-md shadow-blue-500/20"
                    />
                    <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-full bg-white border border-blue-200 text-[10px] font-black text-blue-700 shadow-xs whitespace-nowrap">
                      LVL {rankInfo.level}
                    </span>
                  </div>

                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="font-black text-slate-900 text-base sm:text-lg tracking-tight">
                        {rankInfo.currentRank.name}
                      </h4>
                      <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${rankInfo.currentRank.badgeClass}`}>
                        {rankInfo.currentRank.perkLabel}
                      </span>
                      <span className="inline-flex items-center gap-1 bg-blue-100/80 text-blue-700 border border-blue-200 text-[11px] px-2.5 py-0.5 rounded-full font-bold">
                        <Sparkles className="w-3 h-3 text-blue-600 inline-block" /> Boost Active
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 font-medium">
                      {rankInfo.nextRank
                        ? `${rankInfo.xpToNextRank.toLocaleString()} XP to unlock ${rankInfo.nextRank.name} (Level ${rankInfo.nextRank.minLevel})`
                        : "Highest Guide Rank achieved — Maximum search priority active."}
                    </p>
                  </div>
                </div>

                {/* XP Progress Bar */}
                <div className="w-full lg:w-72 space-y-2 shrink-0">
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className="text-slate-800">
                      {rankInfo.xpInCurrentLevel.toLocaleString()} / 1,000 XP
                    </span>
                    <span className="text-blue-700">
                      Next: Level {rankInfo.level + 1}
                    </span>
                  </div>
                  <div className="w-full bg-blue-100/90 border border-blue-200/70 rounded-full h-3.5 overflow-hidden p-0.5">
                    <div
                      className="bg-gradient-to-r from-blue-600 via-sky-500 to-cyan-400 h-full rounded-full transition-all duration-700"
                      style={{
                        width:
                          rankInfo.progressPercent > 0
                            ? `${Math.max(4, rankInfo.progressPercent)}%`
                            : "0%",
                      }}
                    />
                  </div>
                </div>
              </div>

              {/* XP Sources Strip */}
              <div className="relative mt-4 pt-3 border-t border-blue-100/90 flex flex-wrap items-center gap-2 text-[11px] font-semibold text-slate-600">
                <span className="text-blue-700 font-bold mr-1">Earn XP:</span>
                <span className="inline-flex items-center gap-1 bg-white border border-blue-100 px-2.5 py-1 rounded-full text-slate-700">
                  <CheckCircle2 className="w-3.5 h-3.5 text-blue-600" /> Complete Tours
                </span>
                <span className="inline-flex items-center gap-1 bg-white border border-blue-100 px-2.5 py-1 rounded-full text-slate-700">
                  <Star className="w-3.5 h-3.5 text-amber-500" /> 5-Star Reviews
                </span>
                <span className="inline-flex items-center gap-1 bg-white border border-blue-100 px-2.5 py-1 rounded-full text-slate-700">
                  <ShieldCheck className="w-3.5 h-3.5 text-sky-600" /> Trust Lesson Verified (+150 XP)
                </span>
              </div>
            </div>
          );
        })()}

        {/* Tab Navigation */}
        <div className="flex items-center gap-2 p-1 bg-dark-100 dark:bg-dark-900 dark:border dark:border-dark-800 rounded-xl max-w-[420px] shadow-inner">
          <button
            onClick={() => setActiveTab("overview")}
            className={`flex-1 py-2 px-4 rounded-lg text-sm font-semibold transition-all cursor-pointer ${
              activeTab === "overview" ? "bg-white text-dark-900 dark:bg-primary dark:text-white shadow-sm" : "text-dark-500 hover:text-dark-900 dark:text-dark-400 dark:hover:text-white"
            }`}
          >
            Performance
          </button>
          <button
            onClick={() => setActiveTab("inbox")}
            className={`flex-1 py-2 px-4 rounded-lg text-sm font-semibold transition-all cursor-pointer ${
              activeTab === "inbox" ? "bg-white text-dark-900 dark:bg-primary dark:text-white shadow-sm" : "text-dark-500 hover:text-dark-900 dark:text-dark-400 dark:hover:text-white"
            }`}
          >
            System Mail
          </button>
          <button
            onClick={() => setActiveTab("leaderboard")}
            className={`flex-1 py-2 px-4 rounded-lg text-sm font-semibold transition-all cursor-pointer ${
              activeTab === "leaderboard" ? "bg-white text-dark-900 dark:bg-primary dark:text-white shadow-sm" : "text-dark-500 hover:text-dark-900 dark:text-dark-400 dark:hover:text-white"
            }`}
          >
            Leaderboard
          </button>
        </div>

        {/* Tab Content Rendering */}
        {activeTab === "overview" && (
          <>
            {loading ? (
              <div className="card p-12 text-center text-dark-500">Loading statistics...</div>
            ) : !stats ? (
              <div className="card p-8 text-center text-dark-500 flex items-center gap-2 justify-center">
                <AlertCircle className="w-5 h-5 text-danger" /> Failed to load statistics.
              </div>
            ) : (
              <>
                {/* Stats Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <StatCard
                    title="Total Earnings"
                    value={`$${stats.totalEarnings.toFixed(2)}`}
                    subtitle="USD (Lifetime)"
                    change="Calculated"
                    positive
                    icon={DollarSign}
                    color="bg-secondary/10 text-secondary"
                  />
                  <StatCard
                    title="Pending Release"
                    value={`$${stats.pendingRelease.toFixed(2)}`}
                    subtitle="USD"
                    change="Awaiting tour"
                    positive={false}
                    icon={TrendingUp}
                    color="bg-primary/10 text-primary"
                  />
                  <StatCard
                    title="Active Bookings"
                    value={stats.activeBookingsCount.toString()}
                    subtitle="Tours remaining"
                    change="Live count"
                    positive
                    icon={Calendar}
                    color="bg-accent/10 text-accent"
                  />
                  <StatCard
                    title="Average Rating"
                    value={stats.avgRating}
                    subtitle={`${stats.reviewCount} review(s)`}
                    change="Lifetime"
                    positive
                    icon={Star}
                    color="bg-purple-500/10 text-purple-500"
                  />
                </div>

                {/* Quick Actions + Recent */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {/* Upcoming Bookings */}
                  <div className="card p-6 flex flex-col justify-between">
                    <div>
                      <h3 className="font-display font-semibold text-dark-900 mb-4">Upcoming Tours</h3>
                      {stats.upcomingTours.length === 0 ? (
                        <div className="p-8 text-center text-sm text-dark-400 bg-dark-50/50 rounded-xl border border-dashed border-dark-200">
                          No upcoming tours scheduled.
                        </div>
                      ) : (
                        <div className="space-y-3">
                          {stats.upcomingTours.map((booking) => (
                            <div key={booking.id} className="flex items-center justify-between p-3 rounded-xl bg-dark-50 border border-dark-100">
                              <div>
                                <p className="font-medium text-dark-900 text-sm">{booking.title}</p>
                                <p className="text-xs text-dark-500">{booking.date} · {booking.guests} guest(s)</p>
                              </div>
                              <span className={`badge text-xs ${
                                booking.status === "CONFIRMED" ? "bg-blue-500/10 text-blue-600" : "bg-yellow-500/10 text-yellow-600"
                              }`}>
                                {booking.status}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                    <Link href="/dashboard/guide/bookings" className="block text-center text-sm text-primary font-medium mt-4 hover:underline">
                      View all bookings →
                    </Link>
                  </div>

                  {/* Recent Transactions */}
                  <div className="card p-6 flex flex-col justify-between">
                    <div>
                      <h3 className="font-display font-semibold text-dark-900 mb-4">Recent Transactions</h3>
                      {stats.recentTransactions.length === 0 ? (
                        <div className="p-8 text-center text-sm text-dark-400 bg-dark-50/50 rounded-xl border border-dashed border-dark-200">
                          No recent transaction payouts.
                        </div>
                      ) : (
                        <div className="space-y-3">
                          {stats.recentTransactions.map((tx) => {
                            const isPending = tx.status === "Pending" || tx.rawStatus === "PENDING";
                            const timeLeft = isPending ? formatRemainingTime(tx.expiresAt, tx.createdAt) : null;

                            return (
                              <div key={tx.id} className="flex items-center justify-between p-3.5 rounded-2xl bg-dark-50 border border-dark-100 hover:bg-white hover:shadow-xs transition-all">
                                <div className="flex items-center gap-3">
                                  <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                                    tx.status === "Released" 
                                      ? "bg-emerald-500/10 text-emerald-600" 
                                      : isPending 
                                      ? "bg-amber-500/10 text-amber-600" 
                                      : "bg-blue-500/10 text-blue-600"
                                  }`}>
                                    <TrendingUp className="w-4 h-4" />
                                  </div>
                                  <div>
                                    <p className="font-semibold text-dark-900 text-sm leading-snug">{tx.title}</p>
                                    <div className="flex items-center gap-2 mt-0.5">
                                      <span className={`text-[11px] font-semibold ${
                                        tx.status === "Released" 
                                          ? "text-emerald-600" 
                                          : isPending 
                                          ? "text-amber-600" 
                                          : "text-blue-600"
                                      }`}>
                                        {tx.status}
                                      </span>
                                      {isPending && timeLeft && (
                                        <span className="inline-flex items-center gap-1 text-[10px] font-medium text-amber-700 bg-amber-500/15 border border-amber-500/25 px-2 py-0.5 rounded-full">
                                          <Clock className="w-2.5 h-2.5 text-amber-600 animate-pulse" />
                                          {timeLeft}
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                </div>
                                <span className="font-bold text-sm font-mono text-dark-900">{tx.amount}</span>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                    <Link href="/dashboard/guide/earnings" className="block text-center text-sm text-primary font-medium mt-4 hover:underline">
                      View earnings →
                    </Link>
                  </div>
                </div>

                {/* Earnings Chart */}
                <div className="card p-6">
                  <h3 className="font-display font-semibold text-dark-900 mb-4">Monthly Earnings</h3>
                  <div className="h-64 flex items-center justify-center bg-dark-50 rounded-xl border border-dark-100">
                    <div className="text-center">
                      <BarChart3 className="w-10 h-10 text-dark-300 mx-auto mb-2" />
                      <p className="text-dark-500 text-sm">Monthly chart will update dynamically based on completed bookings</p>
                      <p className="text-xs text-dark-400 mt-1">Lifetime total: ${stats.totalEarnings.toFixed(2)} USD</p>
                    </div>
                  </div>
                </div>
              </>
            )}
          </>
        )}

        {activeTab === "inbox" && <Inbox />}
        {activeTab === "leaderboard" && <Leaderboard />}
      </div>
    </DashboardLayout>
  );
}

function StatCard({
  title,
  value,
  subtitle,
  change,
  positive,
  icon: Icon,
  color,
}: {
  title: string;
  value: string;
  subtitle: string;
  change: string;
  positive: boolean;
  icon: any;
  color: string;
}) {
  return (
    <div className="card p-5">
      <div className="flex items-center justify-between mb-3">
        <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${color}`}>
          <Icon className="w-5 h-5" />
        </div>
        <span className={`text-xs font-medium ${positive ? "text-secondary" : "text-dark-400"}`}>
          {change}
        </span>
      </div>
      <p className="text-2xl font-bold text-dark-900">{value}</p>
      <p className="text-xs text-dark-400 mt-1">{subtitle}</p>
      <p className="text-sm text-dark-500 mt-0.5">{title}</p>
    </div>
  );
}
