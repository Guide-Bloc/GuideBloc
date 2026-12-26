"use client";

import { useState } from "react";
import {
  RotateCw,
  Copy,
  Check,
  ShieldCheck,
  ExternalLink,
  RefreshCw,
  Sparkles,
  QrCode,
  Fingerprint,
} from "lucide-react";

interface InteractiveWalletCardProps {
  holderName: string;
  roleLabel: string;
  networkLabel: string;
  nativeSymbol: string;
  smartAccountAddress?: string | null;
  hasPasskey: boolean;
  balances: {
    usdc: string;
    usdt: string;
    avax: string;
  };
  explorerUrl?: string;
  refreshing?: boolean;
  onRefresh?: () => void;
  onCopyAddress?: () => void;
  copied?: boolean;
}

export default function InteractiveWalletCard({
  holderName,
  roleLabel,
  networkLabel,
  nativeSymbol,
  smartAccountAddress,
  hasPasskey,
  balances,
  explorerUrl,
  refreshing = false,
  onRefresh,
  onCopyAddress,
  copied = false,
}: InteractiveWalletCardProps) {
  const [flipped, setFlipped] = useState(false);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });

  const totalUsd = (
    (parseFloat(balances.usdc) || 0) + (parseFloat(balances.usdt) || 0)
  ).toFixed(2);

  const shortAddr = smartAccountAddress
    ? `${smartAccountAddress.slice(0, 8)}...${smartAccountAddress.slice(-6)}`
    : "Passkey Activation Required";

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({
      rx: Number((-y * 8).toFixed(2)),
      ry: Number((x * 10).toFixed(2)),
    });
  };

  const resetTilt = () => setTilt({ rx: 0, ry: 0 });

  return (
    <div className="w-full max-w-2xl mx-auto">
      {/* 3D Perspective Stage */}
      <div
        className="relative w-full min-h-[310px] sm:min-h-[330px] cursor-pointer select-none"
        style={{ perspective: "1200px" }}
        onMouseMove={handleMouseMove}
        onMouseLeave={resetTilt}
        onClick={() => setFlipped((prev) => !prev)}
      >
        {/* Inner 3D Rotating Wrapper */}
        <div
          className="relative w-full min-h-[310px] sm:min-h-[330px] transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]"
          style={{
            transformStyle: "preserve-3d",
            transform: `rotateX(${tilt.rx}deg) rotateY(${
              (flipped ? 180 : 0) + tilt.ry
            }deg)`,
          }}
        >
          {/* ═══════════════ FRONT FACE (BRIGHT PEARL-WHITE & SKY-BLUE) ═══════════════ */}
          <div
            className="absolute inset-0 rounded-[26px] overflow-hidden border border-blue-200/90 shadow-[0_20px_50px_rgba(37,99,235,0.14)] bg-white"
            style={{ backfaceVisibility: "hidden" }}
          >
            {/* Generated Bright Card Background */}
            <img
              src="/assets/wallet-card-bg.svg"
              alt=""
              aria-hidden="true"
              className="absolute inset-0 w-full h-full object-cover pointer-events-none"
            />

            <div className="relative z-10 h-full p-5 sm:p-7 flex flex-col justify-between">
              {/* Top Row: Brand Logo + Network + Flip Action */}
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-white/90 border border-blue-100 shadow-xs flex items-center justify-center p-1.5">
                    <img
                      src="/assets/logo.webp"
                      alt="GuideBloc"
                      className="w-full h-full object-contain"
                    />
                  </div>
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="font-display font-black text-slate-900 text-base tracking-tight">
                        Guide<span className="text-blue-600">Bloc</span>
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-blue-600/10 text-blue-700 border border-blue-200 text-[10px] font-bold uppercase tracking-wider">
                        Smart Card
                      </span>
                    </div>
                    <p className="text-[11px] font-medium text-slate-500">
                      {networkLabel}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {onRefresh && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onRefresh();
                      }}
                      disabled={refreshing}
                      title="Refresh Balances"
                      className="p-2 rounded-xl bg-white/85 hover:bg-white border border-blue-200/80 text-slate-600 hover:text-blue-600 shadow-xs transition-colors cursor-pointer"
                    >
                      <RefreshCw
                        className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`}
                      />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setFlipped(true);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/90 hover:bg-white border border-blue-200 text-blue-700 text-xs font-bold shadow-xs transition-colors cursor-pointer"
                  >
                    <RotateCw className="w-3.5 h-3.5" />
                    <span>Flip</span>
                  </button>
                </div>
              </div>

              {/* Center Row: Total Balance + Token Chips */}
              <div className="my-3 space-y-3">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Total Stablecoin Balance
                  </span>
                  <div className="flex items-baseline gap-2 mt-0.5">
                    <span className="text-3xl sm:text-4xl font-black font-display text-slate-900 tracking-tight">
                      ${totalUsd}
                    </span>
                    <span className="text-xs font-bold text-blue-600 uppercase">
                      USD
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="px-3 py-1.5 rounded-xl bg-white/85 border border-blue-100 shadow-2xs flex items-center gap-2">
                    <span className="text-[10px] font-bold text-blue-700 uppercase">
                      USDC
                    </span>
                    <span className="text-xs font-black font-mono text-slate-900">
                      ${balances.usdc}
                    </span>
                  </div>
                  <div className="px-3 py-1.5 rounded-xl bg-white/85 border border-emerald-200/70 shadow-2xs flex items-center gap-2">
                    <span className="text-[10px] font-bold text-emerald-700 uppercase">
                      USDT
                    </span>
                    <span className="text-xs font-black font-mono text-slate-900">
                      ${balances.usdt}
                    </span>
                  </div>
                  <div className="px-3 py-1.5 rounded-xl bg-white/85 border border-sky-200/80 shadow-2xs flex items-center gap-1.5">
                    <Sparkles className="w-3 h-3 text-sky-600" />
                    <span className="text-[10px] font-bold text-slate-600 uppercase">
                      {nativeSymbol}:
                    </span>
                    <span className="text-xs font-bold font-mono text-slate-800">
                      {balances.avax}
                    </span>
                  </div>
                </div>
              </div>

              {/* Bottom Row: Cardholder + Address + Copy */}
              <div className="pt-3 border-t border-blue-200/60 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    {roleLabel} Account
                  </p>
                  <p className="text-sm font-bold text-slate-900">
                    {holderName}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <div className="px-3 py-1.5 rounded-xl bg-white/90 border border-blue-100 text-xs font-mono font-semibold text-slate-700">
                    {shortAddr}
                  </div>
                  {hasPasskey && smartAccountAddress && onCopyAddress && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onCopyAddress();
                      }}
                      className="p-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white shadow-xs transition-colors cursor-pointer"
                      title="Copy Wallet Address"
                    >
                      {copied ? (
                        <Check className="w-3.5 h-3.5" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* ═══════════════ BACK FACE (QR CODE & HARDWARE SECURITY) ═══════════════ */}
          <div
            className="absolute inset-0 rounded-[26px] overflow-hidden border border-blue-200/90 shadow-[0_20px_50px_rgba(37,99,235,0.14)] bg-white"
            style={{
              backfaceVisibility: "hidden",
              transform: "rotateY(180deg)",
            }}
          >
            {/* Generated Bright Card Background */}
            <img
              src="/assets/wallet-card-bg.svg"
              alt=""
              aria-hidden="true"
              className="absolute inset-0 w-full h-full object-cover pointer-events-none opacity-85"
            />

            <div className="relative z-10 h-full flex flex-col justify-between">
              {/* Top Bright Sky-Blue Accent Strip */}
              <div className="h-9 w-full bg-gradient-to-r from-blue-600 via-sky-500 to-cyan-500 px-5 sm:px-7 flex items-center justify-between text-white">
                <div className="flex items-center gap-2 text-xs font-bold">
                  <ShieldCheck className="w-4 h-4" />
                  <span>ERC-4337 Passkey Smart Account</span>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setFlipped(false);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/20 hover:bg-white/30 text-[11px] font-bold transition-colors cursor-pointer"
                >
                  <RotateCw className="w-3 h-3" />
                  <span>Front</span>
                </button>
              </div>

              {/* Back Content: QR + Full Address */}
              <div className="flex-1 p-5 sm:p-6 flex flex-col sm:flex-row items-center gap-5">
                {hasPasskey && smartAccountAddress ? (
                  <>
                    <div className="bg-white p-2.5 rounded-2xl border border-blue-200 shadow-sm shrink-0">
                      <img
                        src={`https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${encodeURIComponent(
                          smartAccountAddress
                        )}`}
                        alt="Wallet QR Code"
                        className="w-28 h-28 sm:w-32 sm:h-32 object-contain"
                      />
                    </div>
                    <div className="min-w-0 flex-1 space-y-2.5 text-center sm:text-left">
                      <div>
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-blue-700 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded-full">
                          <QrCode className="w-3 h-3" /> Deposit &amp; Receive
                        </span>
                        <p className="font-mono text-[11px] sm:text-xs font-semibold text-slate-800 break-all mt-1.5 bg-white/85 p-2.5 rounded-xl border border-blue-100">
                          {smartAccountAddress}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                        {onCopyAddress && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onCopyAddress();
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-xs cursor-pointer"
                          >
                            {copied ? (
                              <Check className="w-3.5 h-3.5" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                            <span>{copied ? "Copied" : "Copy Address"}</span>
                          </button>
                        )}
                        {explorerUrl && (
                          <a
                            href={explorerUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white/90 hover:bg-white border border-blue-200 text-blue-700 text-xs font-bold shadow-xs"
                          >
                            <span>Explorer</span>
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="w-full flex flex-col items-center justify-center text-center space-y-2 bg-white/85 border border-blue-100 rounded-2xl p-5">
                    <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                      <Fingerprint className="w-5 h-5" />
                    </div>
                    <p className="text-sm font-bold text-slate-900">
                      Passkey Not Activated Yet
                    </p>
                    <p className="text-xs text-slate-500 max-w-sm">
                      Activate your hardware Passkey below to unlock your permanent Smart Account address and QR code.
                    </p>
                  </div>
                )}
              </div>

              <div className="px-5 sm:px-7 pb-3 flex items-center justify-between text-[11px] text-slate-500 font-medium">
                <span>Protected by WebAuthn Biometric Signer</span>
                <span>Click card to flip</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
