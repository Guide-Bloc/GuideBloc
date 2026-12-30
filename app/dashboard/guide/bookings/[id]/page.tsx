"use client";

import { useEffect, useState, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import DashboardLayout from "@/components/layout/DashboardLayout";
import {
  ArrowLeft,
  Calendar,
  CheckCircle,
  XCircle,
  Clock,
  MapPin,
  QrCode,
  Users,
  ShieldCheck,
  ExternalLink,
  Loader2,
  User,
  Coins,
  AlertTriangle,
} from "lucide-react";
import toast from "react-hot-toast";
import DotsLoader from "@/components/ui/DotsLoader";
import { useSession } from "next-auth/react";
import GuideQRModal from "@/components/verification/GuideQRModal";
import SwipeToStartButton from "@/components/ui/SwipeToStartButton";
import RescheduleControls from "@/components/bookings/RescheduleControls";
import { getExplorerTxLink, getNetworkConfig } from "@/lib/crypto/networkConfig";

const statusColors: Record<string, string> = {
  PENDING: "bg-yellow-500/10 text-yellow-700 border border-yellow-500/20",
  AWAITING_PAYMENT: "bg-orange-500/10 text-orange-700 border border-orange-500/20",
  CONFIRMED: "bg-blue-500/10 text-blue-700 border border-blue-500/20",
  PAID: "bg-blue-500/10 text-blue-700 border border-blue-500/20",
  FUNDED: "bg-blue-500/10 text-blue-700 border border-blue-500/20",
  IN_PROGRESS: "bg-emerald-500/15 text-emerald-700 border border-emerald-500/30",
  COMPLETED: "bg-green-500/10 text-green-700 border border-green-500/20",
  CANCELLED: "bg-red-500/10 text-red-700 border border-red-500/20",
  DISPUTED: "bg-purple-500/10 text-purple-700 border border-purple-500/20",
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
  return hours > 0 ? `${hours}h ${mins}m left` : `${mins}m left`;
}

export default function GuideBookingDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { data: session } = useSession();
  const bookingId = String(params?.id || "");

  const [booking, setBooking] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [updatingStatus, setUpdatingStatus] = useState<string | null>(null);
  const [qrHandshakeBooking, setQrHandshakeBooking] = useState<any | null>(null);
  const [confirmCancel, setConfirmCancel] = useState(false);

  const fetchBooking = useCallback(async () => {
    try {
      const res = await fetch("/api/bookings?role=guide");
      if (res.ok) {
        const list = await res.json();
        const found = Array.isArray(list) ? list.find((b: any) => b.id === bookingId) : null;
        setBooking(found || null);
      } else {
        toast.error("Failed to load booking details");
      }
    } catch (err) {
      console.error(err);
      toast.error("Failed to load booking details");
    } finally {
      setLoading(false);
    }
  }, [bookingId]);

  useEffect(() => {
    if (session?.user && bookingId) {
      fetchBooking();
    }
  }, [session, bookingId, fetchBooking]);

  const handleUpdateStatus = async (newStatus: string) => {
    if (!booking) return;
    setUpdatingStatus(newStatus);
    try {
      const res = await fetch(`/api/bookings/${booking.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        toast.success(`Booking status updated to ${newStatus.replace("_", " ")}`);
        setConfirmCancel(false);
        fetchBooking();
      } else {
        toast.error(data.message || "Failed to update booking status");
      }
    } catch {
      toast.error("Something went wrong");
    } finally {
      setUpdatingStatus(null);
    }
  };

  if (loading) {
    return (
      <DashboardLayout role="guide">
        <div className="max-w-4xl mx-auto flex flex-col items-center justify-center py-24 space-y-3">
          <DotsLoader size="lg" />
          <span className="text-xs font-semibold text-dark-400">Loading booking details...</span>
        </div>
      </DashboardLayout>
    );
  }

  if (!booking) {
    return (
      <DashboardLayout role="guide">
        <div className="max-w-4xl mx-auto space-y-4 py-16 text-center">
          <p className="text-dark-600 font-semibold">Booking not found.</p>
          <Link href="/dashboard/guide/bookings" className="btn-primary px-5 py-2.5 text-sm inline-flex items-center gap-2">
            <ArrowLeft className="w-4 h-4" /> Back to Bookings
          </Link>
        </div>
      </DashboardLayout>
    );
  }

  const totalClient = Number(booking.totalPriceUSD || 0);
  const totalGuide =
    booking.guide_price != null
      ? Number(booking.guide_price) * Number(booking.groupSize || 1)
      : Math.round((totalClient / 1.1) * 100) / 100;
  const totalPlatform =
    booking.platform_fee != null
      ? Number(booking.platform_fee)
      : Math.round((totalClient - totalGuide) * 100) / 100;

  const isActiveEscrow = ["CONFIRMED", "FUNDED", "PAID", "IN_PROGRESS"].includes(booking.status);

  return (
    <DashboardLayout role="guide">
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Back link */}
        <Link
          href="/dashboard/guide/bookings"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-dark-500 hover:text-primary transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Bookings
        </Link>

        {/* Header Card */}
        <div className="card p-6 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider inline-flex items-center gap-1.5 ${
                    statusColors[booking.status] || "bg-dark-100 text-dark-700"
                  }`}
                >
                  {booking.status === "IN_PROGRESS" && (
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
                  )}
                  {booking.status === "IN_PROGRESS" ? "Tour In Progress" : booking.status.replace("_", " ")}
                </span>
                {booking.status === "PENDING" && (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700 bg-amber-500/10 border border-amber-500/20 px-2.5 py-1 rounded-full">
                    <Clock className="w-3 h-3 text-amber-600" />
                    {formatRemainingTime(booking.expiresAt, booking.createdAt)}
                  </span>
                )}
              </div>
              <h1 className="text-2xl font-black text-dark-900 font-display">
                {booking.gig?.title || "Tour Booking"}
              </h1>
              <p className="text-xs font-mono text-dark-400">Booking ID: {booking.id}</p>
            </div>

            <div className="text-left sm:text-right">
              <p className="text-[11px] font-bold uppercase tracking-wider text-dark-400">
                Expected Earnings
              </p>
              <p className="text-2xl font-black font-mono text-emerald-600">
                ${totalGuide.toFixed(2)} USD
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-4 border-t border-dark-100 text-sm">
            <div className="flex items-center gap-2.5 text-dark-700">
              <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center flex-shrink-0">
                <User className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase text-dark-400">Tourist</p>
                <p className="font-semibold text-dark-900 truncate">{booking.tourist?.name || "Traveler"}</p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 text-dark-700">
              <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center flex-shrink-0">
                <Calendar className="w-4 h-4" />
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase text-dark-400">Date &amp; Time</p>
                <p className="font-semibold text-dark-900">
                  {new Date(booking.bookingDate).toLocaleDateString("en-US", {
                    year: "numeric",
                    month: "short",
                    day: "numeric",
                  })}
                  {booking.endDate &&
                  new Date(booking.endDate).toDateString() !==
                    new Date(booking.bookingDate).toDateString()
                    ? ` – ${new Date(booking.endDate).toLocaleDateString("en-US", {
                        year: "numeric",
                        month: "short",
                        day: "numeric",
                      })}`
                    : ""}{" "}
                  · {booking.bookingTime || "09:00 AM"}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 text-dark-700">
              <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center flex-shrink-0">
                <Users className="w-4 h-4" />
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase text-dark-400">Guests</p>
                <p className="font-semibold text-dark-900">
                  {booking.groupSize} {booking.groupSize === 1 ? "Guest" : "Guests"}
                </p>
              </div>
            </div>
          </div>

          {Array.isArray(booking.selectedAddOns) && booking.selectedAddOns.length > 0 && (
            <div className="pt-4 border-t border-dark-100">
              <p className="text-[11px] font-bold uppercase tracking-wider text-blue-600 mb-2">
                Selected Checkout Add-Ons
              </p>
              <div className="flex flex-wrap gap-2">
                {booking.selectedAddOns.map((addon: any) => (
                  <span
                    key={addon.id || addon.name}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 border border-blue-200 text-xs font-bold text-blue-800"
                  >
                    <span>{addon.name}</span>
                    <span className="text-blue-600">+${Number(addon.totalUSD ?? addon.priceUSD ?? 0).toFixed(2)}</span>
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Actions Panel */}
        <div className="card p-6 space-y-4">
          <h2 className="font-bold text-dark-900 text-lg flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-primary" /> Booking Actions
          </h2>

          {booking.status === "PENDING" && (
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                disabled={Boolean(updatingStatus)}
                onClick={() => handleUpdateStatus("CONFIRMED")}
                className="btn-primary px-5 py-2.5 text-sm font-bold flex items-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {updatingStatus === "CONFIRMED" ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <CheckCircle className="w-4 h-4" />
                )}
                Agree &amp; Confirm Booking
              </button>
              <button
                type="button"
                disabled={Boolean(updatingStatus)}
                onClick={() => setConfirmCancel(true)}
                className="px-5 py-2.5 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-sm font-bold flex items-center gap-2 cursor-pointer disabled:opacity-60"
              >
                <XCircle className="w-4 h-4" />
                Decline / Cancel
              </button>
            </div>
          )}

          {isActiveEscrow && (
            <div className="space-y-4">
              {booking.status !== "IN_PROGRESS" && (
                <div className="p-4 rounded-2xl bg-gradient-to-r from-emerald-50/70 via-white to-sky-50/60 border border-emerald-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <p className="text-xs font-extrabold uppercase tracking-wider text-emerald-700">
                      Ready to Begin
                    </p>
                    <p className="text-xs text-slate-600">
                      Slide right once you have met the tourist at the Meeting Point.
                    </p>
                  </div>
                  <div className="shrink-0">
                    <SwipeToStartButton
                      label="Swipe to Start Tour"
                      loadingLabel="Starting Tour..."
                      loading={updatingStatus === "IN_PROGRESS"}
                      disabled={Boolean(updatingStatus)}
                      onConfirm={() => handleUpdateStatus("IN_PROGRESS")}
                    />
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => router.push(`/dashboard/meeting-point/${booking.id}`)}
                  className="p-3.5 rounded-2xl border border-slate-200 bg-white hover:border-blue-300 hover:bg-sky-50/50 text-left flex items-center gap-3 cursor-pointer transition-all group"
                >
                  <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-100 text-blue-600 flex items-center justify-center shrink-0 group-hover:bg-blue-600 group-hover:text-white transition-colors">
                    <MapPin className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-slate-900">Meeting Point &amp; Live Radar</p>
                    <p className="text-[11px] text-slate-500">Navigate &amp; check live arrival</p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setQrHandshakeBooking(booking)}
                  className="p-3.5 rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white text-left flex items-center gap-3 cursor-pointer shadow-sm transition-all"
                >
                  <div className="w-10 h-10 rounded-xl bg-white/15 border border-white/20 flex items-center justify-center shrink-0">
                    <QrCode className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-sm font-bold">Complete Tour (QR)</p>
                    <p className="text-[11px] text-blue-100">Confirm finish &amp; release payout</p>
                  </div>
                </button>

                {getNetworkConfig().networkKey !== "mainnet" && !booking.completionRequestedAt && (
                  <button
                    type="button"
                    disabled={Boolean(updatingStatus)}
                    onClick={async () => {
                      setUpdatingStatus("FINISH_REQUEST");
                      try {
                        const res = await fetch(`/api/bookings/${booking.id}/complete-request`, {
                          method: "POST",
                        });
                        const data = await res.json().catch(() => ({}));
                        if (!res.ok) throw new Error(data.message || "Failed to request completion");
                        toast.success("Tour finish requested! Waiting for Tourist approval.");
                        fetchBooking();
                      } catch (err: any) {
                        toast.error(err?.message || "Could not request completion");
                      } finally {
                        setUpdatingStatus(null);
                      }
                    }}
                    className="p-3.5 rounded-2xl border border-amber-200 bg-amber-50/80 hover:bg-amber-100/70 text-amber-950 text-left flex items-center gap-3 cursor-pointer transition-all disabled:opacity-60"
                  >
                    <div className="w-10 h-10 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0">
                      {updatingStatus === "FINISH_REQUEST" ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <ShieldCheck className="w-4 h-4" />
                      )}
                    </div>
                    <div>
                      <p className="text-sm font-bold">Finish Tour (Testnet)</p>
                      <p className="text-[11px] text-amber-700">Request completion approval</p>
                    </div>
                  </button>
                )}

                <RescheduleControls
                  booking={booking}
                  role="GUIDE"
                  onUpdated={fetchBooking}
                  variant="card"
                />
              </div>

              {booking.status !== "IN_PROGRESS" && (
                <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs text-slate-400 font-medium">
                    Need to cancel this reservation?
                  </span>
                  <button
                    type="button"
                    onClick={() => setConfirmCancel(true)}
                    className="px-3.5 py-2 rounded-xl border border-rose-200 text-rose-600 hover:bg-rose-50 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <XCircle className="w-3.5 h-3.5" /> Cancel Booking
                  </button>
                </div>
              )}

              {booking.completionRequestedAt && (
                <div className="inline-flex items-center gap-2 text-xs px-3 py-2 bg-amber-500/10 text-amber-800 border border-amber-500/20 rounded-xl font-semibold">
                  <Clock className="w-4 h-4 text-amber-600" />
                  QR Active — 24h auto-release countdown is running.
                </div>
              )}
            </div>
          )}

          {["COMPLETED", "CANCELLED", "DISPUTED"].includes(booking.status) && (
            <div className="flex flex-wrap items-center gap-3 text-sm text-dark-600">
              <span>This booking is currently marked as <strong>{booking.status}</strong>.</span>
              <Link
                href={`/verify?q=${encodeURIComponent(booking.txHash || booking.id)}`}
                target="_blank"
                className="inline-flex items-center gap-1.5 text-primary font-bold hover:underline"
              >
                Verify Payment Proof <ExternalLink className="w-3.5 h-3.5" />
              </Link>
            </div>
          )}
        </div>

        {/* Price Breakdown & Payment Proof */}
        <div className="card p-6 space-y-4">
          <h2 className="font-bold text-dark-900 text-lg flex items-center gap-2">
            <Coins className="w-5 h-5 text-blue-600" /> USD Price Breakdown
          </h2>
          <div className="space-y-2.5 text-sm">
            <div className="flex justify-between py-2 border-b border-dark-100">
              <span className="text-dark-500">Customer Paid (Total Escrow)</span>
              <span className="font-mono font-bold text-dark-900">${totalClient.toFixed(2)} USD</span>
            </div>
            <div className="flex justify-between py-2 border-b border-dark-100">
              <span className="text-dark-500">Platform Fee (+10% Service Fee)</span>
              <span className="font-mono font-semibold text-primary">${totalPlatform.toFixed(2)} USD</span>
            </div>
            <div className="flex justify-between py-2">
              <span className="font-bold text-dark-900">Your Net Payout (100% of Listed Price)</span>
              <span className="font-mono font-black text-emerald-600 text-base">
                ${totalGuide.toFixed(2)} USD
              </span>
            </div>
          </div>

          {booking.txHash && (
            <div className="pt-3 border-t border-dark-100 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-dark-400 font-semibold">Escrow Transaction Hash</span>
              <a
                href={getExplorerTxLink(booking.txHash)}
                target="_blank"
                rel="noopener noreferrer"
                className="font-mono text-primary hover:underline inline-flex items-center gap-1"
              >
                {booking.txHash.slice(0, 14)}...{booking.txHash.slice(-10)}
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          )}
        </div>
      </div>

      {/* Cancel Confirmation Modal (Guide penalty reminder) */}
      {confirmCancel && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl p-6 max-w-sm w-full shadow-2xl space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center flex-shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-dark-900">Cancel Booking as Guide?</h3>
                <p className="text-xs text-dark-600 mt-1 leading-relaxed">
                  The tourist will receive a <strong>100% full refund</strong> immediately. Guide-initiated cancellations deduct <strong>-50 XP</strong> and count toward the 3-cancellation limit.
                </p>
              </div>
            </div>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setConfirmCancel(false)}
                className="flex-1 py-2.5 border border-dark-200 rounded-xl text-xs font-bold text-dark-700 hover:bg-dark-50 cursor-pointer"
              >
                Keep Booking
              </button>
              <button
                type="button"
                disabled={updatingStatus === "CANCELLED"}
                onClick={() => handleUpdateStatus("CANCELLED")}
                className="flex-1 py-2.5 bg-danger text-white rounded-xl text-xs font-bold hover:bg-red-700 cursor-pointer disabled:opacity-60 flex items-center justify-center gap-1.5"
              >
                {updatingStatus === "CANCELLED" && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Confirm Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Guide Completion QR Modal */}
      {qrHandshakeBooking && (
        <GuideQRModal
          isOpen={Boolean(qrHandshakeBooking)}
          booking={qrHandshakeBooking}
          onClose={() => {
            setQrHandshakeBooking(null);
            fetchBooking();
          }}
          onSuccess={() => {
            setQrHandshakeBooking(null);
            fetchBooking();
          }}
        />
      )}
    </DashboardLayout>
  );
}
