"use client";

import { useState, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import {
  ShieldCheck,
  Search,
  ExternalLink,
  CheckCircle2,
  MapPin,
  Calendar,
  Award,
  AlertCircle,
  Loader2,
  Camera,
} from "lucide-react";

function VerifyContent() {
  const searchParams = useSearchParams();
  const initialQuery = searchParams.get("q") || "";

  const [query, setQuery] = useState(initialQuery);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<any | null>(null);

  const runLookup = async (q: string) => {
    const clean = q.trim();
    if (!clean) return;
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const res = await fetch(`/api/verify?q=${encodeURIComponent(clean)}`);
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || "Verification record not found.");
      } else {
        setResult(data);
      }
    } catch {
      setError("Network error while querying verification proof.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialQuery) {
      runLookup(initialQuery);
    }
  }, [initialQuery]);

  return (
    <div className="min-h-screen bg-dark-50 flex flex-col justify-between">
      <div>
        <Navbar />

        <section className="bg-gradient-to-br from-dark-900 via-dark-800 to-primary/20 pt-28 pb-16 text-center relative">
          <div className="relative max-w-4xl mx-auto px-4 z-10 space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center mx-auto border border-emerald-500/30">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <h1 className="font-display text-4xl md:text-5xl font-black text-white">
              Public On-Chain Proof Verifier
            </h1>
            <p className="text-dark-300 text-sm md:text-base max-w-2xl mx-auto leading-relaxed">
              Enter any GuideBloc Booking ID or blockchain transaction hash (0x...) to independently verify escrow status, tour completion proof, and block explorer records.
            </p>
          </div>
        </section>

        <section className="max-w-3xl mx-auto px-4 py-12 space-y-6">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              runLookup(query);
            }}
            className="card p-4 sm:p-5 flex flex-col sm:flex-row gap-3"
          >
            <div className="relative flex-1 min-w-0">
              <Search className="w-4 h-4 text-dark-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Paste Booking ID (e.g. cmx...) or Tx Hash (0x...)"
                className="w-full pl-10 pr-4 py-3 bg-dark-50 border border-dark-200 rounded-xl text-xs sm:text-sm font-mono outline-none focus:border-primary"
              />
            </div>
            <button
              type="submit"
              disabled={loading || !query.trim()}
              className="btn-primary px-6 py-3 text-sm font-bold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
              Verify Proof
            </button>
          </form>

          {error && (
            <div className="card p-5 border-rose-200 bg-rose-50 text-rose-800 flex items-center gap-3 text-sm font-semibold">
              <AlertCircle className="w-5 h-5 text-rose-600 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {result && (
            <div className="card p-6 sm:p-8 space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-dark-100 pb-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold ${
                        result.verified
                          ? "bg-emerald-500/10 text-emerald-700 border border-emerald-500/20"
                          : "bg-amber-500/10 text-amber-700 border border-amber-500/20"
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {result.verified ? "On-Chain Verified" : "Pending On-Chain Tx"}
                    </span>
                    <span className="px-2.5 py-1 rounded-full bg-dark-100 text-dark-700 text-xs font-bold">
                      {result.status}
                    </span>
                  </div>
                  <h2 className="font-display text-xl sm:text-2xl font-black text-dark-900 mt-2">
                    {result.tourTitle}
                  </h2>
                </div>

                <div className="text-left sm:text-right">
                  <p className="text-[11px] font-bold text-dark-400 uppercase tracking-wider">Escrow Amount</p>
                  <p className="text-xl font-black text-primary font-mono">
                    ${Number(result.amountUSD).toFixed(2)} {result.token}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div className="p-3.5 rounded-xl bg-dark-50 border border-dark-100 space-y-1">
                  <span className="text-dark-400 font-bold uppercase tracking-wider">Tour Details</span>
                  <p className="text-dark-800 font-semibold flex items-center gap-1.5 pt-1">
                    <MapPin className="w-3.5 h-3.5 text-primary" /> {result.location}
                  </p>
                  <p className="text-dark-600 flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-primary" />{" "}
                    {new Date(result.tourDate).toLocaleDateString("en-US", {
                      year: "numeric",
                      month: "short",
                      day: "numeric",
                    })}
                  </p>
                  {result.hasProofPhoto && (
                    <p className="text-emerald-700 font-semibold flex items-center gap-1.5">
                      <Camera className="w-3.5 h-3.5" /> Proof of Tour Photo Recorded
                    </p>
                  )}
                </div>

                <div className="p-3.5 rounded-xl bg-dark-50 border border-dark-100 space-y-1.5">
                  <span className="text-dark-400 font-bold uppercase tracking-wider">Guide Credentials</span>
                  <p className="text-dark-900 font-bold text-sm">{result.guide.name}</p>
                  <div className="flex flex-wrap gap-1.5">
                    {result.guide.kycVerified && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-700 text-[10px] font-bold">
                        <ShieldCheck className="w-3 h-3" /> KYC Identity Verified
                      </span>
                    )}
                    {result.guide.localLicenseVerified && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-800 text-[10px] font-bold">
                        <Award className="w-3 h-3" /> {result.guide.localLicenseLabel}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-dark-900 text-white space-y-2.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-dark-400 font-bold uppercase tracking-wider">Blockchain Proof ({result.networkName})</span>
                  <span className="font-mono text-[11px] text-dark-300">Booking: {result.bookingId}</span>
                </div>

                {result.txHash && (
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-dark-800">
                    <span className="text-dark-300">Escrow Deposit Tx:</span>
                    {result.depositExplorerUrl ? (
                      <a
                        href={result.depositExplorerUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-mono text-primary-300 hover:underline break-all"
                      >
                        {result.txHash.slice(0, 14)}...{result.txHash.slice(-10)}
                        <ExternalLink className="w-3 h-3 flex-shrink-0" />
                      </a>
                    ) : (
                      <span className="font-mono text-dark-400">{result.txHash}</span>
                    )}
                  </div>
                )}

                {result.releaseHash && (
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-dark-800">
                    <span className="text-dark-300">Payout Release Tx:</span>
                    {result.releaseExplorerUrl ? (
                      <a
                        href={result.releaseExplorerUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-mono text-emerald-400 hover:underline break-all"
                      >
                        {result.releaseHash.slice(0, 14)}...{result.releaseHash.slice(-10)}
                        <ExternalLink className="w-3 h-3 flex-shrink-0" />
                      </a>
                    ) : (
                      <span className="font-mono text-dark-400">{result.releaseHash}</span>
                    )}
                  </div>
                )}

                {result.refundTxHash && (
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-dark-800">
                    <span className="text-dark-300">Refund Tx ({result.cancellationTier || "CANCELLED"}):</span>
                    {result.refundExplorerUrl ? (
                      <a
                        href={result.refundExplorerUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-mono text-amber-300 hover:underline break-all"
                      >
                        {result.refundTxHash.slice(0, 14)}...{result.refundTxHash.slice(-10)}
                        <ExternalLink className="w-3 h-3 flex-shrink-0" />
                      </a>
                    ) : (
                      <span className="font-mono text-dark-400">{result.refundTxHash}</span>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </section>
      </div>

      <Footer />
    </div>
  );
}

export default function VerifyPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-dark-50" />}>
      <VerifyContent />
    </Suspense>
  );
}
