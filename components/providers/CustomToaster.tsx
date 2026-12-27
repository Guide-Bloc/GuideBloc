"use client";

import { Toaster as HotToaster, toast, resolveValue } from "react-hot-toast";
import { CheckCircle2, XCircle, Loader2, Info, X } from "lucide-react";

export default function CustomToaster() {
  return (
    <HotToaster
      position="top-right"
      gutter={10}
      containerStyle={{
        top: 76,
        right: 20,
        zIndex: 9999,
      }}
    >
      {(t) => {
        const message = resolveValue(t.message, t);
        const isSuccess = t.type === "success";
        const isError = t.type === "error";
        const isLoading = t.type === "loading";

        const iconBox = isSuccess
          ? "bg-emerald-500/20 text-emerald-400 border-emerald-400/30"
          : isError
          ? "bg-rose-500/20 text-rose-400 border-rose-400/30"
          : isLoading
          ? "bg-blue-500/20 text-sky-300 border-sky-400/30"
          : "bg-sky-500/20 text-sky-300 border-sky-400/30";

        const label = isSuccess
          ? "Success"
          : isError
          ? "Something went wrong"
          : isLoading
          ? "Processing"
          : "Notification";

        return (
          <div
            className={`pointer-events-auto flex items-center gap-3 w-full max-w-sm rounded-2xl bg-slate-900/95 backdrop-blur-xl border border-white/15 px-4 py-3 text-white shadow-[0_18px_50px_rgba(15,23,42,0.35)] transition-all duration-300 ${
              t.visible
                ? "opacity-100 translate-y-0 scale-100"
                : "opacity-0 -translate-y-2 scale-95"
            }`}
          >
            <div
              className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${iconBox}`}
            >
              {isSuccess ? (
                <CheckCircle2 className="w-4.5 h-4.5" />
              ) : isError ? (
                <XCircle className="w-4.5 h-4.5" />
              ) : isLoading ? (
                <Loader2 className="w-4.5 h-4.5 animate-spin" />
              ) : (
                <Info className="w-4.5 h-4.5" />
              )}
            </div>

            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 leading-none mb-1">
                {label}
              </p>
              <div className="text-xs sm:text-[13px] font-medium text-white/95 leading-snug break-words">
                {message}
              </div>
            </div>

            {!isLoading && (
              <button
                type="button"
                onClick={() => toast.dismiss(t.id)}
                aria-label="Dismiss notification"
                className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors shrink-0 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        );
      }}
    </HotToaster>
  );
}
