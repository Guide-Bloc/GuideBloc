"use client";

import React, { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { 
  ShieldCheck, X, Loader2, CheckCircle2, Camera, Upload, Info, Check, ExternalLink, Image as ImageIcon, MapPin, Lock, Clock
} from "lucide-react";
import toast from "react-hot-toast";
import { motion } from "framer-motion";
import { getNetworkConfig, getExplorerTxLink } from "@/lib/crypto/networkConfig";
import { releaseToGuide } from "@/lib/crypto/payment";

interface TourVerificationModalProps {
  booking: any;
  userRole: "TOURIST" | "GUIDE";
  onClose: () => void;
  onSuccess: () => void;
}

export default function TourVerificationModal({
  booking,
  userRole,
  onClose,
  onSuccess,
}: TourVerificationModalProps) {
  const isGuide = userRole === "GUIDE";
  const [photoUrl, setPhotoUrl] = useState<string>(booking?.proofPhoto || "");
  const [isProcessing, setIsProcessing] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [confirmedTxHash, setConfirmedTxHash] = useState<string | null>(null);

  // Geofence & Time-Window Lock state
  const [geofenceStatus, setGeofenceStatus] = useState<"checking" | "verified" | "outside" | "denied" | "no_coords">("checking");
  const [distanceKm, setDistanceKm] = useState<number | null>(null);

  const gigLat = typeof booking?.gig?.lat === "number" ? booking.gig.lat : null;
  const gigLng = typeof booking?.gig?.lng === "number" ? booking.gig.lng : null;
  const hasGigCoords = gigLat !== null && gigLng !== null && Number.isFinite(gigLat) && Number.isFinite(gigLng);

  // Time-Window Lock: Tour must be IN_PROGRESS (started by Guide) or already completion-requested
  const isTourStarted = booking?.status === "IN_PROGRESS" || Boolean(booking?.startedAt) || Boolean(booking?.completionRequestedAt);
  const bookingDateObj = booking?.bookingDate ? new Date(booking.bookingDate) : null;
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const bookingDayStart = bookingDateObj ? new Date(bookingDateObj) : null;
  if (bookingDayStart) bookingDayStart.setHours(0, 0, 0, 0);
  const isTourDayReached = !bookingDayStart || todayStart.getTime() >= bookingDayStart.getTime();
  const isTimeWindowOpen = isTourStarted && isTourDayReached;

  const verifyGeofence = React.useCallback(() => {
    if (!hasGigCoords || booking?.meetSession?.proximityDetected) {
      setGeofenceStatus(booking?.meetSession?.proximityDetected ? "verified" : "no_coords");
      return;
    }
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGeofenceStatus("denied");
      return;
    }
    setGeofenceStatus("checking");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const R = 6371;
        const dLat = ((gigLat! - pos.coords.latitude) * Math.PI) / 180;
        const dLon = ((gigLng! - pos.coords.longitude) * Math.PI) / 180;
        const a =
          Math.sin(dLat / 2) ** 2 +
          Math.cos((pos.coords.latitude * Math.PI) / 180) *
            Math.cos((gigLat! * Math.PI) / 180) *
            Math.sin(dLon / 2) ** 2;
        const distKm = R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
        setDistanceKm(distKm);
        setGeofenceStatus(distKm <= 10 ? "verified" : "outside");
      },
      () => {
        setGeofenceStatus("denied");
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  }, [hasGigCoords, gigLat, gigLng, booking?.meetSession?.proximityDetected]);

  useEffect(() => {
    verifyGeofence();
  }, [verifyGeofence]);

  const isUploadLocked = !isTimeWindowOpen || geofenceStatus === "outside";

  // Financial calculations
  const totalPrice = Number(booking?.totalPriceUSD ?? booking?.amountUSD ?? 0);
  const guideEarnings = Number(
    booking?.guide_price ?? (totalPrice > 0 ? Math.round((totalPrice / 1.10) * 100) / 100 : 0)
  );
  const commission = Number(
    booking?.platform_fee ?? Math.max(0, Math.round((totalPrice - guideEarnings) * 100) / 100)
  );

  const tourTitle = booking?.tourName || booking?.gig?.title || "Tour Experience";

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      toast.error("File size must be less than 5MB");
      return;
    }

    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === "string") {
        setPhotoUrl(reader.result);
        toast.success("Proof photo attached successfully!");
      }
    };
    reader.readAsDataURL(file);
  };

  const handleAction = async () => {
    // Photo proof is optional per user specification (only needed for dispute evidence)
    setIsProcessing(true);

    if (isGuide) {
      // Guide flow: Submit tour completion with proof photo
      const toastId = toast.loading("Submitting tour completion with proof photo...");
      try {
        const res = await fetch("/api/bookings/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            bookingId: booking.id,
            action: "GUIDE_COMPLETE",
            proofPhoto: photoUrl || "TOUR_COMPLETED_BY_GUIDE",
          }),
        });

        if (!res.ok) {
          const errorData = await res.json().catch(() => ({}));
          throw new Error(errorData.message || "Failed to submit completion status");
        }

        setIsSuccess(true);
        toast.dismiss(toastId);
        toast.success("Tour marked as completed with proof! Awaiting tourist escrow release.");

        setTimeout(() => {
          onSuccess();
          onClose();
        }, 1200);
      } catch (err: any) {
        toast.dismiss(toastId);
        console.error("Guide completion error:", err);
        toast.error(err.message || "Failed to submit tour completion.");
      } finally {
        setIsProcessing(false);
      }
    } else {
      // Tourist flow: Sponsored on-chain escrow release (0 AVAX needed!)
      const toastId = toast.loading("Processing protected escrow release...");
      try {
        const res = await fetch("/api/bookings/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            bookingId: booking.id,
            action: "TOURIST_RELEASE",
            proofPhoto: photoUrl || booking?.proofPhoto,
          }),
        });

        if (!res.ok) {
          const errorData = await res.json().catch(() => ({}));
          throw new Error(errorData.message || "Failed to finalize escrow release records");
        }

        const data = await res.json();
        if (data.releaseHash) {
          setConfirmedTxHash(data.releaseHash);
        }

        setIsSuccess(true);
        toast.dismiss(toastId);
        toast.success(`Escrow released! $${guideEarnings.toFixed(2)} USD sent to Guide.`);

        setTimeout(() => {
          onSuccess();
          onClose();
        }, 1500);
      } catch (err: any) {
        toast.dismiss(toastId);
        console.error("Tourist release error:", err);
        toast.error(err.reason || err.message || "Failed to release escrow funds.");
      } finally {
        setIsProcessing(false);
      }
    }
  };

  const modalContent = (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 sm:p-6 bg-dark-950/70 backdrop-blur-sm">
      <motion.div 
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="relative w-full max-w-lg max-h-[90vh] overflow-y-auto bg-white border border-dark-100 rounded-3xl shadow-2xl p-5 sm:p-7 space-y-4 sm:space-y-5 text-dark-900"
      >
        {/* Close Button */}
        <button 
          onClick={onClose}
          className="absolute top-4 right-4 p-2 rounded-full bg-dark-50 border border-dark-200 text-dark-500 hover:text-dark-900 hover:bg-dark-100 transition-colors cursor-pointer z-10"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Header */}
        <div className="flex items-center gap-3 pr-10">
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-600 flex-shrink-0">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-dark-900">
              {isGuide ? "Tour Completion & Proof Upload" : "Confirm Tour & Release Escrow"}
            </h2>
            <p className="text-xs text-dark-500 mt-0.5">
              {isGuide 
                ? "Upload proof photo of the tour to complete experience and claim payout." 
                : "Verify tour proof photo and release escrow funds directly to your guide."}
            </p>
          </div>
        </div>

        {/* Financial Distribution Card */}
        <div className="bg-dark-50 border border-dark-200/80 p-4 rounded-2xl space-y-2.5">
          <div className="flex items-center justify-between text-xs text-dark-500 pb-2 border-b border-dark-200/60">
            <span>Tour Experience</span>
            <span className="font-bold text-dark-900 truncate max-w-[240px]">
              {tourTitle}
            </span>
          </div>

          <div className="flex items-center justify-between text-xs pb-2 border-b border-dark-200/60">
            <span className="text-dark-500">Blockchain Network</span>
            <span className="font-bold text-emerald-700">
              {getNetworkConfig().badgeLabel}
            </span>
          </div>

          <div className="flex items-center justify-between text-xs">
            <span className="text-dark-500">Total Locked in Escrow</span>
            <span className="font-mono font-bold text-dark-900">${totalPrice.toFixed(2)} USD</span>
          </div>

          <div className="flex items-center justify-between text-xs">
            <span className="text-emerald-700 font-bold">Guide Net Earnings (100% Net)</span>
            <span className="font-mono font-bold text-emerald-700">+${guideEarnings.toFixed(2)} USD</span>
          </div>

          <div className="flex items-center justify-between text-xs">
            <span className="text-blue-600 font-bold">Platform Fee (10%)</span>
            <span className="font-mono font-bold text-blue-600">+${commission.toFixed(2)} USD</span>
          </div>
        </div>

        {/* Geofence & Time-Window Lock Proof Photo Section */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold text-dark-800 uppercase tracking-wider flex items-center gap-1.5">
              <Camera className="w-3.5 h-3.5 text-primary" />
              Proof of Tour Photo
            </label>
            <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full flex items-center gap-1">
              <MapPin className="w-3 h-3" /> Geofence + Time Lock
            </span>
          </div>

          {/* Lock Status Indicators */}
          <div className="grid grid-cols-2 gap-2 text-[11px]">
            <div className={`p-2.5 rounded-xl border flex items-center gap-2 ${
              isTimeWindowOpen
                ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                : "bg-amber-50 border-amber-200 text-amber-800"
            }`}>
              {isTimeWindowOpen ? <Clock className="w-3.5 h-3.5 flex-shrink-0" /> : <Lock className="w-3.5 h-3.5 flex-shrink-0" />}
              <span className="font-semibold leading-tight">
                {!isTourStarted
                  ? "Waiting for Guide to Start Tour"
                  : !isTourDayReached
                  ? "Unlocks on scheduled tour date"
                  : "Tour In Progress (Unlocked)"}
              </span>
            </div>

            <div className={`p-2.5 rounded-xl border flex items-center justify-between gap-1.5 ${
              geofenceStatus === "verified" || geofenceStatus === "no_coords"
                ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                : geofenceStatus === "outside"
                ? "bg-rose-50 border-rose-200 text-rose-800"
                : "bg-slate-50 border-slate-200 text-slate-700"
            }`}>
              <div className="flex items-center gap-1.5 min-w-0">
                <MapPin className="w-3.5 h-3.5 flex-shrink-0" />
                <span className="font-semibold truncate">
                  {geofenceStatus === "checking"
                    ? "Checking GPS..."
                    : geofenceStatus === "verified"
                    ? "GPS Area Verified"
                    : geofenceStatus === "no_coords"
                    ? "Area Check Ready"
                    : geofenceStatus === "outside"
                    ? `Outside (${distanceKm?.toFixed(1)} km)`
                    : "GPS Permission Needed"}
                </span>
              </div>
              {(geofenceStatus === "outside" || geofenceStatus === "denied") && (
                <button
                  type="button"
                  onClick={verifyGeofence}
                  className="text-[10px] font-bold underline flex-shrink-0 cursor-pointer"
                >
                  Retry
                </button>
              )}
            </div>
          </div>

          <div className={`border-2 border-dashed rounded-2xl p-4 text-center transition-all relative overflow-hidden ${
            isUploadLocked
              ? "border-dark-200 bg-dark-100/70 opacity-75"
              : "border-dark-200 hover:border-primary/60 bg-dark-50/50"
          }`}>
            {isUploadLocked ? (
              <div className="py-5 space-y-2">
                <div className="w-10 h-10 rounded-xl bg-amber-500/15 text-amber-600 flex items-center justify-center mx-auto">
                  <Lock className="w-5 h-5" />
                </div>
                <p className="text-xs font-bold text-dark-800">
                  Proof of Photo Upload Locked
                </p>
                <p className="text-[11px] text-dark-500 max-w-xs mx-auto">
                  {!isTourStarted
                    ? "The Tour Guide must press 'Start Tour' after meeting at the location first."
                    : !isTourDayReached
                    ? "Upload is only unlocked on the scheduled tour date."
                    : `Your GPS location (${distanceKm?.toFixed(1)} km) is outside the tour area (max 10 km).`}
                </p>
              </div>
            ) : photoUrl ? (
              <div className="space-y-3">
                <div className="relative rounded-xl overflow-hidden border border-dark-200 max-h-48 bg-black/5 flex items-center justify-center">
                  <img 
                    src={photoUrl} 
                    alt="Proof of Tour Preview" 
                    className="w-full h-44 object-cover rounded-xl"
                  />
                  <div className="absolute bottom-2 left-2 bg-emerald-600/90 text-white text-[10px] font-bold px-2 py-1 rounded-lg flex items-center gap-1 backdrop-blur-xs">
                    <CheckCircle2 className="w-3 h-3" /> Photo Attached
                  </div>
                </div>
                <label className="btn-outline w-full py-2 text-xs flex items-center justify-center gap-1.5 cursor-pointer font-semibold">
                  <Upload className="w-3.5 h-3.5" /> Change Photo
                  <input 
                    type="file" 
                    accept="image/*" 
                    capture="environment"
                    onChange={handlePhotoUpload} 
                    className="hidden" 
                  />
                </label>
              </div>
            ) : (
              <label className="flex flex-col items-center justify-center py-6 cursor-pointer group">
                <div className="w-12 h-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center group-hover:scale-110 transition-transform mb-2">
                  <Upload className="w-6 h-6" />
                </div>
                <span className="text-xs font-bold text-dark-800">
                  Capture / Upload Photo of Tourist &amp; Tour Guide Together
                </span>
                <span className="text-[10px] text-dark-400 mt-1">
                  JPG, PNG, or WEBP (Max 5MB) • Camera Ready
                </span>
                <input 
                  type="file" 
                  accept="image/*" 
                  capture="environment"
                  onChange={handlePhotoUpload} 
                  className="hidden" 
                  required
                />
              </label>
            )}
          </div>
        </div>

        {confirmedTxHash && (
          <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs flex items-center justify-between">
            <span className="text-emerald-800 font-semibold truncate max-w-[280px]">
              Tx: {confirmedTxHash}
            </span>
            <a 
              href={getExplorerTxLink(confirmedTxHash)} 
              target="_blank" 
              rel="noopener noreferrer" 
              className="text-emerald-700 font-bold hover:underline flex items-center gap-1"
            >
              View <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        )}

        {/* Action Button */}
        <button
          onClick={handleAction}
          disabled={isProcessing || isSuccess || (!photoUrl && !booking?.proofPhoto)}
          className="w-full py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-sm shadow-xl shadow-emerald-600/20 flex items-center justify-center gap-2 cursor-pointer transition-all disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isProcessing ? (
            <>
              <Loader2 className="w-5 h-5 animate-spin" />
              {isGuide ? "Submitting Completion..." : "Releasing Escrow via GuideBloc Wallet..."}
            </>
          ) : isSuccess ? (
            <>
              <CheckCircle2 className="w-5 h-5" />
              {isGuide ? "Tour Marked as Completed" : "Escrow Released Successfully!"}
            </>
          ) : !photoUrl && !booking?.proofPhoto ? (
            <>
              <Camera className="w-4 h-4" />
              Upload Tour Proof Photo to Enable Release
            </>
          ) : isGuide ? (
            <>
              <Check className="w-5 h-5" />
              Complete Tour with Attached Proof
            </>
          ) : (
            <>
              <ShieldCheck className="w-5 h-5" />
              Confirm & Release ${guideEarnings.toFixed(2)} USD to Guide
            </>
          )}
        </button>
      </motion.div>
    </div>
  );

  if (typeof document === "undefined") return null;
  return createPortal(modalContent, document.body);
}
