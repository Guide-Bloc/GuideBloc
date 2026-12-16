"use client";

import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import DashboardLayout from "@/components/layout/DashboardLayout";
import Link from "next/link";
import {
  PlusCircle,
  Eye,
  Rocket,
  Loader2,
  Award,
  Trash2,
  Pencil,
  X,
  ShieldCheck,
  AlertCircle,
} from "lucide-react";
import PaymentModal from "@/components/payment/PaymentModal";
import toast from "react-hot-toast";
import { CONFIG } from "@/lib/config";

const BOOST_PRICE = CONFIG.FEATURED_GIG_PRICE; // $1

export default function GuideGigsPage() {
  const { data: session } = useSession();
  const [gigs, setGigs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Boost modal state
  const [boostDurationGig, setBoostDurationGig] = useState<{ id: string; title: string } | null>(null);
  const [boostDays, setBoostDays] = useState<number>(7);
  const [boostTargetGig, setBoostTargetGig] = useState<{ id: string; title: string } | null>(null);
  const [activatingBoost, setActivatingBoost] = useState(false);

  // Delete confirm state
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deactivating, setDeactivating] = useState(false);

  useEffect(() => {
    if (session?.user) {
      fetchGigs();
    }
  }, [session]);

  const fetchGigs = async () => {
    try {
      const user = session?.user as any;
      const res = await fetch(`/api/gigs?guideId=${user.id}`);
      if (res.ok) {
        const data = await res.json();
        setGigs((data.gigs || []).filter((g: any) => g.isActive));
      }
    } catch (err) {
      console.error(err);
      toast.error("Failed to load gigs");
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTargetId) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      const res = await fetch(`/api/gigs/${deleteTargetId}`, { method: "DELETE" });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        if (data.softDeleted) {
          toast.success(
            data.message || "Gig deactivated. Historical bookings and audit logs are preserved.",
            { duration: 7000 }
          );
        } else {
          toast.success(data.message || "Gig permanently deleted.");
        }
        setDeleteTargetId(null);
        setDeleteError(null);
        fetchGigs();
      } else {
        const msg =
          data.message ||
          "Cannot delete gig with active bookings or locked escrow funds.";
        setDeleteError(msg);
        toast.error(msg, { duration: 7000 });
      }
    } catch (err) {
      console.error(err);
      const msg = "Error deleting gig. Please try again.";
      setDeleteError(msg);
      toast.error(msg);
    } finally {
      setDeleting(false);
    }
  };

  const handleDeactivateGig = async () => {
    if (!deleteTargetId) return;
    setDeactivating(true);
    try {
      const res = await fetch(`/api/gigs/${deleteTargetId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: false }),
      });
      if (res.ok) {
        toast.success(
          "Gig deactivated and hidden from Explore. Existing bookings remain active.",
          { duration: 6000 }
        );
        setDeleteTargetId(null);
        setDeleteError(null);
        fetchGigs();
      } else {
        const data = await res.json().catch(() => ({}));
        toast.error(data.message || "Failed to deactivate gig");
      }
    } catch (err) {
      console.error(err);
      toast.error("Error deactivating gig");
    } finally {
      setDeactivating(false);
    }
  };

  // Called by PaymentModal once on-chain tx confirmed
  const handleBoostPaymentConfirmed = async (txHash: string, network: string) => {
    if (!boostTargetGig) return;
    setActivatingBoost(true);

    try {
      const res = await fetch("/api/monetization/boost", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          gigId: boostTargetGig.id,
          txHash,
          network,
          durationDays: boostDays,
        }),
      });

      if (res.ok) {
        toast.success(
          `Gig boosted to Featured for ${boostDays} ${boostDays === 1 ? "day" : "days"}! Confirmation sent to your Gmail.`
        );
        setBoostTargetGig(null);
        fetchGigs();
      } else {
        const err = await res.json();
        toast.error(err.message || "Failed to activate boost on backend");
      }
    } catch (e) {
      toast.error("Network error activating boost");
    } finally {
      setActivatingBoost(false);
    }
  };

  return (
    <DashboardLayout role="guide">
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-dark-900">My Gigs</h1>
            <p className="text-dark-500">Manage your tour listings and ranking boosts</p>
          </div>
          <Link href="/dashboard/guide/gigs/create" className="btn-primary flex items-center gap-2">
            <PlusCircle className="w-4 h-4" /> Create Gig
          </Link>
        </div>

        <div className="card overflow-hidden">
          {loading ? (
            <div className="p-8 text-center text-dark-500">Loading gigs...</div>
          ) : gigs.length === 0 ? (
            <div className="p-8 text-center text-dark-500">
              No active gigs yet.{" "}
              <Link href="/dashboard/guide/gigs/create" className="text-primary font-medium hover:underline">
                Create one now
              </Link>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-dark-50 border-b border-dark-200">
                  <tr>
                    <th className="text-left text-xs font-medium text-dark-500 px-6 py-3">Tour</th>
                    <th className="text-left text-xs font-medium text-dark-500 px-6 py-3">Category</th>
                    <th className="text-left text-xs font-medium text-dark-500 px-6 py-3">Your Earnings</th>
                    <th className="text-left text-xs font-medium text-dark-500 px-6 py-3">Tourist Price</th>
                    <th className="text-left text-xs font-medium text-dark-500 px-6 py-3">Score</th>
                    <th className="text-left text-xs font-medium text-dark-500 px-6 py-3">Boost Status</th>
                    <th className="text-left text-xs font-medium text-dark-500 px-6 py-3">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-dark-100">
                  {gigs.map((gig) => {
                    const isFeatured = gig.featured_until
                      ? new Date(gig.featured_until) > new Date()
                      : false;
                    const featuredExpiry = gig.featured_until
                      ? new Date(gig.featured_until).toLocaleDateString("en-US", {
                          month: "short",
                          day: "numeric",
                        })
                      : null;

                    return (
                      <tr key={gig.id} className="hover:bg-dark-50/50">
                        <td className="px-6 py-4">
                          <p className="font-medium text-dark-900 text-sm">{gig.title}</p>
                          <p className="text-xs text-dark-400 mt-0.5">
                            {gig.location}, {gig.country}
                          </p>
                        </td>
                        <td className="px-6 py-4">
                          <span className="badge badge-primary text-xs capitalize">
                            {gig.category}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-sm font-semibold text-secondary">
                          {(gig.guide_price || gig.priceUSD * 0.9).toFixed(2)} USDC
                        </td>
                        <td className="px-6 py-4 text-sm font-semibold text-dark-800">
                          {(gig.client_price || gig.priceUSD).toFixed(2)} USDC
                        </td>
                        <td className="px-6 py-4 text-sm text-dark-500">
                          {(gig.ranking_score || 0).toFixed(1)} pts
                        </td>
                        <td className="px-6 py-4 text-sm">
                          {isFeatured ? (
                            <span className="inline-flex items-center gap-1.5 bg-purple-500/10 text-purple-600 px-2.5 py-1 rounded-lg text-xs font-semibold">
                              <Award className="w-3.5 h-3.5" />
                              Featured — until {featuredExpiry}
                            </span>
                          ) : (
                            <span className="text-dark-400 text-xs">Not featured</span>
                          )}
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-1.5">
                            <Link
                              href={`/gigs/${gig.id}`}
                              className="btn-ghost text-xs p-1.5"
                              title="View Gig"
                            >
                              <Eye className="w-4 h-4" />
                            </Link>
                            <Link
                              href={`/dashboard/guide/gigs/create?edit=${gig.id}`}
                              className="btn-ghost text-xs p-1.5 text-primary hover:bg-primary/10 rounded-lg"
                              title="Edit Gig"
                            >
                              <Pencil className="w-4 h-4" />
                            </Link>
                            <button
                              onClick={() => {
                                setDeleteError(null);
                                setDeleteTargetId(gig.id);
                              }}
                              className="btn-ghost text-xs p-1.5 text-danger hover:bg-danger/10 rounded-lg cursor-pointer"
                              title="Delete Gig"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                            {!isFeatured && (
                              <button
                                onClick={() => {
                                  setBoostDays(7);
                                  setBoostDurationGig({ id: gig.id, title: gig.title });
                                }}
                                className="btn-ghost text-xs px-2.5 py-1.5 bg-purple-500/10 hover:bg-purple-600 text-purple-600 hover:text-white rounded-lg flex items-center gap-1.5 font-semibold transition-all cursor-pointer"
                                title={`Boost from $${BOOST_PRICE}/day USDC`}
                              >
                                <Rocket className="w-3.5 h-3.5" />
                                Boost
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Boost info row */}
        <div className="flex items-start gap-2 text-xs text-dark-400">
          <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
          <p>
            Boosting a gig costs <strong className="text-dark-600">${BOOST_PRICE} USDC/USDT per day</strong> and places
            it at the top of <strong className="text-dark-600">Explore</strong> with an exclusive animated blue featured frame.
          </p>
        </div>
      </div>

      {/* Delete Confirm Modal */}
      {deleteTargetId && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-dark-900/50 backdrop-blur-md p-4">
          <div className="bg-white rounded-2xl p-6 max-w-sm w-full shadow-2xl">
            <div className="flex items-start justify-between mb-4">
              <h3 className="font-bold text-dark-900">Delete Gig</h3>
              <button
                onClick={() => {
                  setDeleteTargetId(null);
                  setDeleteError(null);
                }}
                className="p-1 text-dark-400 hover:text-dark-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-sm text-dark-600 mb-4">
              If this gig has no bookings, it will be permanently deleted. If it has past bookings, it will be deactivated to preserve booking history and on-chain audit logs.
            </p>
            {deleteError && (
              <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 space-y-2">
                <p className="font-semibold leading-relaxed">{deleteError}</p>
                <button
                  type="button"
                  onClick={handleDeactivateGig}
                  disabled={deactivating}
                  className="w-full py-2 px-3 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs cursor-pointer disabled:opacity-60 flex items-center justify-center gap-1.5"
                >
                  {deactivating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
                  Deactivate Gig Instead (Stop New Bookings)
                </button>
              </div>
            )}
            <div className="flex gap-3">
              <button
                onClick={() => {
                  setDeleteTargetId(null);
                  setDeleteError(null);
                }}
                className="flex-1 py-2.5 border border-dark-200 rounded-xl text-sm font-semibold text-dark-700 hover:bg-dark-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleDelete}
                disabled={deleting || deactivating}
                className="flex-1 py-2.5 bg-danger text-white rounded-xl text-sm font-semibold hover:bg-red-700 disabled:opacity-60 cursor-pointer flex items-center justify-center gap-2"
              >
                {deleting ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Boost activating overlay */}
      {activatingBoost && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-dark-900/60 backdrop-blur-md">
          <div className="bg-white rounded-2xl p-6 max-w-xs w-full text-center shadow-2xl">
            <Loader2 className="w-8 h-8 animate-spin text-primary mx-auto mb-3" />
            <p className="font-semibold text-dark-900 text-sm">Activating boost...</p>
            <p className="text-xs text-dark-400 mt-1">Recording on backend &amp; sending email receipt</p>
          </div>
        </div>
      )}

      {/* Boost Duration Picker Modal ($1/day) */}
      {boostDurationGig && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-dark-950/75 backdrop-blur-md p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 space-y-5 shadow-2xl border border-dark-100 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 text-[10px] font-bold uppercase tracking-wider mb-1">
                  <Rocket className="w-3 h-3" /> Exclusive Featured Boost
                </span>
                <h3 className="font-bold text-dark-900 text-lg leading-snug">
                  Choose Boost Duration
                </h3>
                <p className="text-xs text-dark-500 mt-0.5 truncate max-w-[280px]">
                  {boostDurationGig.title}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBoostDurationGig(null)}
                className="p-1.5 rounded-full hover:bg-dark-100 text-dark-400 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Quick Presets */}
            <div className="space-y-2">
              <label className="block text-xs font-bold text-dark-700">
                Select Duration ($1.00 / day)
              </label>
              <div className="grid grid-cols-5 gap-2">
                {[1, 3, 7, 14, 30].map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setBoostDays(d)}
                    className={`py-2 px-1 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                      boostDays === d
                        ? "bg-blue-600 text-white border-blue-600 shadow-sm"
                        : "bg-dark-50 text-dark-700 border-dark-200 hover:border-blue-400"
                    }`}
                  >
                    {d}d
                    <span className={`block text-[10px] font-mono ${boostDays === d ? "text-blue-100" : "text-dark-400"}`}>
                      ${d * BOOST_PRICE}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* Custom Day Stepper */}
            <div className="flex items-center justify-between bg-dark-50 border border-dark-200 rounded-2xl p-3">
              <div>
                <p className="text-xs font-bold text-dark-800">Custom Days</p>
                <p className="text-[11px] text-dark-400">$1.00 USDC/USDT per day</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setBoostDays((prev) => Math.max(1, prev - 1))}
                  className="w-8 h-8 rounded-lg bg-white border border-dark-200 font-bold text-dark-700 hover:border-primary cursor-pointer"
                >
                  -
                </button>
                <input
                  type="number"
                  min={1}
                  max={365}
                  value={boostDays}
                  onChange={(e) =>
                    setBoostDays(Math.max(1, Math.min(365, Math.floor(Number(e.target.value) || 1))))
                  }
                  className="w-14 text-center font-mono font-bold text-sm py-1 bg-white border border-dark-200 rounded-lg outline-none focus:border-primary"
                />
                <button
                  type="button"
                  onClick={() => setBoostDays((prev) => Math.min(365, prev + 1))}
                  className="w-8 h-8 rounded-lg bg-white border border-dark-200 font-bold text-dark-700 hover:border-primary cursor-pointer"
                >
                  +
                </button>
              </div>
            </div>

            {/* Total Summary */}
            <div className="p-4 rounded-2xl bg-blue-50/70 border border-blue-200 flex items-center justify-between">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-blue-700">
                  Total Boost Cost ({boostDays} {boostDays === 1 ? "Day" : "Days"})
                </p>
                <p className="text-xs text-blue-900 mt-0.5">
                  Top of Explore + Rotating Blue Frame + Gmail Receipt
                </p>
              </div>
              <span className="font-mono font-black text-xl text-blue-700">
                ${(boostDays * BOOST_PRICE).toFixed(2)}
              </span>
            </div>

            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setBoostDurationGig(null)}
                className="flex-1 py-2.5 rounded-xl border border-dark-200 text-xs font-bold text-dark-700 hover:bg-dark-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = boostDurationGig;
                  setBoostDurationGig(null);
                  setBoostTargetGig(target);
                }}
                className="flex-1 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer shadow-md shadow-blue-600/20"
              >
                Pay ${(boostDays * BOOST_PRICE).toFixed(2)} &rarr;
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Boost Payment Modal */}
      {boostTargetGig && !activatingBoost && (
        <PaymentModal
          isOpen={true}
          onClose={() => setBoostTargetGig(null)}
          amount={boostDays * BOOST_PRICE}
          token="USDC"
          paymentMode="treasury"
          gigTitle={`Gig Boost (${boostDays}d) — ${boostTargetGig.title}`}
          bookingDate={new Date().toISOString().slice(0, 10)}
          bookingId={`BOOST_${boostTargetGig.id.slice(-6)}`}
          onConfirm={handleBoostPaymentConfirmed}
        />
      )}
    </DashboardLayout>
  );
}
