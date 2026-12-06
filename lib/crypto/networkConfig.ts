/**
 * ============================================================================
 * GUIDEBLOC. BLOCKCHAIN NETWORK SWITCH CONFIGURATION
 * ============================================================================
 * To switch the ENTIRE platform between Testnet (Fuji) and Mainnet:
 * Simply change ACTIVE_NETWORK below to "fuji" or "mainnet".
 * ============================================================================
 */

// >>> TOGGLE HERE TO SWITCH PLATFORM NETWORK: "sepolia" | "fuji" | "mainnet" <<<
export const ACTIVE_NETWORK: "sepolia" | "fuji" | "mainnet" = "sepolia";

export const NETWORKS = {
  // ==========================================================================
  // [TAG: ETHEREUM SEPOLIA TESTNET CONFIGURATION - CHAIN ID 11155111]
  // ==========================================================================
  sepolia: {
    networkKey: "sepolia",
    name: "Ethereum Sepolia Testnet",
    shortName: "Sepolia Testnet",
    badgeLabel: "Ethereum Sepolia Testnet",
    chainIdDecimal: 11155111,
    chainIdHex: "0xaa36a7",
    rpcUrl: "https://ethereum-sepolia-rpc.publicnode.com",
    explorerUrl: "https://sepolia.etherscan.io",
    nativeCurrency: { name: "ETH", symbol: "ETH", decimals: 18 },

    // Sepolia Smart Contract Addresses
    escrowContractAddress: "0xD9fCEf304A5C5b59F7e85a25bc3321C0212Ac4D6",
    usdcTokenAddress: "0x2D4eC9380218C252F9468078b35F90B559331d19",
    usdtTokenAddress: "0xAD76726fb9de507811c2Aa6721a6D23CBffc9F67",
    circleUsdcAddress: "0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238",
    treasuryAddress: "0x079D9c349741C27565ee04e31E4174F640F512aE",
  },

  // ==========================================================================
  // [TAG: FUJI TESTNET CONFIGURATION - CHAIN ID 43113]
  // ==========================================================================
  fuji: {
    networkKey: "fuji",
    name: "Avalanche Fuji Testnet",
    shortName: "Fuji Testnet",
    badgeLabel: "Avalanche Fuji Testnet",
    chainIdDecimal: 43113,
    chainIdHex: "0xa869",
    rpcUrl: "https://api.avax-test.network/ext/bc/C/rpc",
    explorerUrl: "https://testnet.snowtrace.io",
    nativeCurrency: { name: "AVAX", symbol: "AVAX", decimals: 18 },
    
    // Fuji Smart Contract Addresses
    escrowContractAddress: "0xD39883b0C1b6AdFa31d92431141D8d7DD9e8e4AB",
    usdcTokenAddress: "0x2874C7e0C9B27029455f2a46D2332acE7C749DA9",
    usdtTokenAddress: "0xad76726fb9de507811c2aa6721a6d23cbffc9f67",
    circleUsdcAddress: "0x5425890298aed601595a70AB815c96711a31Bc65",
    treasuryAddress: "0x079D9c349741C27565ee04e31E4174F640F512aE",
  },

  // ==========================================================================
  // [TAG: AVALANCHE MAINNET CONFIGURATION - CHAIN ID 43114]
  // ==========================================================================
  mainnet: {
    networkKey: "mainnet",
    name: "Avalanche C-Chain",
    shortName: "Mainnet",
    badgeLabel: "Avalanche C-Chain (Mainnet)",
    chainIdDecimal: 43114,
    chainIdHex: "0xa86a",
    rpcUrl: "https://api.avax.network/ext/bc/C/rpc",
    explorerUrl: "https://snowtrace.io",
    nativeCurrency: { name: "AVAX", symbol: "AVAX", decimals: 18 },
    
    // Mainnet Smart Contract & Token Addresses
    escrowContractAddress: "0x94AC43858B9f4595f12bB56A5BB8dB3f3EB0521D", // Official GuideBlocEscrowV2 (Avalanche Mainnet)
    usdcTokenAddress: "0xB97EF9Ef8734C71904D8002F8b6Bc66Dd9c48a6E", // Official Circle Native USDC (Avalanche)
    usdtTokenAddress: "0x9702230A8Ea53601f5cD2dc00fDBc13d4dF4A8c7", // Official Tether USDT (Avalanche)
    treasuryAddress: "0x079D9c349741C27565ee04e31E4174F640F512aE",
    candideSponsorshipPolicyId: "9cbb9996239c6487",
  },
} as const;

