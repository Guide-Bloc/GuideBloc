"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { Calendar, CheckCircle, XCircle, Clock, Eye, X, Star, Loader2, ShieldCheck, QrCode, MapPin } from "lucide-react";
import toast from "react-hot-toast";
import DotsLoader from "@/components/ui/DotsLoader";
import { useSession } from "next-auth/react";
import TourVerificationModal from "@/components/verification/TourVerificationModal";
import GuideQRModal from "@/components/verification/GuideQRModal";
import GuideScheduleCalendar from "@/components/bookings/GuideScheduleCalendar";

const statusColors: Record<string, string> = {
  PENDING: "bg-yellow-500/10 text-yellow-600",
  AWAITING_PAYMENT: "bg-orange-500/10 text-orange-600",
  CONFIRMED: "bg-blue-500/10 text-blue-600",
  IN_PROGRESS: "bg-emerald-500/15 text-emerald-700 border border-emerald-500/30",
  COMPLETED: "bg-green-500/10 text-green-600",
  CANCELLED: "bg-red-500/10 text-red-600",
  DISPUTED: "bg-purple-500/10 text-purple-600",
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

export default function GuideBookingsPage() {
  const [bookings, setBookings] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<"list" | "calendar">("list");
  const [verificationBookingModal, setVerificationBookingModal] = useState<any | null>(null);
  const [qrHandshakeBooking, setQrHandshakeBooking] = useState<any | null>(null);
  const { data: session } = useSession();
  const router = useRouter();

  // Double Review system states
  const [reviewBooking, setReviewBooking] = useState<any | null>(null);
  const [touristRating, setTouristRating] = useState(5);
  const [touristComment, setTouristComment] = useState("");
  const [platformRating, setPlatformRating] = useState(5);
  const [platformComment, setPlatformComment] = useState("");
  const [submittingReview, setSubmittingReview] = useState(false);

  useEffect(() => {
    if (session?.user) {
      fetchBookings();
    }
  }, [session]);

  const fetchBookings = async () => {
    try {
      const res = await fetch("/api/bookings?role=guide");
      if (res.ok) {
        const data = await res.json();
        setBookings(data);
      }
    } catch (err) {
      console.error(err);
      toast.error("Failed to load bookings");
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateStatus = async (bookingId: string, newStatus: string) => {
    try {
      const res = await fetch(`/api/bookings/${bookingId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });
      if (res.ok) {
        toast.success(`Booking status updated to ${newStatus}`);
        fetchBookings();
      } else {
        toast.error("Failed to update booking status");
      }
    } catch {
      toast.error("Something went wrong");
    }
  };

  const handleSubmitReviews = async (bookingId: string) => {
    setSubmittingReview(true);
    try {
      const res = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bookingId,
          rating: touristRating,
          comment: touristComment,
          platformRating,
          platformComment,
        }),
      });

      if (res.ok) {
        toast.success("Reviews submitted successfully!");
        setReviewBooking(null);
        setTouristRating(5);
        setTouristComment("");
        setPlatformRating(5);
        setPlatformComment("");
        fetchBookings();
      } else {
        const err = await res.json();
        toast.error(err.message || "Failed to submit reviews");
      }
    } catch (err) {
      console.error(err);
      toast.error("Failed to submit reviews");
    } finally {
      setSubmittingReview(false);
    }
  };

  const pendingCount = bookings.filter((b) => b.status === "PENDING").length;
  const confirmedCount = bookings.filter((b) => b.status === "CONFIRMED" || b.status === "PAID").length;
  const completedCount = bookings.filter((b) => b.status === "COMPLETED").length;
  
  // Calculate total earnings from completed / paid bookings
  const totalRevenue = bookings
    .filter((b) => b.status === "COMPLETED" || b.status === "PAID" || b.status === "CONFIRMED")
    .reduce((sum, b) => sum + (b.guide_price || (b.totalPriceUSD * 0.90)), 0);

  const unreviewedCompletedBooking = bookings.find(
    (b) => b.status === "COMPLETED" && !b.reviews?.some((r: any) => r.reviewerId === (session?.user as any)?.id)
  );
  const activeReviewBooking = reviewBooking || unreviewedCompletedBooking;
  const isReviewMandatory = !!unreviewedCompletedBooking;

  return (
    <DashboardLayout role="guide">
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-dark-900">Bookings</h1>
            <p className="text-dark-500">Manage incoming booking requests &amp; your tour schedule</p>
          </div>
          <div className="inline-flex items-center p-1 rounded-xl bg-slate-100 border border-slate-200">
            <button
              type="button"
              onClick={() => setViewMode("list")}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                viewMode === "list"
                  ? "bg-white text-blue-700 shadow-xs"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              List View
            </button>
            <button
              type="button"
              onClick={() => setViewMode("calendar")}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer inline-flex items-center gap-1.5 ${
                viewMode === "calendar"
                  ? "bg-white text-blue-700 shadow-xs"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              <Calendar className="w-3.5 h-3.5" />
              Schedule
            </button>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: "Pending Requests", count: pendingCount, color: "bg-yellow-500" },
            { label: "Confirmed Tours", count: confirmedCount, color: "bg-blue-500" },
            { label: "Completed Tours", count: completedCount, color: "bg-green-500" },
            { label: "Total Completed Revenue", count: `$${totalRevenue.toFixed(2)} USD`, color: "bg-secondary" },
          ].map((stat) => (
            <div key={stat.label} className="card p-4">
              <div className={`w-2 h-2 rounded-full ${stat.color} mb-2`} />
              <p className="text-xl font-bold text-dark-900">{stat.count}</p>
              <p className="text-xs text-dark-400">{stat.label}</p>
            </div>
          ))}
        </div>

        {/* Bookings Schedule Calendar OR List Table */}
        {viewMode === "calendar" ? (
          <GuideScheduleCalendar bookings={bookings} />
        ) : (
        <div className="card overflow-hidden">
          {loading ? (
            <div className="flex flex-col items-center justify-center p-12 space-y-3">
              <DotsLoader size="lg" />
              <span className="text-xs font-semibold text-slate-500 dark:text-dark-300">Loading bookings...</span>
            </div>
          ) : bookings.length === 0 ? (
            <div className="p-8 text-center text-dark-500">No bookings found.</div>
          ) : (
            <div className="divide-y divide-dark-100">
              {bookings.map((b) => {
                const totalClient = Number(b.totalPriceUSD || 0);
                const totalGuide =
                  b.guide_price != null
                    ? Number(b.guide_price) * Number(b.groupSize || 1)
                    : Math.round((totalClient / 1.1) * 100) / 100;

                return (
                  <div
                    key={b.id}
                    onClick={() => router.push(`/dashboard/guide/bookings/${b.id}`)}
                    className="p-5 sm:px-6 hover:bg-blue-50/40 transition-colors cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-4 group"
                  >
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-bold text-dark-900 text-base group-hover:text-primary transition-colors truncate">
                          {b.gig?.title}
                        </h3>
                        <span
                          className={`badge text-[11px] font-bold inline-flex items-center gap-1 ${
                            statusColors[b.status] || "bg-dark-100"
                          }`}
                        >
                          {b.status === "IN_PROGRESS" && (
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping" />
                          )}
                          {b.status === "IN_PROGRESS"
                            ? "Tour In Progress"
                            : b.status.replace("_", " ")}
                        </span>
                        {b.status === "PENDING" && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-700 bg-amber-500/10 border border-amber-500/20 px-2 py-0.5 rounded-md">
                            <Clock className="w-2.5 h-2.5 text-amber-600" />
                            {formatRemainingTime(b.expiresAt, b.createdAt)}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-dark-500">
                        <span>
                          Tourist: <strong className="text-dark-700">{b.tourist?.name}</strong>
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5 text-dark-400" />
                          {new Date(b.bookingDate).toLocaleDateString("en-US", {
                            year: "numeric",
                            month: "short",
                            day: "numeric",
                          })}
                        </span>
                        <span>
                          {b.groupSize} {b.groupSize === 1 ? "Guest" : "Guests"}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-4 flex-shrink-0">
                      <div className="text-left sm:text-right">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-dark-400">
                          Earnings
                        </p>
                        <p className="font-mono font-black text-emerald-600 text-sm">
                          ${totalGuide.toFixed(2)} USD
                        </p>
                      </div>
                      <span className="px-3.5 py-2 rounded-xl bg-dark-50 group-hover:bg-primary group-hover:text-white text-dark-700 text-xs font-bold transition-colors whitespace-nowrap">
                        Open Details →
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
        )}
      </div>

      {/* Double Review Modal */}
      {activeReviewBooking && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="relative w-full max-w-lg bg-white rounded-3xl overflow-hidden shadow-2xl border border-dark-100 animate-in zoom-in duration-200 my-8">
            {!isReviewMandatory && (
              <button 
                onClick={() => setReviewBooking(null)}
                className="absolute top-4 right-4 text-dark-400 hover:text-dark-900 p-2 hover:bg-dark-50 rounded-full transition-colors z-20 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            )}
            
            <div className="p-6 border-b border-dark-100 bg-dark-50/50">
              <h2 className="text-xl font-bold text-dark-900">Leave Your Feedback</h2>
              <p className="text-xs text-dark-500 mt-1">Help us improve by reviewing both the Tourist and your GuideBloc. platform experience.</p>
            </div>

            <form 
              onSubmit={(e) => {
                e.preventDefault();
                handleSubmitReviews(activeReviewBooking.id);
              }} 
              className="p-6 space-y-6 max-h-[70vh] overflow-y-auto"
            >
              
              {/* Section 1: Review for Tourist */}
              <div className="space-y-4">
                <h3 className="text-sm font-bold text-primary uppercase tracking-wider">1. Review for Tourist ({activeReviewBooking.tourist?.name || "Customer"})</h3>
                
                {/* Rating selection */}
                <div>
                  <label className="block text-xs font-bold text-dark-600 uppercase mb-2">Tourist Rating</label>
                  <div className="flex items-center gap-1.5">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        type="button"
                        key={star}
                        onClick={() => setTouristRating(star)}
                        className="p-1 hover:scale-115 transition-transform cursor-pointer"
                      >
                        <Star 
                          className={`w-8 h-8 ${star <= touristRating ? "fill-accent text-accent" : "text-dark-200"}`} 
                        />
                      </button>
                    ))}
                  </div>
                </div>

                {/* Comment */}
                <div>
                  <label className="block text-xs font-bold text-dark-600 uppercase mb-1.5">Review Comment</label>
                  <textarea
                    value={touristComment}
                    onChange={(e) => setTouristComment(e.target.value)}
                    rows={3}
                    placeholder="Share your experience guiding this tourist (punctuality, communication, behavior)..."
                    className="w-full bg-dark-50 border border-dark-200 rounded-xl p-3 text-sm focus:border-primary outline-none resize-none"
                    required
                  />
                </div>
              </div>

              <div className="border-t border-dark-100 pt-6 space-y-4">
                {/* Section 2: Review for GuideBloc. */}
                <h3 className="text-sm font-bold text-secondary uppercase tracking-wider">2. Review for GuideBloc. Platform</h3>
                
                {/* Platform Rating */}
                <div>
                  <label className="block text-xs font-bold text-dark-600 uppercase mb-2">Platform Rating</label>
                  <div className="flex items-center gap-1.5">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        type="button"
                        key={star}
                        onClick={() => setPlatformRating(star)}
                        className="p-1 hover:scale-115 transition-transform cursor-pointer"
                      >
                        <Star 
                          className={`w-8 h-8 ${star <= platformRating ? "fill-secondary text-secondary" : "text-dark-200"}`} 
                        />
                      </button>
                    ))}
                  </div>
                </div>

                {/* Platform Comment */}
                <div>
                  <label className="block text-xs font-bold text-dark-600 uppercase mb-1.5">Platform Feedback Comment</label>
                  <textarea
                    value={platformComment}
                    onChange={(e) => setPlatformComment(e.target.value)}
                    rows={3}
                    placeholder="Tell us what you think of GuideBloc. (escrow system, payouts, guide tools, layout)..."
                    className="w-full bg-dark-50 border border-dark-200 rounded-xl p-3 text-sm focus:border-primary outline-none resize-none"
                    required
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submittingReview}
                className="btn-primary w-full py-3.5 text-sm font-bold flex items-center justify-center gap-2 cursor-pointer mt-4"
              >
                {submittingReview ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" /> Submitting...
                  </>
                ) : (
                  "Submit Both Reviews"
                )}
              </button>
            </form>
          </div>
        </div>
      )}



      {/* Dynamic QR Code Mutual Handshake Modal */}
      {qrHandshakeBooking && (
        <GuideQRModal
          isOpen={!!qrHandshakeBooking}
          booking={qrHandshakeBooking}
          onClose={() => setQrHandshakeBooking(null)}
          onSuccess={() => {
            fetchBookings();
            toast.success("Tour Verified & Escrow Payout Released Successfully!");
          }}
        />
      )}

      {/* 3-Step Safe Verification Protocol Modal (QR + GPS + Mutual Confirm) */}
      {verificationBookingModal && (
        <TourVerificationModal
          booking={verificationBookingModal}
          userRole="GUIDE"
          onClose={() => setVerificationBookingModal(null)}
          onSuccess={() => {
            fetchBookings();
            toast.success("Tour Verified & Escrow Payout Released Successfully!");
          }}
        />
      )}
    </DashboardLayout>
  );
}
