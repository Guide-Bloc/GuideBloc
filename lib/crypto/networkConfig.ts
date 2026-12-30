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

    // Sepolia Smart Contract Addresses (loaded from environment variables)
    escrowContractAddress:
      process.env.NEXT_PUBLIC_SEPOLIA_ESCROW_ADDRESS ||
      process.env.NEXT_PUBLIC_ESCROW_ADDRESS ||
      "",
    usdcTokenAddress:
      process.env.NEXT_PUBLIC_SEPOLIA_USDC_ADDRESS ||
      process.env.NEXT_PUBLIC_USDC_ADDRESS ||
      "",
    usdtTokenAddress:
      process.env.NEXT_PUBLIC_SEPOLIA_USDT_ADDRESS ||
      process.env.NEXT_PUBLIC_USDT_ADDRESS ||
      "",
    circleUsdcAddress: process.env.NEXT_PUBLIC_SEPOLIA_CIRCLE_USDC_ADDRESS || "",
    treasuryAddress:
      process.env.NEXT_PUBLIC_TESTNET_TREASURY ||
      process.env.NEXT_PUBLIC_PLATFORM_TREASURY ||
      process.env.TREASURY_ADDRESS ||
      "",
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
    
    // Fuji Smart Contract Addresses (loaded from environment variables)
    escrowContractAddress:
      process.env.NEXT_PUBLIC_FUJI_ESCROW_ADDRESS ||
      process.env.NEXT_PUBLIC_ESCROW_ADDRESS ||
      "",
    usdcTokenAddress:
      process.env.NEXT_PUBLIC_FUJI_USDC_ADDRESS ||
      process.env.NEXT_PUBLIC_USDC_ADDRESS ||
      "",
    usdtTokenAddress:
      process.env.NEXT_PUBLIC_FUJI_USDT_ADDRESS ||
      process.env.NEXT_PUBLIC_USDT_ADDRESS ||
      "",
    circleUsdcAddress: process.env.NEXT_PUBLIC_FUJI_CIRCLE_USDC_ADDRESS || "",
    treasuryAddress:
      process.env.NEXT_PUBLIC_TESTNET_TREASURY ||
      process.env.NEXT_PUBLIC_PLATFORM_TREASURY ||
      process.env.TREASURY_ADDRESS ||
      "",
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
    
    // Mainnet Smart Contract & Token Addresses (loaded from environment variables)
    escrowContractAddress:
      process.env.NEXT_PUBLIC_MAINNET_ESCROW_ADDRESS ||
      process.env.NEXT_PUBLIC_ESCROW_ADDRESS ||
      "",
    usdcTokenAddress:
      process.env.NEXT_PUBLIC_MAINNET_USDC_ADDRESS ||
      process.env.NEXT_PUBLIC_USDC_ADDRESS ||
      "",
    usdtTokenAddress:
      process.env.NEXT_PUBLIC_MAINNET_USDT_ADDRESS ||
      process.env.NEXT_PUBLIC_USDT_ADDRESS ||
      "",
    treasuryAddress:
      process.env.NEXT_PUBLIC_TESTNET_TREASURY ||
      process.env.NEXT_PUBLIC_PLATFORM_TREASURY ||
      process.env.TREASURY_ADDRESS ||
      "",
    candideSponsorshipPolicyId:
      process.env.NEXT_PUBLIC_CANDIDE_MAINNET_POLICY_ID || "",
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
