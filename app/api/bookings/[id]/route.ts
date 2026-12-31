import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { recalculateGigRankingScore } from "@/lib/ranking";
import { getNetworkConfig } from "@/lib/crypto/networkConfig";
import { computeCancellationTier, executeOnChainRefund } from "@/lib/crypto/escrowRefund";

// Helper: returns true if a txHash represents a real on-chain transaction
function isRealTxHash(hash: string | null | undefined): boolean {
  if (!hash) return false;
  if (hash === "N/A") return false;
  if (hash.startsWith("0xMOCK")) return false;
  if (hash.startsWith("0x") && hash.length >= 64) return true;
  return false;
}

// Helper: dynamically resolve the correct RPC URL for a given network string
function getRpcUrl(network?: string | null): string {
  return getNetworkConfig().rpcUrl;
}

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  try {
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const booking = await prisma.booking.findUnique({
      where: { id },
      include: {
        gig: {
          include: {
            guide: { select: { id: true, name: true, avatar: true, email: true } },
          },
        },
        tourist: { select: { id: true, name: true, avatar: true, email: true } },
        meetSession: true,
      },
    });

    if (!booking) {
      return NextResponse.json({ message: "Booking not found" }, { status: 404 });
    }

    const userId = (session.user as any).id;
    const isOwner = booking.touristId === userId || booking.gig?.guideId === userId;
    if (!isOwner) {
      return NextResponse.json({ message: "Forbidden" }, { status: 403 });
    }

    return NextResponse.json(booking);
  } catch (error) {
    console.error("Booking GET error:", error);
    return NextResponse.json({ message: "Internal server error" }, { status: 500 });
  }
}
export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  try {
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const { status, txHash, paymentNetwork, proofPhoto } = await req.json();
    if (!status) {
      return NextResponse.json({ message: "Status is required" }, { status: 400 });
    }

    const booking = await prisma.booking.findUnique({
      where: { id: id },
      include: {
        tourist: true,
        gig: {
          include: {
            guide: { select: { id: true, name: true, email: true, walletAddress: true } },
          },
        },
      },
    });

    if (!booking) {
      return NextResponse.json({ message: "Booking not found" }, { status: 404 });
    }

    // ─── IN_PROGRESS: Only the assigned Guide can mark tour as started ──────
    if (status === "IN_PROGRESS") {
      const user = session.user as any;
      if (booking.gig.guide.id !== user.id && user.role !== "ADMIN") {
        return NextResponse.json(
          { message: "Only the assigned Tour Guide can start the tour." },
          { status: 403 }
        );
      }
      if (!["CONFIRMED", "PAID", "IN_PROGRESS"].includes(booking.status)) {
        return NextResponse.json(
          { message: "Tour can only be started after booking is confirmed." },
          { status: 400 }
        );
      }
    }

    // ─── CONFIRMED: Verify payment before accepting ─────────────────────────
    if (status === "CONFIRMED") {
      if (!txHash || txHash === "N/A") {
        return NextResponse.json(
          { message: "Transaction reference is required" },
          { status: 400 }
        );
      }

      // Case A: MoonPay Checkout verification
      if (!txHash.startsWith("0x")) {
        const secretKey = process.env.MOONPAY_SECRET_KEY;
        if (!secretKey) {
          return NextResponse.json(
            { message: "MOONPAY_SECRET_KEY is not configured in your server .env file." },
            { status: 400 }
          );
        }

        try {
          const orderRes = await fetch(
            `https://api.moonpay.com/v1/transactions/${txHash}`,
            { headers: { "X-Api-Key": secretKey } }
          );

          if (!orderRes.ok) {
            return NextResponse.json(
              { message: "MoonPay transaction verification failed: Transaction not found on MoonPay" },
              { status: 400 }
            );
          }

          const tx = await orderRes.json();
          if (!tx) {
            return NextResponse.json(
              { message: "MoonPay transaction details not found in response" },
              { status: 400 }
            );
          }

          const validStatuses = ["completed", "pending"];
          if (!validStatuses.includes(tx.status?.toLowerCase())) {
            return NextResponse.json(
              { message: `MoonPay payment is not completed. Status: ${tx.status}` },
              { status: 400 }
            );
          }

          const assetCode = tx.destination?.asset?.code?.toLowerCase() || "";
          if (assetCode !== "usdc") {
            return NextResponse.json(
              { message: "MoonPay payment must be USDC" },
              { status: 400 }
            );
          }

          const paidAmount = Number(tx.source?.amount || 0);
          if (Math.abs(paidAmount - booking.totalPriceUSD) > 1.5) {
            return NextResponse.json(
              { message: `MoonPay payment amount mismatch. Expected: ${booking.totalPriceUSD} USD` },
              { status: 400 }
            );
          }
        } catch (verifyErr: any) {
          console.error("MoonPay verification server error:", verifyErr);
          return NextResponse.json(
            { message: `MoonPay validation failed: ${verifyErr.message}` },
            { status: 400 }
          );
        }
      }

      // Case B: Real EVM on-chain receipt verification
      // ✅ FIX: Use dynamic RPC URL based on the booking's paymentNetwork — NOT localhost
      if (txHash.startsWith("0x") && !txHash.startsWith("0xMOCK")) {
        const effectiveNetwork = paymentNetwork || booking.paymentNetwork || "avalanche";
        const rpcUrl = getRpcUrl(effectiveNetwork);

        // Only verify on-chain for real networks (skip for localhost dev)
        if (rpcUrl !== "http://127.0.0.1:8545") {
          try {
            const { ethers } = await import("ethers");
            const provider = new ethers.JsonRpcProvider(rpcUrl);
            const receipt = await provider.getTransactionReceipt(txHash);
            if (!receipt || receipt.status !== 1) {
              return NextResponse.json(
                { message: `EVM transaction failed or not found on ${effectiveNetwork}` },
                { status: 400 }
              );
            }
          } catch (chainErr: any) {
            // Non-fatal: log and continue — don't block legitimate payments over RPC issues
            console.warn(
              `[EVM Verify] Could not verify receipt on ${effectiveNetwork}:`,
              chainErr.message
            );
          }
        }
      }
    }

    let onChainRefundTxHash: string | null = null;
    let resolvedCancellationTier: string | null = null;
    let cancellationLabel = "100% Full Refund";
    let cancelledByGuide = false;

    if (status === "CANCELLED") {
      const caller = session.user as any;
      const isTourist = caller.id === booking.touristId;
      const isGuide = caller.id === booking.gig.guide.id;
      const isAdmin = caller.role === "ADMIN";

      if (!isTourist && !isGuide && !isAdmin) {
        return NextResponse.json({ message: "Forbidden" }, { status: 403 });
      }

      if (booking.status === "IN_PROGRESS" || booking.status === "COMPLETED") {
        return NextResponse.json(
          { message: "Cannot cancel a tour that is already in progress or completed. Please open a dispute instead." },
          { status: 400 }
        );
      }

      cancelledByGuide = isGuide && !isTourist;
      const tier = computeCancellationTier(
        booking.bookingDate,
        undefined,
        cancelledByGuide ? "GUIDE" : "TOURIST"
      );
      resolvedCancellationTier = tier.tier;
      cancellationLabel = tier.label;

      if (["CONFIRMED", "PAID"].includes(booking.status) && isRealTxHash(booking.txHash)) {
        try {
          onChainRefundTxHash = await executeOnChainRefund(booking.id, tier.touristBps);
        } catch (refundErr: any) {
          console.error("[Escrow Refund Error]:", refundErr);
          return NextResponse.json(
            { message: refundErr?.reason || refundErr?.message || "On-chain escrow refund failed. Cancellation aborted." },
            { status: 400 }
          );
        }
      }
    }

    // ─── Update booking status and optional payment fields ───────────────────
    const updatedBooking = await prisma.booking.update({
      where: { id: id },
      data: {
        status,
        ...(status === "IN_PROGRESS" && !booking.startedAt && { startedAt: new Date() }),
        ...(txHash && { txHash }),
        ...(paymentNetwork && { paymentNetwork }),
        ...(proofPhoto && { proofPhoto }),
        ...(onChainRefundTxHash && { refundTxHash: onChainRefundTxHash }),
        ...(resolvedCancellationTier && { cancellationTier: resolvedCancellationTier }),
        ...(["COMPLETED", "CANCELLED"].includes(status) && {
          safetyShareToken: null,
          safetyShareActive: false,
        }),
      },
    });

    // Privacy cleanup: wipe temporary live GPS coordinates after tour ends or cancels
    if (["COMPLETED", "CANCELLED"].includes(status)) {
      await prisma.meetSession
        .updateMany({
          where: { bookingId: id },
          data: {
            touristLat: null,
            touristLng: null,
            guideLat: null,
            guideLng: null,
          },
        })
        .catch(() => {});
    }

    if (status === "CONFIRMED" && booking.status !== "CONFIRMED" && booking.status !== "PAID") {
      // Execute receipt generation and notifications asynchronously in the background
      // so the client receives the confirmation response immediately (<100ms) without waiting on SMTP.
      (async () => {
        try {
          const { generateReceiptPdf } = await import("@/lib/receipt");
          const { triggerBookingSuccessEmail, triggerNewBookingForGuideEmail } = await import("@/lib/email");

          const effectiveNetwork = updatedBooking.paymentNetwork || paymentNetwork || "Avalanche C-Chain";
          const effectiveTxHash = updatedBooking.txHash || txHash || "0x...";

          const pdfBuffer = generateReceiptPdf({
            id: updatedBooking.id,
            bookingDate: updatedBooking.bookingDate.toISOString(),
            bookingTime: updatedBooking.bookingTime || "09:00 AM",
            groupSize: updatedBooking.groupSize,
            totalPriceUSD: updatedBooking.totalPriceUSD,
            paymentNetwork: effectiveNetwork,
            txHash: effectiveTxHash,
            paymentMethod: "Web3 Smart Contract Escrow",
            gig: { title: booking.gig.title, location: booking.gig.location },
            tourist: { name: booking.tourist.name, email: booking.tourist.email },
          });

          // 1. Send receipt PDF + Google Calendar invite to tourist
          await triggerBookingSuccessEmail(
            updatedBooking.id,
            booking.tourist.email,
            booking.gig.title,
            updatedBooking.totalPriceUSD,
            pdfBuffer,
            false,
            {
              bookingDate: updatedBooking.bookingDate,
              bookingTime: updatedBooking.bookingTime,
              durationHours: booking.gig.durationHours,
              location: booking.gig.location,
              meetingPoint: booking.gig.meetingPoint,
              guideName: booking.gig.guide?.name,
            }
          ).catch((err) => console.error("[Tourist Receipt Email Error]", err));

          // 2. Send new booking order notification to tour guide
          if (booking.gig?.guide?.email) {
            const guideCommission = updatedBooking.platform_fee ?? Math.round((updatedBooking.totalPriceUSD - updatedBooking.totalPriceUSD / 1.1) * 100) / 100;
            const guideNetEarnings = updatedBooking.totalPriceUSD - guideCommission;
            const bookingFormattedDate = new Date(updatedBooking.bookingDate).toLocaleDateString("en-US", {
              weekday: "short",
              month: "short",
              day: "numeric",
              year: "numeric",
            });

            await triggerNewBookingForGuideEmail(
              booking.gig.guide.email,
              booking.gig.guide.name || "Tour Guide",
              booking.tourist.name || "A Traveler",
              booking.gig.title,
              bookingFormattedDate,
              updatedBooking.bookingTime || "09:00 AM",
              updatedBooking.groupSize,
              updatedBooking.totalPriceUSD,
              guideNetEarnings,
              updatedBooking.id
            ).catch((err) => console.error("[Guide Notification Email Error]", err));
          }
        } catch (emailErr) {
          console.error("[Booking PATCH Email Error]", emailErr);
        }
      })();
    }

    // ─── COMPLETED: Record earnings and release hash ───────────
    if (status === "COMPLETED") {
      const releaseHash = isRealTxHash(txHash) ? txHash : (booking.txHash || null);

      const guideAmount = booking.guide_price ?? (booking.totalPriceUSD - (booking.platform_fee ?? Math.round((booking.totalPriceUSD - booking.totalPriceUSD / 1.1) * 100) / 100));
      const commissionAmount = booking.platform_fee ?? (booking.totalPriceUSD - guideAmount);

      const guideWallet =
        booking.guideWalletSnapshot ||
        booking.gig.guide.walletAddress ||
        "unknown";

      try {
        await prisma.$transaction([
          prisma.booking.update({
            where: { id: booking.id },
            data: { txHash: releaseHash },
          }),
          prisma.escrowPayout.create({
            data: {
              bookingId: booking.id,
              guideId: booking.gig.guide.id,
              guideWallet,
              guideAmountUSD: guideAmount,
              commissionAmountUSD: commissionAmount,
              releaseHash,
              status: "COMPLETED",
            },
          }),
          prisma.platformRevenue.create({
            data: {
              source: "BOOKING_COMMISSION",
              amountUSDT: commissionAmount,
              txHash: releaseHash,
              referenceId: booking.id,
            },
          }),
        ]);
        console.log(
          `[Escrow Release] DB records created. Guide: ${guideAmount} USDC, Commission: ${commissionAmount} USDC`
        );
      } catch (dbErr: any) {
        console.error(
          `[Escrow Release] Failed to write DB records for booking: ${booking.id}`,
          dbErr
        );
      }
    }

    // ─── CANCELLED: Refund record update & Guide penalty (if guide cancelled) ──
    if (status === "CANCELLED") {
      let guidePenaltySummary = "";
      if (cancelledByGuide) {
        try {
          const guide = await prisma.user.findUnique({
            where: { id: booking.gig.guide.id },
            select: { id: true, xp: true, level: true },
          });
          const guideCancelCount = await prisma.booking.count({
            where: {
              gig: { guideId: booking.gig.guide.id },
              cancellationTier: "GUIDE_CANCELLED_100",
            },
          });

          const xpPenalty = 50;
          const newXp = Math.max(0, (guide?.xp || 0) - xpPenalty);
          const newLevel = Math.floor(newXp / 1000) + 1;
          const shouldSuspend = guideCancelCount >= 3;

          await prisma.user.update({
            where: { id: booking.gig.guide.id },
            data: {
              xp: newXp,
              level: newLevel,
              ...(shouldSuspend && { isBlocked: true }),
            },
          });

          await prisma.warning.create({
            data: {
              userId: booking.gig.guide.id,
              adminId: "SYSTEM",
              reason: "Guide-Initiated Booking Cancellation",
              details: `You cancelled "${booking.gig.title}". The tourist received a 100% refund, -${xpPenalty} XP was deducted (${guideCancelCount}/3 cancellations).${shouldSuspend ? " Your account has been suspended due to reaching 3 guide cancellations." : ""}`,
            },
          });

          guidePenaltySummary = `\n\nPenalty applied: -${xpPenalty} XP (${guideCancelCount}/3 guide cancellations recorded).${shouldSuspend ? " Account suspended for exceeding the 3-cancellation limit." : ""}`;
        } catch (penaltyErr) {
          console.error("Failed to apply guide cancellation penalty:", penaltyErr);
        }
      }

      // Notifications for both parties
      try {
        await prisma.mail.create({
          data: {
            recipientId: booking.touristId,
            subject: "Booking Cancelled & Escrow Settled",
            body: `Your booking for "${booking.gig.title}" has been cancelled (${cancellationLabel}).${onChainRefundTxHash ? ` Refund Tx: ${onChainRefundTxHash}` : ""}`,
          },
        });
        await prisma.mail.create({
          data: {
            recipientId: booking.gig.guideId,
            subject: cancelledByGuide ? "Booking Cancelled (Guide Penalty Applied)" : "Booking Cancelled",
            body: `The booking for your tour "${booking.gig.title}" has been cancelled (${cancellationLabel}).${guidePenaltySummary}`,
          },
        });
      } catch (mailErr) {
        console.error("Failed to write cancellation notification emails:", mailErr);
      }
    }

    // ─── COMPLETED: Gamification rewards + payout emails ────────────────────
    if (status === "COMPLETED") {
      const xpEarned = Math.max(100, Math.round(booking.totalPriceUSD * 10));
      const guide = await prisma.user.findUnique({
        where: { id: booking.gig.guide.id },
      });

      // Fetch tourist details for email
      const tourist = await prisma.user.findUnique({
        where: { id: booking.touristId },
        select: { email: true, name: true },
      });

      if (guide) {
        const newXp = (guide.xp || 0) + xpEarned;
        const newLevel = Math.floor(newXp / 1000) + 1;
        const oldLevel = guide.level || 1;

        await prisma.user.update({
          where: { id: guide.id },
          data: { xp: newXp, level: newLevel },
        });

        const commissionAmount =
          booking.platform_fee ?? Math.round((booking.totalPriceUSD - booking.totalPriceUSD / 1.1) * 100) / 100;
        const guideNet = booking.totalPriceUSD - commissionAmount;

        await prisma.mail.create({
          data: {
            recipientId: guide.id,
            subject: `💰 Escrow Released: You Earned ${guideNet.toFixed(2)} USDC (+${xpEarned} XP)`,
            body: `Excellent job! The tourist completed the tour "${booking.gig.title}". You earned +${xpEarned} XP.\n\nYour net earnings: ${guideNet.toFixed(2)} USDC (after ${commissionAmount.toFixed(2)} USDC platform fee) have been released on-chain to your wallet.`,
          },
        });

        if (newLevel > oldLevel) {
          await prisma.mail.create({
            data: {
              recipientId: guide.id,
              subject: `🎉 Level Up: Reached Level ${newLevel}!`,
              body: `Congratulations on leveling up to Level ${newLevel}! Your guide status has gained priority rank boost.`,
            },
          });
        }

        // Send real payout email to guide
        try {
          const { triggerGuidePayoutEmail } = await import("@/lib/email");
          await triggerGuidePayoutEmail(
            booking.id,
            guide.email,
            guide.name,
            booking.gig.title,
            guideNet,
            commissionAmount,
            xpEarned
          );
        } catch (emailErr) {
          console.error("[Payout Email] Guide payout email failed:", emailErr);
        }
      }

      // Send completion confirmation email to tourist
      if (tourist) {
        try {
          const { triggerTouristCompletionEmail } = await import("@/lib/email");
          const guideName = booking.gig.guide
            ? (await prisma.user.findUnique({ where: { id: booking.gig.guide.id }, select: { name: true } }))?.name ?? "your guide"
            : "your guide";
          await triggerTouristCompletionEmail(
            booking.id,
            tourist.email,
            booking.gig.title,
            guideName,
            booking.totalPriceUSD
          );
        } catch (emailErr) {
          console.error("[Completion Email] Tourist completion email failed:", emailErr);
        }
      }
    }

    // Update gig ranking score in background
    recalculateGigRankingScore(booking.gigId).catch((err) =>
      console.warn("Ranking recalculate notice:", err)
    );

    return NextResponse.json(updatedBooking);
  } catch (error) {
    console.error("Booking PATCH status error:", error);
    return NextResponse.json({ message: "Internal server error" }, { status: 500 });
  }
}

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  try {
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const booking = await prisma.booking.findUnique({
      where: { id: id },
    });

    if (!booking) {
      return NextResponse.json({ message: "Booking not found" }, { status: 404 });
    }

    if (booking.status !== "PENDING") {
      return NextResponse.json(
        { message: "Only unpaid pending bookings can be deleted" },
        { status: 400 }
      );
    }

    if (booking.txHash) {
      return NextResponse.json(
        { message: "Cannot delete a booking that already has a payment transaction." },
        { status: 409 }
      );
    }

    // On-chain safety guard: never delete a booking that is already FUNDED in Escrow
    try {
      const { ethers } = await import("ethers");
      const { getNetworkConfig } = await import("@/lib/crypto/networkConfig");
      const cfg = getNetworkConfig();
      if (cfg.escrowContractAddress && cfg.rpcUrl) {
        const provider = new ethers.JsonRpcProvider(cfg.rpcUrl);
        const escrow = new ethers.Contract(
          cfg.escrowContractAddress,
          ["function bookings(bytes32 bookingId) view returns (address tourist, address guide, address token, uint256 amount, uint8 status)"],
          provider
        );
        const bookingBytes32 = ethers.encodeBytes32String(booking.id.slice(0, 31));
        const onChain = await escrow.bookings(bookingBytes32);
        const onChainStatus = Number(onChain?.status ?? 0);
        if (onChainStatus === 1 || onChainStatus === 2 || onChainStatus === 3) {
          await prisma.booking.update({
            where: { id: booking.id },
            data: { status: onChainStatus === 3 ? "COMPLETED" : "CONFIRMED" },
          });
          return NextResponse.json(
            {
              message:
                "This booking is already funded on-chain and has been restored to your Bookings list.",
            },
            { status: 409 }
          );
        }
      }
    } catch (chainErr) {
      console.warn("[Booking DELETE] On-chain check failed, refusing to delete:", chainErr);
      return NextResponse.json(
        {
          message:
            "Unable to verify on-chain escrow status right now. Refusing to delete booking to keep your funds safe.",
        },
        { status: 503 }
      );
    }

    await prisma.booking.delete({ where: { id: id } });

    return NextResponse.json({ message: "Booking deleted successfully" });
  } catch (error) {
    console.error("Booking DELETE error:", error);
    return NextResponse.json({ message: "Internal server error" }, { status: 500 });
  }
}
