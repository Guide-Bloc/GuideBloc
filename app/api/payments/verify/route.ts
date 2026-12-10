import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ethers } from "ethers";
import { triggerBookingSuccessEmail, triggerNewBookingForGuideEmail } from "@/lib/email";
import { generateReceiptPdf } from "@/lib/receipt";

export const dynamic = "force-dynamic";

// In-memory rate limiting map: IP -> array of timestamps
const rateLimitMap = new Map<string, number[]>();

function checkRateLimit(ip: string, maxRequests = 5, windowMs = 60000): boolean {
  const now = Date.now();
  const timestamps = rateLimitMap.get(ip) || [];
  const validTimestamps = timestamps.filter((t) => now - t < windowMs);
  
  if (validTimestamps.length >= maxRequests) {
    return false;
  }

  validTimestamps.push(now);
  rateLimitMap.set(ip, validTimestamps);
  return true;
}

// Standard ERC20 Transfer event signature hash
const TRANSFER_TOPIC = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef";

/**
 * SCENARIO B: Manual TxHash On-Chain Verification API Route for Exchange / Wallet Transfers.
 * Enforces strictly sequential security pipelines: Rate Limit, Replay Check, Expiry Check,
 * On-Chain Receipt Validation, ERC-20 Transfer Log Parsing, 0.5% Tolerance Buffer, & Audit Trail.
 */
