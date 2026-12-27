"use client";

import { useState } from "react";
import {
  Flag,
  X,
  Loader2,
  UploadCloud,
  Trash2,
  ShieldAlert,
  Info,
} from "lucide-react";
import toast from "react-hot-toast";
import { uploadImageFile } from "@/lib/uploadImage";

const REPORT_CATEGORIES = [
  {
    id: "POOR_PERFORMANCE",
    label: "Poor Performance",
    desc: "Unprepared, rushed, or poor route knowledge",
  },
  {
    id: "SEVERE_DELAY",
    label: "Severe Delay / No-Show",
    desc: "Arrived very late or did not show up",
  },
  {
    id: "UNPROFESSIONAL",
    label: "Unprofessional Behavior",
    desc: "Rude, disrespectful, or unsafe conduct",
  },
  {
    id: "MISLEADING_TOUR",
    label: "Misleading Tour / Extra Fee",
    desc: "Different from listing or asked for off-app cash",
  },
  {
    id: "SAFETY_SCAM",
    label: "Safety / Scam Attempt",
    desc: "Suspicious links, harassment, or safety hazard",
  },
] as const;

interface ReportGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
  guideId: string;
  guideName: string;
  bookingId?: string;
  tourTitle?: string;
}

export default function ReportGuideModal({
  isOpen,
  onClose,
  guideId,
  guideName,
  bookingId,
  tourTitle,
}: ReportGuideModalProps) {
  const [category, setCategory] = useState<string>("POOR_PERFORMANCE");
  const [description, setDescription] = useState("");
  const [evidenceUrl, setEvidenceUrl] = useState<string>("");
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  if (!isOpen) return null;

  const handleUploadEvidence = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    const tid = toast.loading("Uploading evidence photo...");
    try {
      const url = await uploadImageFile(file, "proofs", { maxWidth: 1200 });
      setEvidenceUrl(url);
      toast.success("Evidence attached!", { id: tid });
    } catch (err: any) {
      toast.error(err?.message || "Failed to upload evidence", { id: tid });
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!description.trim()) {
      toast.error("Please describe what happened.");
      return;
    }

    setSubmitting(true);
    const tid = toast.loading("Submitting report...");
    try {
      const res = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          guideId,
          bookingId: bookingId || undefined,
          category,
          description: description.trim(),
          evidenceUrl: evidenceUrl || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.message || "Failed to submit report");
      }
      toast.success(
        "Report submitted. Our Trust & Safety team will review it.",
        { id: tid }
      );
      setDescription("");
      setEvidenceUrl("");
      onClose();
    } catch (err: any) {
      toast.error(err?.message || "Unable to submit report", { id: tid });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
      <div className="bg-white rounded-3xl w-full max-w-lg shadow-2xl border border-slate-200 overflow-hidden animate-in fade-in zoom-in-95 duration-200 max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center">
              <Flag className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-base">
                Report Guide Performance
              </h3>
              <p className="text-xs text-slate-500">
                Reporting <span className="font-semibold text-slate-700">{guideName}</span>
                {tourTitle ? ` · ${tourTitle}` : ""}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto">
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
              Select Issue Category
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {REPORT_CATEGORIES.map((cat) => {
                const active = category === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategory(cat.id)}
                    className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                      active
                        ? "border-blue-600 bg-blue-50/70 ring-1 ring-blue-600/20"
                        : "border-slate-200 bg-white hover:border-slate-300"
                    }`}
                  >
                    <p className="text-xs font-bold text-slate-900">{cat.label}</p>
                    <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                      {cat.desc}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
              What Happened? *
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              required
              placeholder="Describe the issue clearly (date, behavior, or performance problem)..."
              className="w-full px-3.5 py-2.5 text-sm rounded-2xl border border-slate-200 focus:border-blue-600 focus:ring-2 focus:ring-blue-100 outline-none resize-none"
            />
          </div>

          {/* Optional Evidence Photo */}
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
              Supporting Photo (Optional)
            </label>
            {evidenceUrl ? (
              <div className="flex items-center justify-between p-2.5 rounded-2xl border border-slate-200 bg-slate-50">
                <img
                  src={evidenceUrl}
                  alt="Report evidence"
                  className="w-12 h-12 rounded-xl object-cover border border-slate-200"
                />
                <button
                  type="button"
                  onClick={() => setEvidenceUrl("")}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold text-rose-600 hover:bg-rose-50 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Remove
                </button>
              </div>
            ) : (
              <label className="flex items-center justify-between p-3 rounded-2xl border border-dashed border-slate-300 hover:border-blue-400 bg-slate-50/60 cursor-pointer transition-colors">
                <span className="inline-flex items-center gap-2 text-xs font-medium text-slate-600">
                  <UploadCloud className="w-4 h-4 text-blue-600" />
                  {uploading ? "Uploading..." : "Attach screenshot or photo"}
                </span>
                <span className="text-xs font-bold text-blue-600">Browse</span>
                <input
                  type="file"
                  accept="image/*"
                  disabled={uploading}
                  onChange={handleUploadEvidence}
                  className="hidden"
                />
              </label>
            )}
          </div>

          <div className="p-3 rounded-2xl bg-blue-50/70 border border-blue-100 flex items-start gap-2.5 text-[11px] text-slate-600 leading-relaxed">
            <Info className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
            <span>
              Your report is confidential and reviewed by our Trust &amp; Safety team. If you need an escrow refund for an active tour, use <strong>Open Dispute</strong> in My Bookings.
            </span>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || uploading || !description.trim()}
              className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" /> Submitting...
                </>
              ) : (
                <>
                  <ShieldAlert className="w-3.5 h-3.5" /> Submit Report
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
