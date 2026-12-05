import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { executeOnChainRefund } from "@/lib/crypto/escrowRefund";

export const dynamic = "force-dynamic";

/**
 * GET /api/cron/no-show-refund
 * Automatically refunds 100% of escrow to the Tourist if the Guide failed to
 * check in via GPS within 2 hours after the scheduled tour start date.
 */
export async function GET(req: Request) {
  try {
    const cronSecret = process.env.CRON_SECRET;
    if (cronSecret) {
      const authHeader = req.headers.get("authorization");
      if (authHeader !== `Bearer ${cronSecret}`) {
        return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
      }
    }

    const twoHoursAgo = new Date(Date.now() - 2 * 60 * 60 * 1000);
    const staleConfirmed = await prisma.booking.findMany({
      where: {
        status: { in: ["CONFIRMED", "PAID"] },
        startedAt: null,
        bookingDate: { lte: twoHoursAgo },
      },
      include: {
        meetSession: true,
        gig: { select: { title: true, guideId: true } },
      },
      take: 20,
    });

    const processed: Array<{ bookingId: string; refundTxHash?: string; skipped?: string }> = [];

    for (const b of staleConfirmed) {
      const guideCheckedIn =
        b.meetSession &&
        typeof b.meetSession.guideLat === "number" &&
        typeof b.meetSession.guideLng === "number";

      if (guideCheckedIn) {
        processed.push({ bookingId: b.id, skipped: "Guide GPS check-in recorded" });
        continue;
      }

      if (!b.txHash || b.txHash.startsWith("0xMOCK")) {
        await prisma.booking.update({
          where: { id: b.id },
          data: {
            status: "CANCELLED",
            cancellationTier: "GUIDE_NOSHOW_100",
            safetyShareToken: null,
            safetyShareActive: false,
          },
        });
        processed.push({ bookingId: b.id });
        continue;
      }

      try {
        const refundTxHash = await executeOnChainRefund(b.id, 10000);
        await prisma.booking.update({
          where: { id: b.id },
          data: {
            status: "CANCELLED",
            refundTxHash,
            cancellationTier: "GUIDE_NOSHOW_100",
            safetyShareToken: null,
            safetyShareActive: false,
          },
        });
        processed.push({ bookingId: b.id, refundTxHash });
      } catch (err: any) {
        processed.push({ bookingId: b.id, skipped: err?.message || "On-chain refund failed" });
      }
    }

    return NextResponse.json({
      checked: staleConfirmed.length,
      processed,
    });
  } catch (error: any) {
    console.error("[Cron No-Show Refund Error]:", error);
    return NextResponse.json({ message: error?.message || "Internal server error" }, { status: 500 });
  }
}
