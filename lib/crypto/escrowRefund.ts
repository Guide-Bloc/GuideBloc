import { ethers } from "ethers";
import { getNetworkConfig } from "./networkConfig";

export interface CancellationTierResult {
  tier: "FULL_100" | "PARTIAL_70_30" | "PARTIAL_50_50" | "TOURIST_NOSHOW_0" | "GUIDE_NOSHOW_100" | "GUIDE_CANCELLED_100";
  touristBps: number;
  touristPct: number;
  guidePct: number;
  label: string;
}

/**
 * Computes the 4-tier cancellation split based on hours remaining before tour start,
 * guide-initiated cancellation (always 100% refund to tourist), or an explicit No-Show determination.
 */
export function computeCancellationTier(
  bookingDate: Date | string,
  noShowRole?: "TOURIST" | "GUIDE",
  cancelledBy?: "TOURIST" | "GUIDE" | "ADMIN"
): CancellationTierResult {
  if (cancelledBy === "GUIDE") {
    return {
      tier: "GUIDE_CANCELLED_100",
      touristBps: 10000,
      touristPct: 100,
      guidePct: 0,
      label: "100% Full Refund (Cancelled by Guide)",
    };
  }
  if (noShowRole === "GUIDE") {
    return {
      tier: "GUIDE_NOSHOW_100",
      touristBps: 10000,
      touristPct: 100,
      guidePct: 0,
      label: "100% Full Refund (Guide No-Show)",
    };
  }
  if (noShowRole === "TOURIST") {
    return {
      tier: "TOURIST_NOSHOW_0",
      touristBps: 0,
      touristPct: 0,
      guidePct: 100,
      label: "0% Refund / 100% Guide Compensation (Tourist No-Show)",
    };
  }

  const targetMs = new Date(bookingDate).getTime();
  const hoursUntilTour = (targetMs - Date.now()) / (1000 * 60 * 60);

  if (hoursUntilTour > 48) {
    return {
      tier: "FULL_100",
      touristBps: 10000,
      touristPct: 100,
      guidePct: 0,
      label: "100% Full Refund (>48h before tour)",
    };
  }
  if (hoursUntilTour >= 24) {
    return {
      tier: "PARTIAL_70_30",
      touristBps: 7000,
      touristPct: 70,
      guidePct: 30,
      label: "70% Refund / 30% Guide Compensation (24-48h before tour)",
    };
  }
  return {
    tier: "PARTIAL_50_50",
    touristBps: 5000,
    touristPct: 50,
    guidePct: 50,
    label: "50% Refund / 50% Guide Compensation (<24h before tour)",
  };
}

const ESCROW_REFUND_ABI = [
  "function refund(bytes32 bookingId) external",
  "function adminCancelSplit(bytes32 bookingId, uint16 touristBps) external",
];

/**
 * Executes an on-chain escrow refund or tiered cancellation split
 * using the platform Relayer (DEFAULT_ADMIN_ROLE on GuideBloc).
 */
export async function executeOnChainRefund(
  bookingId: string,
  touristBps: number
): Promise<string> {
  const relayerKey = process.env.RELAYER_PRIVATE_KEY;
  if (!relayerKey) {
    throw new Error("Relayer private key is not configured for on-chain refunds.");
  }

  const cfg = getNetworkConfig();
  const provider = new ethers.JsonRpcProvider(cfg.rpcUrl);
  const signer = new ethers.Wallet(relayerKey, provider);
  const escrow = new ethers.Contract(cfg.escrowContractAddress, ESCROW_REFUND_ABI, signer);
  const bookingIdBytes32 = ethers.encodeBytes32String(bookingId.slice(0, 31));

  const tx =
    touristBps >= 10000
      ? await escrow.refund(bookingIdBytes32)
      : await escrow.adminCancelSplit(bookingIdBytes32, touristBps);

  const receipt = await tx.wait();
  if (!receipt || receipt.status !== 1) {
    throw new Error("On-chain refund transaction reverted.");
  }
  return receipt.hash;
}
