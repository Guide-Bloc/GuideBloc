"use client";

import { useState } from "react";
import {
  RotateCw,
  Copy,
  Check,
  ShieldCheck,
  ExternalLink,
  RefreshCw,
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

function UsdcLogo({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <circle cx="16" cy="16" r="16" fill="#2775CA" />
      <path
        d="M20.4 18.4c0-2.1-1.3-2.9-3.9-3.2-1.9-.3-2.3-.7-2.3-1.5 0-.8.7-1.4 1.9-1.4 1.1 0 1.8.4 2.1 1.3.1.2.2.3.4.3h1c.3 0 .5-.2.4-.5-.3-1.3-1.3-2.3-2.8-2.6V9.5c0-.3-.2-.5-.5-.5h-.9c-.3 0-.5.2-.5.5v1.3c-1.8.3-3 1.4-3 3 0 2 1.2 2.8 3.8 3.1 1.8.3 2.3.7 2.3 1.6 0 .9-.8 1.5-2 1.5-1.4 0-2-.6-2.3-1.5-.1-.2-.2-.3-.4-.3h-1.1c-.3 0-.5.2-.4.5.4 1.5 1.4 2.5 3.1 2.8v1.3c0 .3.2.5.5.5h.9c.3 0 .5-.2.5-.5v-1.3c1.9-.3 3.1-1.5 3.1-3.2z"
        fill="#FFFFFF"
      />
      <path
        d="M12.3 23.2c-3.1-1.2-5.3-4.1-5.3-7.5s2.2-6.4 5.3-7.5c.2-.1.3-.3.3-.5v-.8c0-.3-.3-.5-.6-.4-3.9 1.4-6.7 5-6.7 9.3s2.8 7.9 6.7 9.3c.3.1.6-.1.6-.4v-.9c0-.2-.1-.5-.3-.6zm7.4-16.5c-.3-.1-.6.1-.6.4v.9c0 .2.1.4.3.5 3.1 1.2 5.3 4.1 5.3 7.5s-2.2 6.4-5.3 7.5c-.2.1-.3.3-.3.5v.9c0 .3.3.5.6.4 3.9-1.4 6.7-5 6.7-9.3s-2.8-7.9-6.7-9.3z"
        fill="#FFFFFF"
      />
    </svg>
  );
}

function UsdtLogo({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <circle cx="16" cy="16" r="16" fill="#26A17B" />
      <path
        d="M17.9 17.1v-.02c-.11.01-.68.04-1.95.04-1.01 0-1.72-.03-1.97-.04v.02c-3.88-.17-6.78-.85-6.78-1.66 0-.81 2.9-1.49 6.78-1.66v2.65c.26.02.98.06 1.99.06 1.19 0 1.8-.05 1.93-.06v-2.65c3.87.17 6.76.85 6.76 1.66 0 .81-2.89 1.49-6.76 1.66zm0-3.6V11.1h5.39V7.8H8.68v3.3h5.39v2.39c-4.38.2-7.68 1.07-7.68 2.11 0 1.04 3.3 1.91 7.68 2.11v7.56h3.84v-7.56c4.37-.2 7.66-1.07 7.66-2.11 0-1.04-3.29-1.91-7.66-2.11z"
        fill="#FFFFFF"
      />
    </svg>
  );
}

function AvaxLogo({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <circle cx="16" cy="16" r="16" fill="#E84142" />
      <path
        d="M21.4 21.8h3.1c.6 0 .9-.4.6-1l-1.5-2.7c-.3-.5-.8-.5-1.1 0l-1.6 2.7c-.3.6 0 1 .5 1zm-5.1-11.2c-.3-.6-.9-.6-1.2 0L8.5 21.8c-.3.6 0 1 .6 1h3.2c.5 0 .9-.3 1.1-.7l3.9-6.9c.2-.4.2-.9 0-1.3l-1-3.3z"
        fill="#FFFFFF"
      />
    </svg>
  );
}

function EthLogo({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <circle cx="16" cy="16" r="16" fill="#627EEA" />
      <path d="M16 6v7.4l6.2 2.8L16 6z" fill="#FFFFFF" fillOpacity="0.7" />
      <path d="M16 6L9.8 16.2l6.2-2.8V6z" fill="#FFFFFF" />
      <path d="M16 21.3v4.7l6.2-8.6L16 21.3z" fill="#FFFFFF" fillOpacity="0.7" />
      <path d="M16 26v-4.7l-6.2-3.9L16 26z" fill="#FFFFFF" />
      <path d="M16 19.9l6.2-3.7-6.2-2.8v6.5z" fill="#FFFFFF" fillOpacity="0.5" />
      <path d="M9.8 16.2l6.2 3.7v-6.5l-6.2 2.8z" fill="#FFFFFF" fillOpacity="0.85" />
    </svg>
  );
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

  const isAvalanche = nativeSymbol.toUpperCase() === "AVAX";

  const totalUsd = (
    (parseFloat(balances.usdc) || 0) + (parseFloat(balances.usdt) || 0)
  ).toFixed(2);

  const shortAddr = smartAccountAddress
    ? `${smartAccountAddress.slice(0, 6)}...${smartAccountAddress.slice(-5)}`
    : "Passkey Activation Required";

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(pointer: coarse)").matches
    ) {
      return;
    }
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
        className="relative w-full min-h-[345px] sm:min-h-[330px] cursor-pointer select-none"
        style={{ perspective: "1200px" }}
        onMouseMove={handleMouseMove}
        onMouseLeave={resetTilt}
        onClick={() => setFlipped((prev) => !prev)}
      >
        {/* Inner 3D Rotating Wrapper */}
        <div
          className="relative w-full min-h-[345px] sm:min-h-[330px] transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]"
          style={{
            transformStyle: "preserve-3d",
            transform: `rotateX(${tilt.rx}deg) rotateY(${
              (flipped ? 180 : 0) + tilt.ry
            }deg)`,
          }}
        >
          {/* ═══════════════ FRONT FACE (BRIGHT PEARL-WHITE & SKY-BLUE) ═══════════════ */}
          <div
            className="absolute inset-0 rounded-[22px] sm:rounded-[26px] overflow-hidden border border-blue-200/90 shadow-[0_20px_50px_rgba(37,99,235,0.14)] bg-white"
            style={{ backfaceVisibility: "hidden" }}
          >
            {/* Generated Bright Card Background */}
            <img
              src="/assets/wallet-card-bg.svg"
              alt=""
              aria-hidden="true"
              className="absolute inset-0 w-full h-full object-cover pointer-events-none"
            />

            <div className="relative z-10 h-full p-4 sm:p-7 flex flex-col justify-between">
              {/* Top Row: Brand Logo + Network Corner Badge + Flip Action */}
              <div className="flex items-start sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
                  <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-white/95 border border-blue-100 shadow-xs flex items-center justify-center p-1.5 shrink-0">
                    <img
                      src="/assets/logo.webp"
                      alt="GuideBloc"
                      className="w-full h-full object-contain"
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-display font-black text-slate-900 text-sm sm:text-base tracking-tight">
                        Guide<span className="text-blue-600">Bloc</span>
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-blue-600/10 text-blue-700 border border-blue-200 text-[9px] sm:text-[10px] font-bold uppercase tracking-wider">
                        Smart Card
                      </span>
                    </div>
                    <div className="inline-flex items-center gap-1.5 mt-0.5">
                      {isAvalanche ? (
                        <AvaxLogo className="w-3.5 h-3.5 shrink-0" />
                      ) : (
                        <EthLogo className="w-3.5 h-3.5 shrink-0" />
                      )}
                      <p className="text-[11px] font-semibold text-slate-600 truncate">
                        {networkLabel}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                  {/* Corner Network Logo Pill */}
                  <div
                    title={networkLabel}
                    className="w-8 h-8 rounded-xl bg-white/90 border border-blue-100 shadow-xs flex items-center justify-center"
                  >
                    {isAvalanche ? (
                      <AvaxLogo className="w-4.5 h-4.5" />
                    ) : (
                      <EthLogo className="w-4.5 h-4.5" />
                    )}
                  </div>
                  {onRefresh && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onRefresh();
                      }}
                      disabled={refreshing}
                      title="Refresh Balances"
                      className="p-2 rounded-xl bg-white/90 hover:bg-white border border-blue-200/80 text-slate-600 hover:text-blue-600 shadow-xs transition-colors cursor-pointer"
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
                    className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-xl bg-white/95 hover:bg-white border border-blue-200 text-blue-700 text-xs font-bold shadow-xs transition-colors cursor-pointer"
                  >
                    <RotateCw className="w-3.5 h-3.5" />
                    <span className="hidden xs:inline sm:inline">Flip</span>
                  </button>
                </div>
              </div>

              {/* Center Row: Total Balance + Token Logo Chips */}
              <div className="my-2 sm:my-3 space-y-2.5 sm:space-y-3">
                <div>
                  <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Total Stablecoin Balance
                  </span>
                  <div className="flex items-baseline gap-2 mt-0.5">
                    <span className="text-2xl sm:text-4xl font-black font-display text-slate-900 tracking-tight">
                      ${totalUsd}
                    </span>
                    <span className="text-[11px] sm:text-xs font-bold text-blue-600 uppercase">
                      USD
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                  <div
                    title="USDC Balance"
                    className="px-2.5 sm:px-3 py-1.5 rounded-xl bg-white/90 border border-blue-100 shadow-2xs flex items-center gap-1.5 sm:gap-2"
                  >
                    <UsdcLogo className="w-4 h-4 shrink-0" />
                    <span className="text-xs font-black font-mono text-slate-900">
                      ${balances.usdc}
                    </span>
                  </div>

                  <div
                    title="USDT Balance"
                    className="px-2.5 sm:px-3 py-1.5 rounded-xl bg-white/90 border border-emerald-200/80 shadow-2xs flex items-center gap-1.5 sm:gap-2"
                  >
                    <UsdtLogo className="w-4 h-4 shrink-0" />
                    <span className="text-xs font-black font-mono text-slate-900">
                      ${balances.usdt}
                    </span>
                  </div>

                  <div
                    title={`${nativeSymbol} Balance`}
                    className="px-2.5 sm:px-3 py-1.5 rounded-xl bg-white/90 border border-sky-200/80 shadow-2xs flex items-center gap-1.5 sm:gap-2"
                  >
                    {isAvalanche ? (
                      <AvaxLogo className="w-4 h-4 shrink-0" />
                    ) : (
                      <EthLogo className="w-4 h-4 shrink-0" />
                    )}
                    <span className="text-xs font-bold font-mono text-slate-800">
                      {balances.avax}
                    </span>
                  </div>
                </div>
              </div>

              {/* Bottom Row: Cardholder + Address + Copy */}
              <div className="pt-2.5 sm:pt-3 border-t border-blue-200/60 flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    {roleLabel} Account
                  </p>
                  <p className="text-xs sm:text-sm font-bold text-slate-900 truncate max-w-[160px] sm:max-w-[220px]">
                    {holderName}
                  </p>
                </div>

                <div className="flex items-center gap-1.5 sm:gap-2">
                  <div className="px-2.5 sm:px-3 py-1.5 rounded-xl bg-white/90 border border-blue-100 text-[11px] sm:text-xs font-mono font-semibold text-slate-700">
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
            className="absolute inset-0 rounded-[22px] sm:rounded-[26px] overflow-hidden border border-blue-200/90 shadow-[0_20px_50px_rgba(37,99,235,0.14)] bg-white"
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
              <div className="h-9 w-full bg-gradient-to-r from-blue-600 via-sky-500 to-cyan-500 px-4 sm:px-7 flex items-center justify-between text-white shrink-0">
                <div className="flex items-center gap-2 text-xs font-bold">
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  <span className="truncate">Passkey Smart Wallet</span>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setFlipped(false);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/20 hover:bg-white/30 text-[11px] font-bold transition-colors cursor-pointer shrink-0"
                >
                  <RotateCw className="w-3 h-3" />
                  <span>Front</span>
                </button>
              </div>

              {/* Back Content: QR + Full Address */}
              <div className="flex-1 p-4 sm:p-6 flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-5">
                {hasPasskey && smartAccountAddress ? (
                  <>
                    <div className="bg-white p-2 rounded-2xl border border-blue-200 shadow-sm shrink-0">
                      <img
                        src={`https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${encodeURIComponent(
                          smartAccountAddress
                        )}`}
                        alt="Wallet QR Code"
                        className="w-24 h-24 sm:w-32 sm:h-32 object-contain"
                      />
                    </div>
                    <div className="min-w-0 flex-1 w-full space-y-2 text-center sm:text-left">
                      <div>
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-blue-700 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded-full">
                          <QrCode className="w-3 h-3" /> Deposit &amp; Receive
                        </span>
                        <p className="font-mono text-[10px] sm:text-xs font-semibold text-slate-800 break-all mt-1.5 bg-white/90 p-2 sm:p-2.5 rounded-xl border border-blue-100">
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
                  <div className="w-full flex flex-col items-center justify-center text-center space-y-2 bg-white/90 border border-blue-100 rounded-2xl p-4 sm:p-5">
                    <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                      <Fingerprint className="w-5 h-5" />
                    </div>
                    <p className="text-sm font-bold text-slate-900">
                      Passkey Not Activated Yet
                    </p>
                    <p className="text-xs text-slate-500 max-w-sm">
                      Activate your hardware Passkey below to unlock your permanent Smart Wallet address and QR code.
                    </p>
                  </div>
                )}
              </div>

              <div className="px-4 sm:px-7 pb-2.5 sm:pb-3 flex items-center justify-between text-[10px] sm:text-[11px] text-slate-500 font-medium">
                <span>Protected by WebAuthn Biometrics</span>
                <span>Tap card to flip</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
