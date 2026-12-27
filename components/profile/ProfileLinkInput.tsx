"use client";

import { useState } from "react";
import { Copy, Check, Link2, ExternalLink, Lock } from "lucide-react";
import toast from "react-hot-toast";

interface ProfileLinkInputProps {
  rolePath: "guides" | "tourists";
  username: string;
  setUsername?: (val: string) => void;
}

export default function ProfileLinkInput({
  rolePath,
  username,
}: ProfileLinkInputProps) {
  const [copied, setCopied] = useState(false);

  const publicOrigin =
    typeof window !== "undefined" ? window.location.origin : "https://guidebloc.com";
  const shareUrl = username ? `${publicOrigin}/${rolePath}/${username}` : "";

  const handleCopy = () => {
    if (!shareUrl) return;
    navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    toast.success("Profile link copied!");
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="p-4 rounded-2xl bg-blue-50/50 border border-blue-200/70 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
          <Link2 className="w-3.5 h-3.5 text-blue-600" />
          Public Profile Link
          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-100 text-slate-500 text-[10px] font-semibold normal-case tracking-normal">
            <Lock className="w-2.5 h-2.5" /> Permanent
          </span>
        </span>
        {shareUrl && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-blue-200 hover:border-blue-400 text-[11px] font-bold text-blue-700 cursor-pointer transition-colors"
            >
              {copied ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
              {copied ? "Copied" : "Copy Link"}
            </button>
            <a
              href={`/${rolePath}/${username}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-[11px] font-bold text-white transition-colors"
            >
              View <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        )}
      </div>

      <div className="flex items-center rounded-xl border border-blue-200 bg-slate-50/80 px-3 py-2.5 text-xs font-mono text-slate-700 select-all overflow-x-auto">
        <span className="text-slate-400">/{rolePath}/</span>
        <span className="font-semibold text-slate-900">{username || "loading..."}</span>
      </div>
      <p className="text-[11px] text-slate-500">
        Permanent profile link. Share this URL to exchange profiles &amp; social media with others.
      </p>
    </div>
  );
}
