import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getNetworkConfig, getExplorerTxLink } from "@/lib/crypto/networkConfig";

export const dynamic = "force-dynamic";

/**
 * GET /api/verify?q=<bookingId_or_txHash>
 * Public endpoint returning sanitized on-chain escrow & verification proof.
 */
export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const q = (searchParams.get("q") || "").trim();

    if (!q) {
      return NextResponse.json(
        { message: "Please provide a Booking ID or Transaction Hash (0x...)." },
        { status: 400 }
      );
    }

    const booking = await prisma.booking.findFirst({
      where: {
        OR: [{ id: q }, { txHash: q }, { refundTxHash: q }],
      },
      include: {
        gig: {
          select: {
            title: true,
            location: true,
            country: true,
            guide: {
              select: {
                name: true,
                verificationStatus: true,
                localLicenseStatus: true,
                localLicenseLabel: true,
              },
            },
          },
        },
        escrowPayout: {
          select: {
            releaseHash: true,
            guideAmountUSD: true,
            commissionAmountUSD: true,
            status: true,
          },
        },
      },
    });

    if (!booking) {
      return NextResponse.json(
        { message: "No tour booking or on-chain transaction matched that ID / Tx Hash." },
        { status: 404 }
      );
    }

    const netCfg = getNetworkConfig();
    const depositExplorerUrl =
      booking.txHash && booking.txHash.startsWith("0x") && !booking.txHash.startsWith("0xMOCK")
        ? getExplorerTxLink(booking.txHash)
        : null;
    const releaseExplorerUrl =
      booking.escrowPayout?.releaseHash && booking.escrowPayout.releaseHash.startsWith("0x")
        ? getExplorerTxLink(booking.escrowPayout.releaseHash)
        : null;
    const refundExplorerUrl =
      booking.refundTxHash && booking.refundTxHash.startsWith("0x")
        ? getExplorerTxLink(booking.refundTxHash)
        : null;

    return NextResponse.json({
      verified: Boolean(booking.txHash && !booking.txHash.startsWith("0xMOCK")),
      bookingId: booking.id,
      status: booking.status,
      tourTitle: booking.gig.title,
      location: `${booking.gig.location}, ${booking.gig.country}`,
      tourDate: booking.bookingDate.toISOString(),
      startedAt: booking.startedAt ? booking.startedAt.toISOString() : null,
      amountUSD: booking.totalPriceUSD,
      token: booking.cryptoToken,
      networkName: netCfg.badgeLabel,
      escrowContract: netCfg.escrowContractAddress,
      txHash: booking.txHash,
      depositExplorerUrl,
      releaseHash: booking.escrowPayout?.releaseHash || null,
      releaseExplorerUrl,
      refundTxHash: booking.refundTxHash || null,
      refundExplorerUrl,
      cancellationTier: booking.cancellationTier || null,
      hasProofPhoto: Boolean(booking.proofPhoto),
      guide: {
        name: booking.gig.guide.name || "Verified Guide",
        kycVerified: booking.gig.guide.verificationStatus === "APPROVED",
        localLicenseVerified: booking.gig.guide.localLicenseStatus === "APPROVED",
        localLicenseLabel: booking.gig.guide.localLicenseLabel || "Licensed Local Guide",
      },
    });
  } catch (error: any) {
    console.error("[Public Verify API Error]:", error);
    return NextResponse.json({ message: "Internal server error" }, { status: 500 });
  }
}
