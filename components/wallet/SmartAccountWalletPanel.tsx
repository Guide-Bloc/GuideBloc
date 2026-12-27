"use client";

import { useState, useEffect, useCallback } from "react";
import { useSession } from "next-auth/react";
import toast from "react-hot-toast";
import {
  ShieldCheck,
  Fingerprint,
  Copy,
  Check,
  RefreshCw,
  ExternalLink,
  KeyRound,
  LifeBuoy,
  Loader2,
  CheckCircle2,
  Sparkles,
  Send,
  QrCode,
  X,
} from "lucide-react";
import {
  registerPasskeySmartAccount,
  fetchSmartAccountBalances,
  sendTokenWithSmartAccount,
  getRecoveryModuleInfo,
  type SmartAccountState,
} from "@/lib/crypto/smartAccount";
import { getNetworkConfig, getExplorerAddressLink, getExplorerTxLink } from "@/lib/crypto/networkConfig";
import InteractiveWalletCard from "@/components/wallet/InteractiveWalletCard";
import { pushNotification } from "@/lib/notifications";

interface SmartAccountWalletPanelProps {
  roleLabel: "Tourist" | "Tour Guide";
}

export default function SmartAccountWalletPanel({ roleLabel }: SmartAccountWalletPanelProps) {
  const { data: session } = useSession();
  const user = session?.user as any;

  const [loading, setLoading] = useState(true);
  const [account, setAccount] = useState<SmartAccountState | null>(null);
  const [balances, setBalances] = useState({ avax: "0.0000", usdc: "0.00", usdt: "0.00" });
  const [refreshingBal, setRefreshingBal] = useState(false);
  const [copied, setCopied] = useState(false);
  const [showQrModal, setShowQrModal] = useState(false);

  const [activatingPasskey, setActivatingPasskey] = useState(false);

  // Recovery configuration state
  const [recoveryEmail, setRecoveryEmail] = useState("");
  const [guardianAddress, setGuardianAddress] = useState("");
  const [savingRecovery, setSavingRecovery] = useState(false);

  // Recover on new device state
  const [showRecoverForm, setShowRecoverForm] = useState(false);
  const [recoverVerifyInput, setRecoverVerifyInput] = useState("");
  const [recovering, setRecovering] = useState(false);

  // Gasless Send / Withdraw state
  const [sendToken, setSendToken] = useState<"USDC" | "USDT">("USDC");
  const [sendToAddress, setSendToAddress] = useState("");
  const [sendAmount, setSendAmount] = useState("");
  const [sendingToken, setSendingToken] = useState(false);
  const [lastSendTxHash, setLastSendTxHash] = useState<string | null>(null);

  const netCfg = getNetworkConfig();
  const recoveryInfo = getRecoveryModuleInfo();

  const loadAccount = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await fetch("/api/wallet/smart-account", { cache: "no-store" });
      if (res.ok) {
        const data: SmartAccountState = await res.json();
        setAccount(data);
        setRecoveryEmail(data.recoveryEmail || "");
        setGuardianAddress(data.recoveryGuardianAddress || "");

        if (data.smartAccountAddress) {
          const bal = await fetchSmartAccountBalances(data.smartAccountAddress);
          setBalances(bal);
        }
      }
    } catch (err) {
      console.error("Failed to load wallet:", err);
      toast.error("Failed to load GuideBloc Wallet details.");
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAccount();
  }, [loadAccount]);

  const handleRefreshBalances = async () => {
    if (!account?.smartAccountAddress) return;
    setRefreshingBal(true);
    try {
      const bal = await fetchSmartAccountBalances(account.smartAccountAddress);
      setBalances(bal);
      toast.success("Balances refreshed!");
    } catch {
      toast.error("Could not refresh balances.");
    } finally {
      setRefreshingBal(false);
    }
  };

  const handleCopy = () => {
    if (!account?.smartAccountAddress) return;
    navigator.clipboard.writeText(account.smartAccountAddress);
    setCopied(true);
    toast.success("Wallet address copied!");
    setTimeout(() => setCopied(false), 1800);
  };

  const handleSetupPasskey = async () => {
    setActivatingPasskey(true);
    const toastId = toast.loading("Creating your Passkey (Fingerprint / FaceID / PIN)...");
    try {
      const reg = await registerPasskeySmartAccount(
        user?.id || user?.email || "guidebloc-user",
        user?.email || "user@guidebloc.com",
        user?.name || "GuideBloc User"
      );

      const res = await fetch("/api/wallet/smart-account", {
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

      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Failed to bind Passkey.");

      const resolvedAddress = data.smartAccountAddress || reg.smartAccountAddress;
      // Immediately update UI state so user never has to refresh
      setAccount((prev) => ({
        smartAccountAddress: resolvedAddress,
        walletAddress: resolvedAddress,
        hasPasskey: true,
        passkeyCredentialId: reg.credentialId,
        passkeyPublicKeyX: reg.publicKeyX,
        passkeyPublicKeyY: reg.publicKeyY,
        recoveryGuardianAddress: prev?.recoveryGuardianAddress ?? null,
        recoveryEmail: prev?.recoveryEmail ?? null,
        isSmartAccountDeployed: prev?.isSmartAccountDeployed ?? false,
      }));

      toast.success("Passkey Wallet activated!", { id: toastId });
      pushNotification({
        title: "Passkey Activated",
        message: "Your GuideBloc Wallet Passkey is now active and ready to use.",
        type: "success",
      });

      fetchSmartAccountBalances(resolvedAddress)
        .then((bal) => setBalances(bal))
        .catch(() => {});
      await loadAccount(true);
    } catch (err: any) {
      toast.error(err?.message || "Passkey setup cancelled.", { id: toastId });
    } finally {
      setActivatingPasskey(false);
    }
  };

  const handleSaveRecovery = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingRecovery(true);
    try {
      const res = await fetch("/api/wallet/smart-account", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "set_recovery",
          recoveryEmail: recoveryEmail.trim() || null,
          recoveryGuardianAddress: guardianAddress.trim() || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Failed to save recovery settings.");

      toast.success("Recovery Guardian settings saved!");
      pushNotification({
        title: "Recovery Settings Saved",
        message: "Your wallet recovery backup settings have been updated.",
        type: "success",
      });
      await loadAccount(true);
    } catch (err: any) {
      toast.error(err?.message || "Could not save recovery settings.");
    } finally {
      setSavingRecovery(false);
    }
  };

  const handleRecoverAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recoverVerifyInput.trim()) {
      toast.error("Enter your configured Recovery Email or Guardian Address.");
      return;
    }

    setRecovering(true);
    const toastId = toast.loading("Verifying recovery & creating replacement Passkey...");
    try {
      const reg = await registerPasskeySmartAccount(
        user?.id || user?.email || "guidebloc-user",
        user?.email || "user@guidebloc.com",
        user?.name || "GuideBloc User"
      );

      const res = await fetch("/api/wallet/smart-account", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "recover_account",
          verificationValue: recoverVerifyInput.trim(),
          credentialId: reg.credentialId,
          publicKeyX: reg.publicKeyX,
          publicKeyY: reg.publicKeyY,
          smartAccountAddress: reg.smartAccountAddress,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Account recovery failed.");

      toast.success("Wallet recovered with your new Passkey!", { id: toastId });
      pushNotification({
        title: "Wallet Recovered",
        message: "Your GuideBloc Wallet has been linked to your new Passkey.",
        type: "success",
      });
      setShowRecoverForm(false);
      setRecoverVerifyInput("");
      await loadAccount(true);
    } catch (err: any) {
      toast.error(err?.message || "Recovery failed.", { id: toastId });
    } finally {
      setRecovering(false);
    }
  };

  if (loading) {
    return (
      <div className="card p-10 flex flex-col items-center justify-center gap-3 text-dark-500">
        <Loader2 className="w-7 h-7 animate-spin text-primary" />
        <p className="text-sm font-medium">Loading your GuideBloc Wallet...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-dark-900">{roleLabel} Wallet</h1>
          <p className="text-sm text-dark-500">
            Powered by GuideBloc Passkey Security — no external apps or browser extensions required.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/90 border border-blue-200/80 text-blue-700 shadow-xs text-xs font-bold self-start sm:self-auto">
          <Sparkles className="w-3.5 h-3.5" /> {/testnet|sepolia|fuji|sandbox/i.test(netCfg.badgeLabel) ? "Sandbox USD Account" : "Protected USD Account"}
        </span>
      </div>

      {/* Interactive 3D Flippable Wallet Card */}
      <InteractiveWalletCard
        holderName={user?.name || "GuideBloc User"}
        roleLabel={roleLabel}
        networkLabel={netCfg.badgeLabel}
        nativeSymbol={netCfg.nativeCurrency.symbol}
        smartAccountAddress={account?.smartAccountAddress}
        hasPasskey={Boolean(account?.hasPasskey)}
        balances={balances}
        explorerUrl={
          account?.smartAccountAddress
            ? getExplorerAddressLink(account.smartAccountAddress)
            : undefined
        }
        refreshing={refreshingBal}
        onRefresh={handleRefreshBalances}
        onCopyAddress={handleCopy}
        copied={copied}
      />

      {/* Passkey activation notice when not yet activated */}
      {!account?.hasPasskey && (
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs space-y-1">
          <p className="font-bold">Step 1: Activate your Passkey Security before depositing funds</p>
          <p className="leading-relaxed text-amber-800">
            To protect your funds, your permanent deposit address (Copy &amp; QR Code) is only unlocked after you activate your device Passkey below.
          </p>
        </div>
      )}

      {/* Passkey Biometric Signer & Recovery Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Passkey Card */}
        <div className="card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-dark-900 flex items-center gap-2">
              <Fingerprint className="w-5 h-5 text-primary" /> Passkey Signer
            </h3>
            {account?.hasPasskey ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-700 text-xs font-bold">
                <CheckCircle2 className="w-3.5 h-3.5" /> Active
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-500/10 text-amber-700 text-xs font-bold">
                Not Set Up
              </span>
            )}
          </div>

          <p className="text-xs text-dark-500 leading-relaxed">
            Your Passkey replaces passwords and recovery phrases. Approve escrow payments in 1 click using Fingerprint, FaceID, Windows Hello, or your device PIN.
          </p>

          <button
            type="button"
            onClick={handleSetupPasskey}
            disabled={activatingPasskey}
            className="w-full py-3 px-4 rounded-xl bg-primary hover:bg-primary-600 text-white text-xs font-bold flex items-center justify-center gap-2 shadow-sm cursor-pointer disabled:opacity-50"
          >
            {activatingPasskey ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <KeyRound className="w-4 h-4" />
            )}
            {account?.hasPasskey ? "Re-register / Update Device Passkey" : "Activate Passkey Now"}
          </button>

          {/* Recover on New Device Toggle */}
          <div className="pt-3 border-t border-dark-100">
            <button
              type="button"
              onClick={() => setShowRecoverForm((v) => !v)}
              className="text-xs font-bold text-primary hover:underline cursor-pointer flex items-center gap-1.5"
            >
              <LifeBuoy className="w-3.5 h-3.5" />
              {showRecoverForm ? "Hide Account Recovery" : "Lost your device? Recover Wallet"}
            </button>

            {showRecoverForm && (
              <form onSubmit={handleRecoverAccount} className="mt-3 space-y-2.5 bg-dark-50 p-3.5 rounded-xl border border-dark-200">
                <p className="text-[11px] text-dark-600">
                  Enter your configured <strong>Recovery Email</strong> or <strong>Guardian Address</strong> to bind a new Passkey:
                </p>
                <input
                  type="text"
                  value={recoverVerifyInput}
                  onChange={(e) => setRecoverVerifyInput(e.target.value)}
                  placeholder="Recovery email or 0x... Guardian address"
                  className="w-full px-3 py-2 bg-white border border-dark-200 rounded-xl text-xs outline-none focus:border-primary"
                />
                <button
                  type="submit"
                  disabled={recovering}
                  className="w-full py-2.5 rounded-xl bg-dark-900 hover:bg-dark-800 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  {recovering ? "Recovering..." : "Verify & Create New Passkey"}
                </button>
              </form>
            )}
          </div>
        </div>

        {/* Recovery Guardian Card */}
        <div className="card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-dark-900 flex items-center gap-2">
              <LifeBuoy className="w-5 h-5 text-emerald-600" /> Recovery &amp; Guardian
            </h3>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-dark-100 text-dark-600">
              Safe Social Recovery V2
            </span>
          </div>

          <p className="text-xs text-dark-500 leading-relaxed">
            Set a backup recovery email and/or trusted Guardian address so you can always recover your GuideBloc Wallet if you lose access to your device.
          </p>

          <form onSubmit={handleSaveRecovery} className="space-y-3">
            <div>
              <label className="block text-xs font-bold text-dark-700 mb-1">
                Backup Recovery Email
              </label>
              <input
                type="email"
                value={recoveryEmail}
                onChange={(e) => setRecoveryEmail(e.target.value)}
                placeholder="backup-email@example.com"
                className="w-full px-3 py-2.5 bg-dark-50/50 border border-dark-200 rounded-xl text-xs outline-none focus:border-primary"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-dark-700 mb-1">
                Guardian Wallet Address (Optional, 0x...)
              </label>
              <input
                type="text"
                value={guardianAddress}
                onChange={(e) => setGuardianAddress(e.target.value)}
                placeholder="0x... trusted friend or backup hardware wallet"
                className="w-full px-3 py-2.5 bg-dark-50/50 border border-dark-200 rounded-xl text-xs font-mono outline-none focus:border-primary"
              />
            </div>

            <button
              type="submit"
              disabled={savingRecovery}
              className="w-full py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
            >
              {savingRecovery ? "Saving..." : "Save Recovery Settings"}
            </button>
          </form>

          <p className="text-[10px] text-dark-400 font-mono">
            Module: {recoveryInfo.moduleAddress} ({recoveryInfo.gracePeriodLabel})
          </p>
        </div>
      </div>

      {/* Zero-Fee Send / Withdraw Card */}
      <div className="card p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-bold text-dark-900 flex items-center gap-2">
              <Send className="w-5 h-5 text-primary" /> Send / Withdraw Funds (Zero Fee)
            </h3>
            <p className="text-xs text-dark-500 mt-0.5">
              Transfer USD (USDC/USDT) from your GuideBloc Wallet to any personal payout or Exchange deposit address with <strong>$0 transfer fee</strong>.
            </p>
          </div>
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-700 text-xs font-bold">
            <Sparkles className="w-3.5 h-3.5" /> Zero Fee Sponsored
          </span>
        </div>

        {!account?.hasPasskey && (
          <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold">
            Activate your Passkey above to enable zero-fee transfers and unlock the Send button.
          </div>
        )}

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!account?.smartAccountAddress || !account.hasPasskey || !account.passkeyCredentialId || !account.passkeyPublicKeyX || !account.passkeyPublicKeyY) {
              toast.error("Please activate your Passkey Signer first before sending.");
              return;
            }
            const to = sendToAddress.trim();
            if (!/^0x[a-fA-F0-9]{40}$/.test(to)) {
              toast.error("Please enter a valid 0x... EVM destination address.");
              return;
            }
            const parsedAmount = parseFloat(sendAmount);
            const available = parseFloat(sendToken === "USDT" ? balances.usdt : balances.usdc);
            if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
              toast.error("Please enter an amount greater than 0.");
              return;
            }
            if (parsedAmount > available) {
              toast.error(`Insufficient ${sendToken} balance.`);
              return;
            }

            setSendingToken(true);
            setLastSendTxHash(null);
            const toastId = toast.loading(`Confirm with Passkey to send ${parsedAmount} ${sendToken}...`);
            try {
              const result = await sendTokenWithSmartAccount({
                toAddress: to,
                token: sendToken,
                amountUSD: parsedAmount,
                smartAccountAddress: account.smartAccountAddress,
                passkeyCredentialId: account.passkeyCredentialId,
                passkeyPublicKeyX: account.passkeyPublicKeyX,
                passkeyPublicKeyY: account.passkeyPublicKeyY,
                isSmartAccountDeployed: account.isSmartAccountDeployed,
              });

              if (result.deployedNow) {
                await fetch("/api/wallet/smart-account", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ action: "mark_deployed" }),
                }).catch(() => {});
              }

              setLastSendTxHash(result.txHash);
              setSendAmount("");
              toast.success(`Sent $${parsedAmount} ${sendToken} with zero fee!`, { id: toastId });
              await loadAccount();
            } catch (err: any) {
              toast.error(err?.message || "Failed to send tokens.", { id: toastId });
            } finally {
              setSendingToken(false);
            }
          }}
          className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
        >
          <div className="md:col-span-2">
            <label className="block text-xs font-bold text-dark-700 mb-1">Token</label>
            <select
              value={sendToken}
              onChange={(e) => setSendToken(e.target.value as "USDC" | "USDT")}
              className="w-full px-3 py-2.5 bg-dark-50/50 border border-dark-200 rounded-xl text-xs font-bold outline-none focus:border-primary"
            >
              <option value="USDC">USDC (${balances.usdc})</option>
              <option value="USDT">USDT (${balances.usdt})</option>
            </select>
          </div>

          <div className="md:col-span-5">
            <label className="block text-xs font-bold text-dark-700 mb-1">
              Destination Address (Wallet / Exchange 0x...)
            </label>
            <input
              type="text"
              value={sendToAddress}
              onChange={(e) => setSendToAddress(e.target.value)}
              placeholder="0x... recipient payout address"
              className="w-full px-3 py-2.5 bg-dark-50/50 border border-dark-200 rounded-xl text-xs font-mono outline-none focus:border-primary"
            />
          </div>

          <div className="md:col-span-3">
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-bold text-dark-700">Amount</label>
              <button
                type="button"
                onClick={() => setSendAmount(sendToken === "USDT" ? balances.usdt : balances.usdc)}
                className="text-[11px] font-bold text-primary hover:underline cursor-pointer"
              >
                Max
              </button>
            </div>
            <input
              type="number"
              step="0.01"
              min="0"
              value={sendAmount}
              onChange={(e) => setSendAmount(e.target.value)}
              placeholder="0.00"
              className="w-full px-3 py-2.5 bg-dark-50/50 border border-dark-200 rounded-xl text-xs font-mono outline-none focus:border-primary"
            />
          </div>

          <div className="md:col-span-2">
            <button
              type="submit"
              disabled={sendingToken || !account?.hasPasskey}
              className="w-full py-2.5 px-4 rounded-xl bg-primary hover:bg-primary-600 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {sendingToken ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
              {sendingToken ? "Sending..." : "Send"}
            </button>
          </div>
        </form>

        {lastSendTxHash && (
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-between text-xs">
            <span className="font-semibold text-emerald-800">Transfer confirmed (Zero Fee)!</span>
            <a
              href={getExplorerTxLink(lastSendTxHash)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-bold text-emerald-700 hover:underline"
            >
              View Tx <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        )}
      </div>
      {/* Receive / Deposit QR Modal */}
      {showQrModal && account?.smartAccountAddress && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 space-y-4 shadow-2xl border border-dark-100 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                  <QrCode className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-dark-900 text-sm">Deposit &amp; Receive Funds</h3>
                  <p className="text-[11px] text-dark-500">{/testnet|sepolia|fuji|sandbox/i.test(netCfg.badgeLabel) ? "Sandbox USD Account" : "Protected USD Account"}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowQrModal(false)}
                className="p-1.5 rounded-full hover:bg-dark-100 text-dark-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="bg-dark-50 border border-dark-200 rounded-2xl p-4 flex flex-col items-center justify-center">
              <div className="bg-white p-3 rounded-2xl border border-dark-100 shadow-xs">
                <img
                  src={`https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(
                    account.smartAccountAddress
                  )}`}
                  alt="Smart Account Wallet QR Code"
                  className="w-48 h-48 object-contain"
                />
              </div>
              <p className="text-[11px] text-dark-500 mt-3 text-center">
                Scan with your Exchange or Wallet app
              </p>
            </div>

            <div className="bg-dark-50 rounded-xl p-3 border border-dark-200 space-y-2">
              <p className="text-[10px] font-bold uppercase tracking-wider text-dark-400">
                GuideBloc Wallet Address
              </p>
              <p className="font-mono text-xs text-dark-900 break-all select-all">
                {account.smartAccountAddress}
              </p>
              <button
                type="button"
                onClick={handleCopy}
                className="w-full py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? "Address Copied!" : "Copy Address"}
              </button>
            </div>

            <p className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2 text-center">
              Only send supported USD (USDC/USDT) deposits to this account address.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
