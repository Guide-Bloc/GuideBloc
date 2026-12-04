"use client";

import { useState } from "react";
import { Globe, Lock, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { getNetworkConfig } from "@/lib/crypto/networkConfig";

/**
 * Floating bottom-corner network switch between active Testnet
 * and Mainnet (Coming Soon).
 */
export default function NetworkSwitcher() {
  const [selectedView, setSelectedView] = useState<"testnet" | "mainnet">("testnet");
  const netCfg = getNetworkConfig();

  const handleToggle = (target: "testnet" | "mainnet") => {
    if (target === "mainnet") {
      setSelectedView("mainnet");
      toast.info(`Mainnet is Coming Soon! Platform is currently live on ${netCfg.shortName}.`);
      return;
    }
    setSelectedView("testnet");
    toast.success(`Switched to ${netCfg.shortName} (Active)`);
  };

  return (
    <div className="fixed bottom-2.5 right-2.5 sm:bottom-4 sm:right-4 scale-90 origin-bottom-right sm:scale-100 z-50 flex flex-col items-end gap-2 select-none">
      {selectedView === "mainnet" && (
        <div className="bg-dark-900/95 backdrop-blur-md text-white border border-amber-400/40 rounded-xl px-3.5 py-2 shadow-xl text-xs flex items-center gap-2 animate-in fade-in slide-in-from-bottom-2 duration-200">
          <Sparkles className="w-3.5 h-3.5 text-amber-400 flex-shrink-0" />
          <span>
            <strong className="text-amber-300">Mainnet Coming Soon</strong> — Smart contracts are currently active on {netCfg.shortName}.
          </span>
          <button
            type="button"
            onClick={() => setSelectedView("testnet")}
            className="ml-1 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-white/10 hover:bg-white/20 text-white cursor-pointer"
          >
            Back
          </button>
        </div>
      )}

      <div
        className="flex items-center gap-1 bg-dark-900/90 backdrop-blur-md border border-white/15 rounded-full p-1 shadow-2xl shadow-black/30"
        role="group"
        aria-label="Blockchain Network Switcher"
      >
        <button
          type="button"
          onClick={() => handleToggle("testnet")}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
            selectedView === "testnet"
              ? "bg-emerald-500 text-white shadow-sm shadow-emerald-500/30"
              : "text-dark-300 hover:text-white"
          }`}
        >
          <span
            className={`w-2 h-2 rounded-full ${
              selectedView === "testnet" ? "bg-white animate-pulse" : "bg-emerald-400"
            }`}
          />
          <span>Testnet</span>
        </button>

        <button
          type="button"
          onClick={() => handleToggle("mainnet")}
          title="Avalanche Mainnet — Coming Soon"
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
            selectedView === "mainnet"
              ? "bg-amber-500/20 text-amber-300 border border-amber-400/40"
              : "text-dark-300 hover:text-amber-300"
          }`}
        >
          <Globe className="w-3.5 h-3.5" />
          <span>Mainnet</span>
          <span className="inline-flex items-center gap-0.5 text-[9px] uppercase tracking-wider px-1.5 py-0.5 rounded-full bg-amber-400/15 text-amber-300 border border-amber-400/30">
            <Lock className="w-2.5 h-2.5" />
            Soon
          </span>
        </button>
      </div>
    </div>
  );
}
