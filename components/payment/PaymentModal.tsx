"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  X,
  Loader2,
  ShieldCheck,
  Fingerprint,
  Sparkles,
  ExternalLink,
  Copy,
  Check,
  KeyRound,
} from "lucide-react";
import toast from "react-hot-toast";
import { useSession } from "next-auth/react";
import {
  registerPasskeySmartAccount,
  executePasskeyEscrowPayment,
  sendTokenWithSmartAccount,
  fetchSmartAccountBalances,
  type SmartAccountState,
} from "@/lib/crypto/smartAccount";
import { getNetworkConfig, getExplorerTxLink } from "@/lib/crypto/networkConfig";

interface PaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  amount: number;
  token?: "USDT" | "USDC";
  gigTitle: string;
  bookingDate: string;
  bookingId?: string;
  guideAddress?: string;
  paymentMode?: "escrow" | "treasury";
  onConfirm?: (txHash: string, network: string) => void;
}

const USDCLogo = (
  <img
    src="https://upload.wikimedia.org/wikipedia/commons/thumb/4/4a/Circle_USDC_Logo.svg/1280px-Circle_USDC_Logo.svg.png"
    alt="USDC"
    className="w-5 h-5 object-contain flex-shrink-0"
  />
);

const USDTLogo = (
  <img
    src="https://upload.wikimedia.org/wikipedia/commons/0/01/USDT_Logo.png"
    alt="USDT"
    className="w-5 h-5 object-contain flex-shrink-0"
  />
);

const EthLogo = (
  <svg viewBox="0 0 256 417" className="w-4 h-4 flex-shrink-0" aria-label="ETH">
    <path fill="#627EEA" d="M127.961 0l-2.795 9.5v275.668l2.795 2.79 127.962-75.638z" />
    <path fill="#8C8C8C" d="M127.962 0L0 212.32l127.962 75.639V154.158z" />
    <path fill="#627EEA" d="M127.961 312.187l-1.575 1.92v98.199l1.575 4.601L256 236.587z" />
    <path fill="#8C8C8C" d="M127.962 416.905v-104.72L0 236.585z" />
    <path fill="#3C3C3B" d="M127.961 287.958l127.96-75.637-127.96-58.162z" />
    <path fill="#627EEA" d="M0 212.32l127.96 75.638v-133.8z" />
  </svg>
);

const AvaxLogo = (
  <img
    src="https://cryptologos.cc/logos/avalanche-avax-logo.png?v=032"
    alt="AVAX"
    className="w-4 h-4 object-contain flex-shrink-0"
  />
);

const NetworkLogo = getNetworkConfig().networkKey === "sepolia" ? EthLogo : AvaxLogo;

