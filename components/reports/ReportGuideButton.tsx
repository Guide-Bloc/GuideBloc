"use client";

import { useState } from "react";
import { Flag } from "lucide-react";
import ReportGuideModal from "./ReportGuideModal";

interface ReportGuideButtonProps {
  guideId: string;
  guideName: string;
}

export default function ReportGuideButton({
  guideId,
  guideName,
}: ReportGuideButtonProps) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-amber-600 transition-colors cursor-pointer"
      >
        <Flag className="w-3.5 h-3.5" />
        <span>Report Guide</span>
      </button>

      <ReportGuideModal
        isOpen={open}
        onClose={() => setOpen(false)}
        guideId={guideId}
        guideName={guideName}
      />
    </>
  );
}
