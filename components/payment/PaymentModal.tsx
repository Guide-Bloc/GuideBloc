"use client";

import { useState, useEffect } from "react";
import {
  X,
  Loader2,
  CheckCircle2,
  AlertCircle,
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
import DotsLoader from "@/components/ui/DotsLoader";
import {
  registerPasskeySmartAccount,
  executePasskeyEscrowPayment,
  sendTokenWithSmartAccount,
  fetchSmartAccountBalances,
  type SmartAccountState,
} from "@/lib/crypto/smartAccount";
import { getNetworkConfig, getExplorerTxLink } from "@/lib/crypto/networkConfig";
import TourismTicket from "@/components/bookings/TourismTicket";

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
      const res = await fetch("/api/wallet/smart-account");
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
    if (step !== "success" && bookingId && !bookingId.startsWith("BK_")) {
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
      setError(payErr?.message || "Passkey payment was not completed.");
      setStep("error");

      if (paymentMode !== "treasury" && bookingId && !bookingId.startsWith("BK_")) {
        fetch(`/api/bookings/${bookingId}`, { method: "DELETE" }).catch(() => {});
      }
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
        {/* Header */}
        <div className="p-5 sm:p-6 border-b border-dark-100 bg-white">
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-primary/10 text-primary text-[10px] font-bold uppercase tracking-wider mb-1">
                <ShieldCheck className="w-3.5 h-3.5" /> 100% Escrow Protected
              </div>
              <h3 className="text-base sm:text-lg font-bold text-dark-900 leading-snug">
                Pay with Passkey Smart Account
              </h3>
            </div>

            <button
              onClick={handleModalClose}
              className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-dark-50 border border-dark-200 flex items-center justify-center text-dark-500 hover:text-dark-900 hover:bg-dark-100 transition-all cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Order Summary & Token Switcher */}
          <div className="mt-4 p-4 bg-dark-50 rounded-2xl border border-dark-100 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-dark-500 uppercase tracking-wider">
                Network:
              </span>
              <div className="bg-white px-3 py-1.5 rounded-xl flex items-center gap-2 border border-dark-200 shadow-sm text-xs font-bold text-dark-900">
                {NetworkLogo} {getNetworkConfig().badgeLabel}
              </div>
            </div>

            <div className="pt-3 border-t border-dark-200/60 flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-[11px] font-semibold text-dark-400 uppercase tracking-wider">
                  Tour Experience
                </p>
                <p className="font-bold text-dark-900 text-sm truncate max-w-[150px] sm:max-w-[230px] mt-0.5">
                  {gigTitle}
                </p>
              </div>

              <div className="flex items-center gap-3">
                <div className="bg-white p-1 rounded-xl flex items-center gap-1 border border-dark-200 shadow-sm">
                  <button
                    type="button"
                    onClick={() => setSelectedToken("USDC")}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                      selectedToken === "USDC"
                        ? "bg-primary/10 text-primary border border-primary/30"
                        : "text-dark-600 hover:text-dark-900"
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
                        : "text-dark-600 hover:text-dark-900"
                    }`}
                  >
                    {USDTLogo} USDT
                  </button>
                </div>

                <div className="text-right">
                  <span className="text-2xl sm:text-3xl font-black text-primary font-mono tracking-tight block leading-none">
                    ${amount.toFixed(2)}
                  </span>
                </div>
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
                        Your Safe Smart Account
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
                    No MetaMask or browser extension required. Sign once with Fingerprint, FaceID, or device PIN.
                  </p>

                  {/* Optional Manual TxHash Verification Toggle */}
                  <div className="pt-2 border-t border-dark-100 text-center">
                    <button
                      type="button"
                      onClick={() => setShowManual((v) => !v)}
                      className="text-xs font-semibold text-dark-500 hover:text-primary cursor-pointer"
                    >
                      {showManual ? "Hide Manual TxHash Verification" : "Already sent from an exchange? Verify TxHash"}
                    </button>

                    {showManual && (
                      <form onSubmit={handleVerifyManualTxHash} className="mt-3 flex gap-2">
                        <input
                          type="text"
                          value={inputTxHash}
                          onChange={(e) => setInputTxHash(e.target.value)}
                          placeholder="Paste 0x... Transaction Hash"
                          className="flex-1 px-3 py-2 rounded-xl border border-dark-200 text-xs font-mono outline-none focus:border-primary"
                        />
                        <button
                          type="submit"
                          className="px-4 py-2 rounded-xl bg-dark-900 text-white text-xs font-bold hover:bg-dark-800 cursor-pointer"
                        >
                          Verify
                        </button>
                      </form>
                    )}
                  </div>
                </>
              )}
            </div>
          )}

          {step === "verifying" && (
            <div className="py-10 flex flex-col items-center justify-center text-center space-y-4">
              <DotsLoader />
              <div>
                <h4 className="font-bold text-dark-900 text-base">
                  {verifyStage === 1
                    ? "Preparing Smart Account..."
                    : verifyStage === 2
                    ? "Confirming via Smart Account Relayer..."
                    : "Finalizing Escrow..."}
                </h4>
                <p className="text-xs text-dark-500 mt-1">
                  Please approve the Passkey prompt on your device.
                </p>
              </div>
            </div>
          )}

          {step === "success" && (
            <div className="py-4 flex flex-col items-center justify-center text-center space-y-4 animate-in fade-in duration-200">
              <div className="w-12 h-12 bg-emerald-500/10 text-emerald-600 rounded-full flex items-center justify-center">
                <CheckCircle2 className="w-7 h-7" />
              </div>
              <div>
                <h4 className="font-bold text-dark-900 text-lg">Payment Successfully Verified!</h4>
                <p className="text-xs text-dark-500 mt-1">
                  {paymentMode === "treasury"
                    ? `Your ${selectedToken} payment is confirmed on-chain and a confirmation email has been sent to your Gmail.`
                    : `Your ${selectedToken} funds are locked in Escrow. Your PDF receipt & Google Calendar invite have been sent to your email.`}
                </p>
              </div>

              {paymentMode !== "treasury" && (
                <TourismTicket
                  bookingId={bookingId || "CONFIRMED"}
                  tourTitle={gigTitle}
                  bookingDate={bookingDate}
                  totalPriceUSD={amount}
                  tokenSymbol={selectedToken}
                  status="CONFIRMED"
                  touristName={(session?.user as any)?.name || "Traveler"}
                  txHash={txHash}
                  compact
                />
              )}

              {txHash && (
                <a
                  href={getExplorerTxLink(txHash)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs text-primary hover:underline font-mono flex items-center gap-1 font-semibold"
                >
                  View on Block Explorer <ExternalLink className="w-3 h-3" />
                </a>
              )}
              <button
                onClick={onClose}
                className="w-full py-3 bg-dark-900 hover:bg-dark-800 text-white text-xs font-bold rounded-xl cursor-pointer shadow-md"
              >
                Done & View Booking Details &rarr;
              </button>
            </div>
          )}

          {step === "error" && (
            <div className="py-8 flex flex-col items-center justify-center text-center space-y-4 animate-in fade-in duration-200">
              <div className="w-14 h-14 bg-red-500/10 text-red-600 rounded-full flex items-center justify-center">
                <AlertCircle className="w-8 h-8" />
              </div>
              <div>
                <h4 className="font-bold text-dark-900 text-base">Payment Failed</h4>
                <p className="text-xs text-red-600 mt-1 max-w-xs mx-auto font-medium">{error}</p>
              </div>
              <button
                type="button"
                onClick={() => setStep("pay")}
                className="px-6 py-2.5 rounded-xl bg-primary text-white text-xs font-bold hover:bg-primary-600 cursor-pointer"
              >
                Try Again
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