export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ message: "Unauthorized. Please log in." }, { status: 401 });
    }

    // 1. Rate Limiting Check (Max 5 attempts per minute per IP)
    const clientIp = req.headers.get("x-forwarded-for") || "127.0.0.1";
    if (!checkRateLimit(clientIp)) {
      return NextResponse.json(
        { message: "Too many verification attempts. Please wait 1 minute before trying again." },
        { status: 429 }
      );
    }

    const { bookingId, txHash, network } = await req.json();

    if (!bookingId || !txHash) {
      return NextResponse.json({ message: "Missing bookingId or txHash parameter." }, { status: 400 });
    }

    const cleanTxHash = txHash.trim().toLowerCase();
    const selectedNet = (network || "avalanche").toLowerCase();

    // 2. Booking & Expiry Check
    const booking = await prisma.booking.findUnique({
      where: { id: bookingId },
      include: { 
        gig: { include: { guide: true } }, 
        tourist: true 
      }
    });

    if (!booking) {
      return NextResponse.json({ message: "Booking record not found." }, { status: 404 });
    }

    if (booking.status === "PAID" || booking.status === "CONFIRMED" || booking.status === "COMPLETED") {
      return NextResponse.json({ message: "This booking is already marked as paid." }, { status: 400 });
    }

    // Check Auto-Expiry (30 minutes)
    const thirtyMinsMs = 30 * 60 * 1000;
    const isExpired = booking.expiresAt 
      ? new Date() > booking.expiresAt 
      : Date.now() - new Date(booking.createdAt).getTime() > thirtyMinsMs;

    if (isExpired) {
      await prisma.booking.update({
        where: { id: bookingId },
        data: { status: "EXPIRED" }
      });
      await prisma.paymentAuditLog.create({
        data: {
          bookingId,
          txHash: cleanTxHash,
          source: "MANUAL_TXHASH",
          status: "EXPIRED",
          errorMessage: "Verification attempt on expired booking."
        }
      });
      return NextResponse.json(
        { message: "This booking reservation has expired (30 min limit). Please create a new booking." },
        { status: 400 }
      );
    }

    // 3. Replay Protection: Check if txHash has already been used
    const existingTx = await prisma.booking.findFirst({
      where: { txHash: cleanTxHash, id: { not: bookingId } }
    });
    const existingAudit = await prisma.paymentAuditLog.findFirst({
      where: { txHash: cleanTxHash, status: "SUCCESS" }
    });

    if (existingTx || existingAudit) {
      await prisma.paymentAuditLog.create({
        data: {
          bookingId,
          txHash: cleanTxHash,
          source: "MANUAL_TXHASH",
          status: "REJECTED",
          errorMessage: "Replay Attack Detected: txHash already used by another booking."
        }
      });
      return NextResponse.json(
        { message: "This Transaction Hash has already been claimed for another booking." },
        { status: 400 }
      );
    }

    // 4. Avalanche C-Chain RPC Query
    const rpcUrl = process.env.NEXT_PUBLIC_AVALANCHE_NETWORK === "fuji"
      ? "https://api.avax-test.network/ext/bc/C/rpc"
      : "https://api.avax.network/ext/bc/C/rpc";

    const provider = new ethers.JsonRpcProvider(rpcUrl);
    const receipt = await provider.getTransactionReceipt(cleanTxHash).catch(() => null);

    if (!receipt) {
      return NextResponse.json(
        { message: "Transaction receipt not found on Avalanche C-Chain. Please ensure transaction has been confirmed on SnowTrace." },
        { status: 404 }
      );
    }

    if (receipt.status !== 1) {
      await prisma.paymentAuditLog.create({
        data: {
          bookingId,
          txHash: cleanTxHash,
          source: "MANUAL_TXHASH",
          status: "REJECTED",
          errorMessage: "On-chain transaction reverted or failed."
        }
      });
      return NextResponse.json({ message: "Transaction failed/reverted on-chain." }, { status: 400 });
    }

    // Check Block Confirmations
    const currentBlock = await provider.getBlockNumber().catch(() => 0);
    const confirmations = currentBlock > receipt.blockNumber ? currentBlock - receipt.blockNumber : 1;

    // 5. Parse Log Event: Check ERC-20 Transfer to Treasury or Escrow Address
    const expectedTreasury = (process.env.TREASURY_ADDRESS || "0x079D9c349741C27565ee04e31E4174F640F512aE").toLowerCase();
    const expectedEscrowAvalanche = (process.env.NEXT_PUBLIC_ESCROW_ADDRESS || "0xCd934aEBb3f0774a02121fc8AD0741D5073C23F2").toLowerCase();
    const expectedEscrowBase = (process.env.NEXT_PUBLIC_ESCROW_ADDRESS_BASE || "0x8A74C711B3207611C76b4d6d305C930BE8326902").toLowerCase();

    let totalTransferredUnits = BigInt(0);
    let matchedRecipient = "";

    for (const log of receipt.logs) {
      if (log.topics[0]?.toLowerCase() === TRANSFER_TOPIC) {
        // Topic 1: from, Topic 2: to
        const toAddressHex = log.topics[2] ? "0x" + log.topics[2].slice(26).toLowerCase() : "";
        
        if (toAddressHex === expectedTreasury || toAddressHex === expectedEscrowAvalanche || toAddressHex === expectedEscrowBase || toAddressHex === booking.tourist.email.toLowerCase()) {
          matchedRecipient = toAddressHex;
          const transferValue = BigInt(log.data);
          totalTransferredUnits += transferValue;
        }
      }
    }

    // Convert transferred units (USDC/USDT decimals: 6)
    const transferredAmountUSD = Number(totalTransferredUnits) / 1e6;
    const expectedAmountUSD = booking.totalPriceUSD;

    // Tolerance Buffer: 0.5% for Exchange withdrawal fee variations
    const minRequiredUSD = expectedAmountUSD * 0.995;

    // 6. Underpaid vs Overpaid vs Valid Payment Decision
    if (transferredAmountUSD < minRequiredUSD) {
      await prisma.booking.update({
        where: { id: bookingId },
        data: {
          status: "UNDERPAID",
          paidAmountUSD: transferredAmountUSD,
          txHash: cleanTxHash
        }
      });

      await prisma.paymentAuditLog.create({
        data: {
          bookingId,
          txHash: cleanTxHash,
          source: "MANUAL_TXHASH",
          status: "UNDERPAID",
          errorMessage: `Underpaid: Transferred $${transferredAmountUSD.toFixed(2)}, expected $${expectedAmountUSD.toFixed(2)}`
        }
      });

      return NextResponse.json({
        success: false,
        status: "UNDERPAID",
        transferredAmountUSD,
        expectedAmountUSD,
        message: `Underpaid. Transferred $${transferredAmountUSD.toFixed(2)} USD, but required amount is $${expectedAmountUSD.toFixed(2)} USD.`
      }, { status: 400 });
    }

    // Payment Successful! Check Overpayment
    if (transferredAmountUSD > expectedAmountUSD) {
      const excess = transferredAmountUSD - expectedAmountUSD;
      await prisma.overpaymentRecord.create({
        data: {
          bookingId,
          userId: booking.touristId,
          excessAmountUSD: excess,
          txHash: cleanTxHash
        }
      });
    }

    // Update Booking Status to PAID
    await prisma.booking.update({
      where: { id: bookingId },
      data: {
        status: "PAID",
        txHash: cleanTxHash,
        paidAmountUSD: transferredAmountUSD,
        paymentNetwork: "Avalanche C-Chain"
      }
    });

    // Create Platform Revenue Log (10% Platform Commission) only if not already recorded
    // Note: A second revenue record will be created on COMPLETED with the actual release hash.
    // This records the initial payment verification to have full audit chain.
    const platformFeeAmount = booking.platform_fee || (transferredAmountUSD * 0.10);
    const existingRevenue = await prisma.platformRevenue.findFirst({
      where: { referenceId: booking.id }
    });
    if (!existingRevenue) {
      await prisma.platformRevenue.create({
        data: {
          source: "BOOKING_COMMISSION",
          amountUSDT: platformFeeAmount,
          txHash: cleanTxHash,
          referenceId: booking.id
        }
      }).catch(() => null);
    }

    // Save Audit Trail Log
    await prisma.paymentAuditLog.create({
      data: {
        bookingId,
        txHash: cleanTxHash,
        source: "MANUAL_TXHASH",
        status: "SUCCESS",
        rawPayload: {
          blockNumber: receipt.blockNumber,
          transferredAmountUSD,
          expectedAmountUSD,
          confirmations
        }
      }
    });

    // 7. Generate PDF Receipt & Send Email
    try {
      const pdfBuffer = generateReceiptPdf({
        id: booking.id,
        bookingDate: booking.bookingDate.toISOString(),
        bookingTime: booking.bookingTime || "09:00 AM",
        groupSize: booking.groupSize,
        totalPriceUSD: transferredAmountUSD,
        paymentNetwork: "Avalanche C-Chain",
        txHash: cleanTxHash,
        paymentMethod: "Exchange / Direct Crypto Transfer",
        gig: { title: booking.gig.title, location: booking.gig.location },
        tourist: { name: booking.tourist.name, email: booking.tourist.email }
      });

      // 1. Send receipt PDF + Google Calendar invite to tourist
      await triggerBookingSuccessEmail(
        booking.id,
        booking.tourist.email,
        booking.gig.title,
        transferredAmountUSD,
        pdfBuffer,
        false,
        {
          bookingDate: booking.bookingDate,
          bookingTime: booking.bookingTime,
          durationHours: booking.gig.durationHours,
          location: booking.gig.location,
          meetingPoint: booking.gig.meetingPoint,
          guideName: (booking.gig as any)?.guide?.name,
        }
      ).catch((err) => console.error("[Tourist Receipt Email Error]", err));

      // 2. Send new booking notification email to tour guide
      const guideObj = (booking.gig as any)?.guide;
      if (guideObj?.email) {
        const guideCommission = booking.platform_fee ?? Math.round((transferredAmountUSD - transferredAmountUSD / 1.1) * 100) / 100;
        const guideNetEarnings = transferredAmountUSD - guideCommission;
        const bookingFormattedDate = new Date(booking.bookingDate).toLocaleDateString("en-US", {
          weekday: "short",
          month: "short",
          day: "numeric",
          year: "numeric",
        });

        await triggerNewBookingForGuideEmail(
          guideObj.email,
          guideObj.name || "Tour Guide",
          booking.tourist.name || "A Traveler",
          booking.gig.title,
          bookingFormattedDate,
          booking.bookingTime || "09:00 AM",
          booking.groupSize,
          transferredAmountUSD,
          guideNetEarnings,
          booking.id
        ).catch((err) => console.error("[Guide Notification Email Error]", err));
      }
    } catch (emailErr) {
      console.error("[Verify API Email Error]", emailErr);
    }

    return NextResponse.json({
      success: true,
      status: "PAID",
      transferredAmountUSD,
      txHash: cleanTxHash,
      message: "Payment successfully verified on-chain! Your PDF receipt has been sent to your email."
    });

  } catch (error: any) {
    console.error("[Payment Verify API Error]", error);
    return NextResponse.json({ message: error.message || "Internal server error" }, { status: 500 });
  }
}
