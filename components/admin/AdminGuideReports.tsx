"use client";

import { useEffect, useState } from "react";
import {
  Flag,
  AlertTriangle,
  Ban,
  CheckCircle2,
  ExternalLink,
  Loader2,
} from "lucide-react";
import toast from "react-hot-toast";

interface ReportRow {
  id: string;
  category: string;
  description: string;
  evidenceUrl?: string | null;
  status: string;
  createdAt: string;
  reporter: { id: string; name: string; email: string };
  guide: {
    id: string;
    name: string;
    email: string;
    username?: string | null;
    isBlocked: boolean;
  };
  booking?: {
    id: string;
    status: string;
    gig?: { title: string } | null;
  } | null;
}

export default function AdminGuideReports() {
  const [reports, setReports] = useState<ReportRow[]>([]);
  const [guideCounts, setGuideCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [actingId, setActingId] = useState<string | null>(null);

  const loadReports = async () => {
    try {
      const res = await fetch("/api/reports");
      if (res.ok) {
        const data = await res.json();
        setReports(Array.isArray(data.reports) ? data.reports : []);
        setGuideCounts(data.guideCounts || {});
      }
    } catch (err) {
      console.error("Failed to load guide reports:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReports();
  }, []);

  const handleAction = async (
    reportId: string,
    action: "DISMISS" | "WARN" | "BLOCK"
  ) => {
    setActingId(reportId);
    try {
      const res = await fetch("/api/admin/reports", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reportId, action }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || "Action failed");
      }
      toast.success(
        action === "DISMISS"
          ? "Report dismissed"
          : action === "WARN"
          ? "Official warning sent to guide"
          : "Guide account suspended"
      );
      await loadReports();
    } catch (err: any) {
      toast.error(err?.message || "Failed to process report");
    } finally {
      setActingId(null);
    }
  };

  const openCount = reports.filter((r) => r.status === "OPEN").length;

  return (
    <div className="card p-6 space-y-4">
      <div className="flex items-center justify-between border-b border-dark-100 pb-3">
        <div>
          <h3 className="font-display font-bold text-dark-900 text-lg flex items-center gap-2">
            <Flag className="w-5 h-5 text-amber-600" /> Guide Performance Reports
          </h3>
          <p className="text-xs text-dark-400">
            Review traveler complaints, issue warnings, or suspend repeat offenders
          </p>
        </div>
        <span className="px-2.5 py-1 rounded-full bg-amber-50 text-amber-700 border border-amber-200 text-xs font-bold font-mono">
          {openCount} Open
        </span>
      </div>

      {loading ? (
        <div className="py-6 text-center text-xs text-dark-400 flex items-center justify-center gap-2">
          <Loader2 className="w-4 h-4 animate-spin" /> Loading reports...
        </div>
      ) : reports.length === 0 ? (
        <div className="text-center py-6 text-dark-400 text-sm">
          No guide performance reports submitted yet.
        </div>
      ) : (
        <div className="space-y-3">
          {reports.slice(0, 8).map((r) => {
            const count30d = guideCounts[r.guide.id] || 0;
            const isBusy = actingId === r.id;
            return (
              <div
                key={r.id}
                className="p-4 rounded-2xl border border-dark-150 bg-dark-50/40 space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-dark-900">
                      {r.guide.name}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold uppercase">
                      {r.category.replace(/_/g, " ")}
                    </span>
                    {count30d >= 3 && (
                      <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 text-[10px] font-bold uppercase">
                        Under Review ({count30d} in 30d)
                      </span>
                    )}
                  </div>

                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                      r.status === "OPEN"
                        ? "bg-blue-100 text-blue-700"
                        : r.status === "WARNING_ISSUED"
                        ? "bg-amber-100 text-amber-800"
                        : r.status === "BLOCKED"
                        ? "bg-rose-100 text-rose-700"
                        : "bg-slate-200 text-slate-600"
                    }`}
                  >
                    {r.status.replace(/_/g, " ")}
                  </span>
                </div>

                <p className="text-xs text-dark-700 leading-relaxed">
                  {r.description}
                </p>

                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-dark-400">
                  <span>
                    By <strong className="text-dark-600">{r.reporter.name}</strong>
                    {r.booking?.gig?.title ? ` · Tour: ${r.booking.gig.title}` : ""}
                    {" · "}
                    {new Date(r.createdAt).toLocaleDateString()}
                  </span>

                  {r.evidenceUrl && (
                    <a
                      href={r.evidenceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-blue-600 font-semibold hover:underline"
                    >
                      View Evidence <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>

                {r.status === "OPEN" && (
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleAction(r.id, "DISMISS")}
                      className="px-3 py-1.5 rounded-xl bg-white border border-dark-200 hover:bg-dark-100 text-xs font-bold text-dark-600 inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> Dismiss
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleAction(r.id, "WARN")}
                      className="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                    >
                      <AlertTriangle className="w-3.5 h-3.5" /> Issue Warning
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleAction(r.id, "BLOCK")}
                      className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                    >
                      <Ban className="w-3.5 h-3.5" /> Suspend Guide
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
