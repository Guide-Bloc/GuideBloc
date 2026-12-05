"use client";

import { useState, useEffect, useCallback } from "react";
import { useParams } from "next/navigation";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import { ShieldCheck, MapPin, User, Clock, Lock, ExternalLink, AlertCircle } from "lucide-react";

export default function SafetyLiveSharePage() {
  const { token } = useParams() as { token: string };
  const [data, setData] = useState<any | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchLive = useCallback(async () => {
    if (!token) return;
    try {
      const res = await fetch(`/api/safety/share?token=${encodeURIComponent(token)}`);
      const json = await res.json();
      if (!res.ok) {
        setError(json.message || "Temporary safety link is no longer active.");
        setData(null);
      } else {
        setData(json);
        setError(null);
      }
    } catch {
      setError("Failed to load live tour safety status.");
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    fetchLive();
    const timer = setInterval(fetchLive, 15000);
    return () => clearInterval(timer);
  }, [fetchLive]);

  const hasCoords =
    typeof data?.touristLat === "number" && typeof data?.touristLng === "number";

  return (
    <div className="min-h-screen bg-dark-50 flex flex-col justify-between">
      <div>
        <Navbar />
        <div className="max-w-2xl mx-auto px-4 pt-28 pb-16 space-y-6">
          {loading ? (
            <div className="card p-10 text-center text-sm text-dark-500">
              Loading temporary tour safety status...
            </div>
          ) : error ? (
            <div className="card p-8 text-center space-y-3 border-amber-200 bg-amber-50/50">
              <AlertCircle className="w-10 h-10 text-amber-600 mx-auto" />
              <h1 className="font-display text-xl font-bold text-dark-900">
                Safety Link Expired
              </h1>
              <p className="text-sm text-dark-600">{error}</p>
            </div>
          ) : (
            <div className="card p-6 sm:p-8 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-dark-100 pb-4">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-xl bg-emerald-500/15 text-emerald-700 flex items-center justify-center">
                    <ShieldCheck className="w-5 h-5" />
                  </div>
                  <div>
                    <h1 className="font-display font-bold text-dark-900 text-lg">
                      Live Tour Safety Check
                    </h1>
                    <p className="text-xs text-dark-500">
                      Shared temporarily for {data.touristName}
                    </p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-700 text-xs font-bold">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
                  {data.status === "IN_PROGRESS" ? "Tour In Progress" : "Active Tour"}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3.5 rounded-xl bg-dark-50 border border-dark-100 space-y-1">
                  <span className="text-dark-400 font-bold uppercase">Tour &amp; Location</span>
                  <p className="font-bold text-dark-900 text-sm">{data.tourTitle}</p>
                  <p className="text-dark-600 flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-primary" /> {data.location}
                  </p>
                </div>
                <div className="p-3.5 rounded-xl bg-dark-50 border border-dark-100 space-y-1">
                  <span className="text-dark-400 font-bold uppercase">Assigned Guide</span>
                  <p className="font-bold text-dark-900 text-sm flex items-center gap-1.5">
                    <User className="w-3.5 h-3.5 text-primary" /> {data.guideName}
                  </p>
                  {data.updatedAt && (
                    <p className="text-dark-500 flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" /> Updated{" "}
                      {new Date(data.updatedAt).toLocaleTimeString()}
                    </p>
                  )}
                </div>
              </div>

              {hasCoords && (
                <div className="space-y-2">
                  <div className="w-full h-64 rounded-2xl overflow-hidden border border-dark-200">
                    <iframe
                      title="Live Tourist Location"
                      width="100%"
                      height="100%"
                      className="border-0"
                      src={`https://maps.google.com/maps?q=${data.touristLat},${data.touristLng}&hl=en&z=15&output=embed`}
                    />
                  </div>
                  <a
                    href={`https://www.google.com/maps/search/?api=1&query=${data.touristLat},${data.touristLng}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-primary hover:underline"
                  >
                    Open Location in Google Maps <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              )}

              <div className="p-3.5 rounded-xl bg-dark-900 text-dark-200 text-xs flex items-start gap-2.5">
                <Lock className="w-4 h-4 text-emerald-400 flex-shrink-0 mt-0.5" />
                <span>
                  <strong>Privacy Protection:</strong> Location sharing is strictly active only for the duration of this tour. All GPS coordinates and this link are automatically deleted once the tour finishes or is cancelled.
                </span>
              </div>
            </div>
          )}
        </div>
      </div>
      <Footer />
    </div>
  );
}