export default function PaymentModal({
  isOpen,
  onClose,
  amount,
  token = "USDC",
  gigTitle,
  bookingDate,
  bookingId,
  guideAddress,
  paymentMode = "escrow",
  onConfirm,
}: PaymentModalProps) {
  const { data: session } = useSession();
  const user = session?.user as any;

  const [selectedToken, setSelectedToken] = useState<"USDT" | "USDC">(token);
  const [step, setStep] = useState<"pay" | "verifying" | "success" | "error">("pay");
  const [loadingAccount, setLoadingAccount] = useState(true);
  const [smartAccount, setSmartAccount] = useState<SmartAccountState | null>(null);
  const [balances, setBalances] = useState<{ avax: string; usdc: string; usdt: string }>({
    avax: "0.0000",
    usdc: "0.00",
    usdt: "0.00",
  });
  const [copied, setCopied] = useState(false);

  const [showManual, setShowManual] = useState(false);
  const [inputTxHash, setInputTxHash] = useState("");
  const [txHash, setTxHash] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [verifyStage, setVerifyStage] = useState<1 | 2 | 3>(1);

  const loadSmartAccount = async () => {
    setLoadingAccount(true);
    try {
      const res = await fetch("/api/wallet/smart-account", { cache: "no-store" });
      if (res.ok) {
        const data: SmartAccountState = await res.json();
        setSmartAccount(data);
        if (data.smartAccountAddress) {
          fetchSmartAccountBalances(data.smartAccountAddress)
            .then(setBalances)
            .catch(() => {});
        }
      }
    } catch (err) {
      console.error("Failed to load Smart Account:", err);
    } finally {
      setLoadingAccount(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      setStep("pay");
      setError(null);
      setTxHash(null);
      loadSmartAccount();
    }
  }, [isOpen]);

  const handleModalClose = () => {
    // Never allow closing or deleting the booking while an on-chain transaction is in flight
    if (step === "verifying") {
      toast("Please wait while your transaction is confirming on-chain.");
      return;
    }
    if (step !== "success" && step !== "error" && bookingId && !bookingId.startsWith("BK_")) {
      fetch(`/api/bookings/${bookingId}`, { method: "DELETE" }).catch(() => {});
    }
    onClose();
  };

  if (!isOpen) return null;

  const handleCopyAddress = () => {
    if (!smartAccount?.smartAccountAddress) return;
    navigator.clipboard.writeText(smartAccount.smartAccountAddress);
    setCopied(true);
    toast.success("Smart Account address copied!");
    setTimeout(() => setCopied(false), 1800);
  };

  const handlePayWithPasskey = async () => {
    const numAmount = Number(amount) || 0;
    if (numAmount <= 0) {
      toast.error("Invalid payment amount");
      return;
    }

    setStep("verifying");
    setVerifyStage(1);
    setError(null);
    const toastId = toast.loading("Preparing Passkey Smart Account...");

    try {
      let activeAccount = smartAccount;

      // Auto-register Passkey if user hasn't created one yet
      if (
        !activeAccount?.hasPasskey ||
        !activeAccount.passkeyCredentialId ||
        !activeAccount.passkeyPublicKeyX ||
        !activeAccount.passkeyPublicKeyY ||
        !activeAccount.smartAccountAddress
      ) {
        toast.loading("Create your Passkey (Fingerprint / FaceID / PIN)...", { id: toastId });
        const reg = await registerPasskeySmartAccount(
          user?.id || user?.email || "guidebloc-user",
          user?.email || "user@guidebloc.com",
          user?.name || "GuideBloc User"
        );

        const saveRes = await fetch("/api/wallet/smart-account", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "register_passkey",
            credentialId: reg.credentialId,
            publicKeyX: reg.publicKeyX,
            publicKeyY: reg.publicKeyY,
            smartAccountAddress: reg.smartAccountAddress,
          }),
        });

        if (!saveRes.ok) {
          const errData = await saveRes.json();
          throw new Error(errData.message || "Failed to save Passkey Smart Account.");
        }

        activeAccount = {
          smartAccountAddress: reg.smartAccountAddress,
          walletAddress: reg.smartAccountAddress,
          hasPasskey: true,
          passkeyCredentialId: reg.credentialId,
          passkeyPublicKeyX: reg.publicKeyX,
          passkeyPublicKeyY: reg.publicKeyY,
          recoveryGuardianAddress: activeAccount?.recoveryGuardianAddress || null,
          recoveryEmail: activeAccount?.recoveryEmail || null,
          isSmartAccountDeployed: false,
        };
        setSmartAccount(activeAccount);
      }

      setVerifyStage(2);
      toast.loading(`Confirm ${selectedToken} payment with your Passkey...`, { id: toastId });

      const result =
        paymentMode === "treasury"
          ? await sendTokenWithSmartAccount({
              token: selectedToken,
              toAddress: getNetworkConfig().treasuryAddress,
              amountUSD: numAmount,
              smartAccountAddress: activeAccount.smartAccountAddress!,
              passkeyCredentialId: activeAccount.passkeyCredentialId!,
              passkeyPublicKeyX: activeAccount.passkeyPublicKeyX!,
              passkeyPublicKeyY: activeAccount.passkeyPublicKeyY!,
              isSmartAccountDeployed: Boolean(activeAccount.isSmartAccountDeployed),
            })
          : await executePasskeyEscrowPayment({
              bookingId: bookingId || `BK_${Date.now()}`,
              amountUSD: numAmount,
              token: selectedToken,
              guideAddress: guideAddress || "",
              smartAccountAddress: activeAccount.smartAccountAddress!,
              passkeyCredentialId: activeAccount.passkeyCredentialId!,
              passkeyPublicKeyX: activeAccount.passkeyPublicKeyX!,
              passkeyPublicKeyY: activeAccount.passkeyPublicKeyY!,
              isSmartAccountDeployed: Boolean(activeAccount.isSmartAccountDeployed),
            });

      if (result.deployedNow) {
        fetch("/api/wallet/smart-account", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "mark_deployed" }),
        }).catch(() => {});
      }

      setVerifyStage(3);
      setTxHash(result.txHash);
      toast.dismiss(toastId);
      setStep("success");
      onConfirm?.(result.txHash, getNetworkConfig().networkKey);
      toast.success(
        paymentMode === "treasury"
          ? `${selectedToken} payment confirmed!`
          : `${selectedToken} payment secured in Escrow!`
      );
    } catch (payErr: any) {
      toast.dismiss(toastId);
      console.error("Passkey Smart Account payment error:", payErr);
      const rawMsg = payErr?.message || "Passkey payment was not completed.";
      const isWebAuthnMismatch =
        payErr?.name === "NotAllowedError" ||
        rawMsg.toLowerCase().includes("timed out or was not allowed") ||
        rawMsg.toLowerCase().includes("notallowederror");

      setError(
        isWebAuthnMismatch
          ? "No matching Passkey was found on this browser/domain, or the prompt was cancelled. You can re-register a Passkey for this device below."
          : rawMsg
      );
      setStep("error");

      const isPreSubmitFailure =
        isWebAuthnMismatch ||
        rawMsg.toLowerCase().includes("insufficient") ||
        rawMsg.toLowerCase().includes("simulation failed") ||
        rawMsg.toLowerCase().includes("not configured") ||
        rawMsg.toLowerCase().includes("cannot book");

      if (
        isPreSubmitFailure &&
        paymentMode !== "treasury" &&
        bookingId &&
        !bookingId.startsWith("BK_")
      ) {
        fetch(`/api/bookings/${bookingId}`, { method: "DELETE" }).catch(() => {});
      }
    }
  };

  const handleReregisterPasskey = async () => {
    const toastId = toast.loading("Creating a new Passkey for this device...");
    try {
      const userId = (session?.user as any)?.id || (session?.user as any)?.email || "guidebloc-user";
      const userEmail = (session?.user as any)?.email || "user@guidebloc.com";
      const userName = (session?.user as any)?.name || "GuideBloc Traveler";
      const reg = await registerPasskeySmartAccount(userId, userEmail, userName);

      const saveRes = await fetch("/api/wallet/smart-account", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "register_passkey",
          credentialId: reg.credentialId,
          publicKeyX: reg.publicKeyX,
          publicKeyY: reg.publicKeyY,
          smartAccountAddress: reg.smartAccountAddress,
        }),
      });

      if (!saveRes.ok) {
        const errData = await saveRes.json();
        throw new Error(errData.message || "Failed to update Passkey.");
      }

      setSmartAccount({
        smartAccountAddress: reg.smartAccountAddress,
        walletAddress: reg.smartAccountAddress,
        hasPasskey: true,
        passkeyCredentialId: reg.credentialId,
        passkeyPublicKeyX: reg.publicKeyX,
        passkeyPublicKeyY: reg.publicKeyY,
        recoveryGuardianAddress: smartAccount?.recoveryGuardianAddress || null,
        recoveryEmail: smartAccount?.recoveryEmail || null,
        isSmartAccountDeployed: false,
      });

      toast.success("Passkey registered on this device! Click Pay to continue.", { id: toastId });
      setError(null);
      setStep("pay");
    } catch (err: any) {
      toast.error(err?.message || "Failed to register Passkey.", { id: toastId });
    }
  };

  const handleVerifyManualTxHash = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputTxHash.trim() || inputTxHash.length < 10) {
      toast.error("Please enter a valid Transaction Hash (0x...)");
      return;
    }

    setStep("verifying");
    setVerifyStage(1);
    setError(null);
    const toastId = toast.loading("Verifying transaction...");

    try {
      setTimeout(() => setVerifyStage(2), 1000);
      const res = await fetch("/api/payments/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bookingId,
          txHash: inputTxHash.trim(),
          token: selectedToken,
          network: "avalanche",
        }),
      });
      const data = await res.json();
      toast.dismiss(toastId);

      if (res.ok && data.success) {
        setVerifyStage(3);
        setTxHash(inputTxHash.trim());
        setStep("success");
        onConfirm?.(inputTxHash.trim(), "avalanche");
        toast.success("Payment verified on-chain!");
      } else {
        setError(data.message || "On-chain verification failed.");
        setStep("error");
      }
    } catch {
      toast.dismiss(toastId);
      setError("Network error while verifying transaction.");
      setStep("error");
    }
  };

  const selectedBalance = selectedToken === "USDT" ? balances.usdt : balances.usdc;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-dark-950/75 backdrop-blur-md p-3 sm:p-4 animate-in fade-in duration-200 overflow-y-auto">
      <div className="bg-white rounded-[28px] max-w-lg w-full shadow-2xl border border-dark-200/80 overflow-hidden animate-in zoom-in-95 duration-200 my-auto">
        {/* Top BG.webp Hero Header */}
        <div className="relative overflow-hidden">
          <img
            src="/assets/BG.webp"
            alt=""
            aria-hidden="true"
            className="absolute inset-0 w-full h-full object-cover object-center pointer-events-none"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-slate-900/65 via-slate-900/40 to-white pointer-events-none" />

          <div className="relative z-10 p-5 sm:p-6 pb-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/90 text-blue-700 text-[10px] font-bold uppercase tracking-wider mb-1.5 shadow-xs">
                  <ShieldCheck className="w-3.5 h-3.5" /> 100% Escrow Protected
                </div>
                <h3 className="text-lg sm:text-xl font-black text-white drop-shadow-sm leading-snug font-display">
                  Confirm Tour Payment
                </h3>
              </div>

              {step !== "verifying" && (
                <button
                  onClick={handleModalClose}
                  className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-white/90 border border-white/60 flex items-center justify-center text-slate-700 hover:text-slate-950 hover:bg-white transition-all shadow-xs cursor-pointer"
                  aria-label="Close payment modal"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Itemized Order Summary List */}
        <div className="px-5 sm:px-6 pt-1 pb-2">
          <div className="p-4 bg-slate-50/90 rounded-2xl border border-slate-200/80 space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-500 font-medium">Item</span>
              <span className="font-bold text-slate-900 truncate max-w-[230px] text-right">
                {gigTitle}
              </span>
            </div>

            {bookingDate && (
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-500 font-medium">Tour Date</span>
                <span className="font-semibold text-slate-800">{bookingDate}</span>
              </div>
            )}

            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-500 font-medium">Escrow Protection</span>
              <span className="font-semibold text-emerald-700">Included</span>
            </div>

            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-500 font-medium">Transfer Fee</span>
              <span className="font-semibold text-emerald-700">$0.00 (Sponsored)</span>
            </div>

            <div className="pt-2.5 border-t border-slate-200/80 flex items-center justify-between gap-2">
              <div className="bg-white p-1 rounded-xl flex items-center gap-1 border border-slate-200 shadow-2xs">
                <button
                  type="button"
                  onClick={() => setSelectedToken("USDC")}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                    selectedToken === "USDC"
                      ? "bg-primary/10 text-primary border border-primary/30"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {USDCLogo} USDC
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedToken("USDT")}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                    selectedToken === "USDT"
                      ? "bg-primary/10 text-primary border border-primary/30"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {USDTLogo} USDT
                </button>
              </div>

              <div className="text-right">
                <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Total Due
                </span>
                <span className="text-2xl font-black text-primary font-mono tracking-tight leading-none">
                  ${amount.toFixed(2)} <span className="text-xs font-bold">USD</span>
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-6">
          {step === "pay" && (
            <div className="space-y-4">
              {loadingAccount ? (
                <div className="py-8 flex flex-col items-center justify-center gap-2 text-dark-500">
                  <Loader2 className="w-6 h-6 animate-spin text-primary" />
                  <p className="text-xs font-medium">Loading your Smart Account...</p>
                </div>
              ) : (
                <>
                  {/* Smart Account Info Card */}
                  <div className="p-4 rounded-2xl border border-dark-200 bg-dark-50/50 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-dark-800 flex items-center gap-1.5">
                        <Fingerprint className="w-4 h-4 text-primary" />
                        Your GuideBloc Wallet
                      </span>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          smartAccount?.hasPasskey
                            ? "bg-emerald-500/10 text-emerald-700"
                            : "bg-amber-500/10 text-amber-700"
                        }`}
                      >
                        {smartAccount?.hasPasskey ? "Passkey Ready" : "Passkey Setup Needed"}
                      </span>
                    </div>

                    {smartAccount?.smartAccountAddress && (
                      <div className="flex items-center justify-between bg-white px-3 py-2 rounded-xl border border-dark-200">
                        <span className="font-mono text-xs text-dark-700 truncate">
                          {smartAccount.smartAccountAddress}
                        </span>
                        <button
                          type="button"
                          onClick={handleCopyAddress}
                          className="ml-2 p-1 text-dark-400 hover:text-primary cursor-pointer"
                          title="Copy Smart Account Address"
                        >
                          {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    )}

                    <div className="flex items-center justify-between text-xs pt-1">
                      <span className="text-dark-500">
                        {selectedToken} Balance:{" "}
                        <strong className="text-dark-900 font-mono">
                          {selectedBalance} {selectedToken}
                        </strong>
                      </span>
                      <span className="text-emerald-700 font-semibold flex items-center gap-1">
                        <Sparkles className="w-3 h-3" /> Gasless (No {getNetworkConfig().nativeCurrency.symbol} needed)
                      </span>
                    </div>
                  </div>

                  {/* Primary 1-Click Passkey Pay Button */}
                  <button
                    type="button"
                    onClick={handlePayWithPasskey}
                    className="w-full py-3.5 px-4 rounded-2xl bg-primary hover:bg-primary-600 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-primary/25 transition-all cursor-pointer"
                  >
                    {smartAccount?.hasPasskey ? (
                      <>
                        <Fingerprint className="w-5 h-5" />
                        Pay ${amount.toFixed(2)} {selectedToken} with Passkey
                      </>
                    ) : (
                      <>
                        <KeyRound className="w-5 h-5" />
                        Setup Passkey & Pay ${amount.toFixed(2)} {selectedToken}
                      </>
                    )}
                  </button>

                  <p className="text-[11px] text-center text-dark-400">
                    No external apps required. Sign once with Fingerprint, FaceID, or device PIN.
                  </p>
                </>
              )}
            </div>
          )}

          <AnimatePresence mode="wait">
            {step === "verifying" && (
              <motion.div
                key="verifying"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                transition={{ duration: 0.25 }}
                className="py-10 flex flex-col items-center justify-center text-center space-y-4"
              >
                {/* Spinning Circular Loader */}
                <div className="relative w-16 h-16 flex items-center justify-center">
                  <div className="absolute inset-0 rounded-full border-4 border-blue-100" />
                  <motion.div
                    className="absolute inset-0 rounded-full border-4 border-blue-600 border-t-transparent"
                    animate={{ rotate: 360 }}
                    transition={{ duration: 0.9, repeat: Infinity, ease: "linear" }}
                  />
                  <Fingerprint className="w-6 h-6 text-blue-600" />
                </div>
                <div>
                  <h4 className="font-bold text-dark-900 text-base">
                    {verifyStage === 1
                      ? "Preparing GuideBloc Wallet..."
                      : verifyStage === 2
                      ? "Confirming with your Passkey..."
                      : "Securing Escrow..."}
                  </h4>
                  <p className="text-xs text-dark-500 mt-1">
                    Please approve the Passkey prompt on your device.
                  </p>
                </div>
              </motion.div>
            )}

            {step === "success" && (
              <motion.div
                key="success"
                initial={{ opacity: 0, scale: 0.94 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.94 }}
                transition={{ duration: 0.3 }}
                className="py-4 flex flex-col items-center justify-center text-center space-y-4"
              >
                {/* Animated Checkmark Morph */}
                <div className="w-16 h-16 bg-emerald-50 border-2 border-emerald-200 rounded-full flex items-center justify-center shadow-sm">
                  <motion.svg
                    className="w-8 h-8 text-emerald-600"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth="2.8"
                  >
                    <motion.path
                      initial={{ pathLength: 0 }}
                      animate={{ pathLength: 1 }}
                      transition={{ duration: 0.45, delay: 0.1, ease: "easeOut" }}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M5 13l4 4L19 7"
                    />
                  </motion.svg>
                </div>
                <div>
                  <h4 className="font-bold text-dark-900 text-lg">Payment Confirmed!</h4>
                  <p className="text-xs text-dark-500 mt-1">
                    {paymentMode === "treasury"
                      ? `Your $${amount.toFixed(2)} USD payment is confirmed and a receipt has been sent to your email.`
                      : `Your $${amount.toFixed(2)} USD payment is safely held in Escrow. Your ticket & receipt have been sent to your email.`}
                  </p>
                </div>

                {txHash && (
                  <a
                    href={getExplorerTxLink(txHash)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs text-primary hover:underline font-mono flex items-center gap-1 font-semibold"
                  >
                    View Payment Receipt <ExternalLink className="w-3 h-3" />
                  </a>
                )}
                <button
                  onClick={onClose}
                  className="w-full py-3 bg-dark-900 hover:bg-dark-800 text-white text-xs font-bold rounded-xl cursor-pointer shadow-md"
                >
                  Done &amp; View Booking Details &rarr;
                </button>
              </motion.div>
            )}

            {step === "error" && (
              <motion.div
                key="error"
                initial={{ opacity: 0, scale: 0.94 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.94 }}
                transition={{ duration: 0.3 }}
                className="py-6 flex flex-col items-center justify-center text-center space-y-4"
              >
                {/* Animated Cross (X) Morph */}
                <div className="w-16 h-16 bg-rose-50 border-2 border-rose-200 rounded-full flex items-center justify-center shadow-sm">
                  <motion.svg
                    className="w-8 h-8 text-rose-600"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth="2.8"
                  >
                    <motion.path
                      initial={{ pathLength: 0 }}
                      animate={{ pathLength: 1 }}
                      transition={{ duration: 0.25, delay: 0.05, ease: "easeOut" }}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M6 6l12 12"
                    />
                    <motion.path
                      initial={{ pathLength: 0 }}
                      animate={{ pathLength: 1 }}
                      transition={{ duration: 0.25, delay: 0.2, ease: "easeOut" }}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M18 6l-12 12"
                    />
                  </motion.svg>
                </div>
                <div>
                  <h4 className="font-bold text-dark-900 text-base">Payment Failed</h4>
                  <p className="text-xs text-rose-600 mt-1 max-w-xs mx-auto font-medium break-words">
                    {error}
                  </p>
                  {smartAccount?.smartAccountAddress &&
                    error?.toLowerCase().includes("insufficient") && (
                      <div className="mt-3 p-2.5 bg-slate-50 border border-slate-200 rounded-xl max-w-xs mx-auto text-left">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          Your Smart Account Address
                        </p>
                        <div className="flex items-center justify-between gap-2 mt-1">
                          <span className="text-[11px] font-mono text-slate-700 truncate">
                            {smartAccount.smartAccountAddress}
                          </span>
                          <button
                            type="button"
                            onClick={handleCopyAddress}
                            className="shrink-0 px-2 py-1 rounded-lg bg-white border border-slate-200 text-[10px] font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
                          >
                            {copied ? "Copied" : "Copy"}
                          </button>
                        </div>
                      </div>
                    )}
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setStep("pay")}
                    className="px-5 py-2.5 rounded-xl bg-primary text-white text-xs font-bold hover:bg-primary-600 cursor-pointer shadow-sm"
                  >
                    Try Again
                  </button>
                  {!smartAccount?.isSmartAccountDeployed &&
                    !error?.toLowerCase().includes("insufficient") &&
                    !error?.toLowerCase().includes("cannot replace") && (
                      <button
                        type="button"
                        onClick={handleReregisterPasskey}
                        className="px-5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-700 text-xs font-bold hover:bg-slate-50 cursor-pointer shadow-sm"
                      >
                        Re-register Passkey on This Device
                      </button>
                    )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Network Footer Bar (Bottom) */}
        <div className="px-5 sm:px-6 py-3 bg-slate-50 border-t border-slate-200/80 flex items-center justify-between text-xs">
          <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
            Network
          </span>
          <div className="inline-flex items-center gap-1.5 font-bold text-slate-700">
            {NetworkLogo}
            <span>{getNetworkConfig().badgeLabel}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
