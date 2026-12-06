"use client";

import { useState, useEffect } from "react";
import { Globe } from "lucide-react";
import { toast } from "sonner";
import {
  getActiveNetworkKey,
  setActiveNetworkKey,
  getNetworkConfig,
  type NetworkKey,
} from "@/lib/crypto/networkConfig";

/**
 * Floating bottom-corner network switch between Testnet (Sepolia)
 * and Avalanche C-Chain Mainnet.
 */
export default function NetworkSwitcher() {
  const [activeNet, setActiveNet] = useState<NetworkKey>("sepolia");

  useEffect(() => {
    setActiveNet(getActiveNetworkKey());
    const sync = () => setActiveNet(getActiveNetworkKey());
    window.addEventListener("guidebloc-network-change", sync);
    return () => window.removeEventListener("guidebloc-network-change", sync);
  }, []);

  const isMainnet = activeNet === "mainnet";

  const handleToggle = (target: "testnet" | "mainnet") => {
    const nextKey: NetworkKey = target === "mainnet" ? "mainnet" : "sepolia";
    if (nextKey === activeNet) return;

    setActiveNetworkKey(nextKey);
    setActiveNet(nextKey);
    const cfg = getNetworkConfig();
    toast.success(`Switched to ${cfg.badgeLabel}`);
    window.location.reload();
  };

  return (
    <div className="fixed bottom-2.5 right-2.5 sm:bottom-4 sm:right-4 scale-90 origin-bottom-right sm:scale-100 z-50 flex flex-col items-end gap-2 select-none">
      <div
        className="flex items-center gap-1 bg-dark-900/90 backdrop-blur-md border border-white/15 rounded-full p-1 shadow-2xl shadow-black/30"
        role="group"
        aria-label="Blockchain Network Switcher"
      >
        <button
          type="button"
          onClick={() => handleToggle("testnet")}
          title="Ethereum Sepolia Testnet"
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
            !isMainnet
              ? "bg-emerald-500 text-white shadow-sm shadow-emerald-500/30"
              : "text-dark-300 hover:text-white"
          }`}
        >
          <span
            className={`w-2 h-2 rounded-full ${
              !isMainnet ? "bg-white animate-pulse" : "bg-emerald-400"
            }`}
          />
          <span>Testnet</span>
        </button>

        <button
          type="button"
          onClick={() => handleToggle("mainnet")}
          title="Avalanche C-Chain (Mainnet)"
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
            isMainnet
              ? "bg-rose-500 text-white shadow-sm shadow-rose-500/30"
              : "text-dark-300 hover:text-white"
          }`}
        >
          <Globe className="w-3.5 h-3.5" />
          <span>Mainnet</span>
          {isMainnet && (
            <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
          )}
        </button>
      </div>
    </div>
  );
}
