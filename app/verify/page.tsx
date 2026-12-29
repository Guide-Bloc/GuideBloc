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

        {/* Header matching /explore */}
        <div className="relative bg-dark-950 overflow-hidden pt-36 pb-28">
          <div
            className="absolute inset-0 bg-cover bg-center opacity-25"
            style={{
              backgroundImage:
                "url('https://www.adlibhotels.co/wp-content/uploads/2026/06/Bangkok-Nightlife-1.jpg')",
            }}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-dark-950 via-dark-950/60 to-transparent" />
          <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 z-10">
            <div className="flex items-center gap-2.5 mb-3">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/25 text-xs font-semibold">
                <ShieldCheck className="w-3.5 h-3.5" /> On-Chain Transparency
              </span>
            </div>
            <h1 className="text-3xl font-bold text-white mb-2">
              Public On-Chain Proof Verifier
            </h1>
            <p className="text-dark-300 text-sm max-w-2xl mb-6">
              Enter any GuideBloc Booking ID or blockchain transaction hash (0x...) to independently verify escrow status, tour completion proof, and block explorer records.
            </p>

            {/* Search Bar matching /explore */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                runLookup(query);
              }}
              className="flex flex-col sm:flex-row gap-3"
            >
              <div className="flex-1 relative">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-5 h-5 text-dark-400" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  className="input-dark pl-11 text-sm font-mono"
                  placeholder="Paste Booking ID (e.g. cmx...) or Tx Hash (0x...)"
                />
              </div>
              <button
                type="submit"
                disabled={loading || !query.trim()}
                className="btn-primary px-8 py-3 cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
                Verify Proof
              </button>
            </form>
          </div>

          {/* Seamless Pure White Wave Divider */}
          <div className="absolute -bottom-px left-0 right-0 w-full overflow-hidden leading-none z-20 pointer-events-none">
            <svg className="relative block w-full h-[45px] sm:h-[60px] md:h-[75px]" viewBox="0 0 1440 100" preserveAspectRatio="none">
              <path d="M0,35 C320,75 520,15 760,50 C1000,85 1200,20 1440,40 L1440,100 L0,100 Z" fill="#FFFFFF" />
            </svg>
          </div>
        </div>

        <div className="relative bg-gradient-to-b from-white via-blue-50/70 via-35% to-blue-100/90 overflow-hidden">
          <section className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-6 z-10">
          {!result && !error && !loading && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              <div className="card p-6 space-y-2">
                <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <h3 className="font-bold text-dark-900 text-sm">Escrow Status</h3>
                <p className="text-xs text-dark-500 leading-relaxed">
                  Confirm whether tour funds are locked in smart-contract escrow, released to the guide, or refunded under tiered cancellation rules.
                </p>
              </div>
              <div className="card p-6 space-y-2">
                <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center">
                  <Camera className="w-5 h-5" />
                </div>
                <h3 className="font-bold text-dark-900 text-sm">Tour & Guide Proof</h3>
                <p className="text-xs text-dark-500 leading-relaxed">
                  Inspect verified tour metadata, GPS check-in completion proof, and official local guide license credentials.
                </p>
              </div>
              <div className="card p-6 space-y-2">
                <div className="w-10 h-10 rounded-xl bg-sky-500/10 text-sky-600 flex items-center justify-center">
                  <ExternalLink className="w-5 h-5" />
                </div>
                <h3 className="font-bold text-dark-900 text-sm">Block Explorer Audit</h3>
                <p className="text-xs text-dark-500 leading-relaxed">
                  Jump directly to the immutable on-chain funding, payout, or refund transaction on the public block explorer.
                </p>
              </div>
            </div>
          )}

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

              <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-br from-slate-50 via-white to-sky-50/70 border border-blue-200/80 shadow-xs space-y-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-slate-800 font-extrabold uppercase tracking-wider text-[11px]">
                    Blockchain Proof ({result.networkName})
                  </span>
                  <span className="font-mono text-[11px] bg-white border border-slate-200 text-slate-600 px-2.5 py-0.5 rounded-full font-semibold">
                    Booking: {result.bookingId}
                  </span>
                </div>

                {result.txHash && (
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-slate-200/80">
                    <span className="text-slate-600 font-semibold">Escrow Deposit Tx:</span>
                    {result.depositExplorerUrl ? (
                      <a
                        href={result.depositExplorerUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 font-mono text-blue-700 bg-blue-50 border border-blue-200 px-2.5 py-1 rounded-lg hover:bg-blue-100 transition-colors break-all font-semibold"
                      >
                        {result.txHash.slice(0, 14)}...{result.txHash.slice(-10)}
                        <ExternalLink className="w-3 h-3 flex-shrink-0" />
                      </a>
                    ) : (
                      <span className="font-mono text-slate-500">{result.txHash}</span>
                    )}
                  </div>
                )}

                {result.releaseHash && (
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-slate-200/80">
                    <span className="text-slate-600 font-semibold">Payout Release Tx:</span>
                    {result.releaseExplorerUrl ? (
                      <a
                        href={result.releaseExplorerUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 font-mono text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-lg hover:bg-emerald-100 transition-colors break-all font-semibold"
                      >
                        {result.releaseHash.slice(0, 14)}...{result.releaseHash.slice(-10)}
                        <ExternalLink className="w-3 h-3 flex-shrink-0" />
                      </a>
                    ) : (
                      <span className="font-mono text-slate-500">{result.releaseHash}</span>
                    )}
                  </div>
                )}

                {result.refundTxHash && (
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-slate-200/80">
                    <span className="text-slate-600 font-semibold">Refund Tx ({result.cancellationTier || "CANCELLED"}):</span>
                    {result.refundExplorerUrl ? (
                      <a
                        href={result.refundExplorerUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 font-mono text-amber-700 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-lg hover:bg-amber-100 transition-colors break-all font-semibold"
                      >
                        {result.refundTxHash.slice(0, 14)}...{result.refundTxHash.slice(-10)}
                        <ExternalLink className="w-3 h-3 flex-shrink-0" />
                      </a>
                    ) : (
                      <span className="font-mono text-slate-500">{result.refundTxHash}</span>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
          </section>
        </div>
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