export type NetworkKey = keyof typeof NETWORKS;
const NETWORK_STORAGE_KEY = "guidebloc_active_network";

export function getActiveNetworkKey(): NetworkKey {
  if (typeof window !== "undefined") {
    const stored = window.localStorage.getItem(NETWORK_STORAGE_KEY);
    if (stored === "sepolia" || stored === "fuji" || stored === "mainnet") {
      return stored;
    }
  }
  const envNet = process.env.NEXT_PUBLIC_ACTIVE_NETWORK;
  if (envNet === "sepolia" || envNet === "fuji" || envNet === "mainnet") {
    return envNet;
  }
  return ACTIVE_NETWORK;
}

export function setActiveNetworkKey(networkKey: NetworkKey) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(NETWORK_STORAGE_KEY, networkKey);
  document.cookie = `${NETWORK_STORAGE_KEY}=${networkKey}; path=/; max-age=31536000; SameSite=Lax`;
  window.dispatchEvent(new Event("guidebloc-network-change"));
}

export function getNetworkConfig() {
  return NETWORKS[getActiveNetworkKey()];
}

/**
 * Dynamically constructs explorer URL for transactions based on active network
 */
export function getExplorerTxLink(txHash: string): string {
  if (!txHash) return "#";
  const cfg = getNetworkConfig();
  return `${cfg.explorerUrl}/tx/${txHash}`;
}

/**
 * Dynamically constructs explorer URL for wallet addresses based on active network
 */
export function getExplorerAddressLink(address: string): string {
  if (!address) return "#";
  const cfg = getNetworkConfig();
  return `${cfg.explorerUrl}/address/${address}`;
}

/**
 * 1-Click helper to import our active USDC token into MetaMask
 */
export async function importUsdcToMetaMask(): Promise<boolean> {
  if (typeof window === "undefined" || !(window as any).ethereum) {
    throw new Error("MetaMask is not installed.");
  }
  const cfg = getNetworkConfig();
  try {
    const wasAdded = await (window as any).ethereum.request({
      method: "wallet_watchAsset",
      params: {
        type: "ERC20",
        options: {
          address: cfg.usdcTokenAddress,
          symbol: "USDC",
          decimals: 6,
          image: "https://cryptologos.cc/logos/usd-coin-usdc-logo.png",
        },
      },
    });
    return !!wasAdded;
  } catch (error: any) {
    console.error("Failed to import token to MetaMask:", error);
    throw error;
  }
}

/**
 * 1-Click helper to import our active USDT token into MetaMask
 */
export async function importUsdtToMetaMask(): Promise<boolean> {
  if (typeof window === "undefined" || !(window as any).ethereum) {
    throw new Error("MetaMask is not installed.");
  }
  const cfg = getNetworkConfig();
  try {
    const wasAdded = await (window as any).ethereum.request({
      method: "wallet_watchAsset",
      params: {
        type: "ERC20",
        options: {
          address: cfg.usdtTokenAddress,
          symbol: "USDT",
          decimals: 6,
          image: "https://cryptologos.cc/logos/tether-usdt-logo.png",
        },
      },
    });
    return !!wasAdded;
  } catch (error: any) {
    console.error("Failed to import USDT to MetaMask:", error);
    throw error;
  }
}
