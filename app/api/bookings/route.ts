import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { recalculateGigRankingScore } from "@/lib/ranking";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const user = session.user as any;
    const { searchParams } = new URL(req.url);
    const role = searchParams.get("role");

    const where: any = {};
    if (role === "guide") {
      where.gig = { guideId: user.id };
    } else {
      where.touristId = user.id;
    }

    // Auto-delete any EXPIRED bookings or stale PENDING bookings (> 30 mins, unpaid)
    // so they never clutter the user dashboard or database
    const thirtyMinsAgo = new Date(Date.now() - 30 * 60 * 1000);
    await prisma.booking.deleteMany({
      where: {
        OR: [
          { status: "EXPIRED" },
          {
            status: "PENDING" as const,
            txHash: null,
            OR: [
              { expiresAt: { lt: new Date() } },
              { expiresAt: null, createdAt: { lt: thirtyMinsAgo } },
            ],
          },
        ],
      },
    });

    // Silently auto-delete CANCELLED bookings older than 10 months
    const tenMonthsAgo = new Date();
    tenMonthsAgo.setMonth(tenMonthsAgo.getMonth() - 10);
    await prisma.booking.deleteMany({
      where: {
        status: "CANCELLED",
        createdAt: { lt: tenMonthsAgo },
        reviews: { none: {} },
        guideReports: { none: {} },
      },
    }).catch(() => {});

    where.OR = [
      { status: { not: "CANCELLED" } },
      { status: "CANCELLED", createdAt: { gte: tenMonthsAgo } },
    ];

    const bookings = await prisma.booking.findMany({
      where,
      include: {
        escrowPayout: true,
        reviews: {
          select: { id: true, reviewerId: true }
        },
        gig: {
          include: { guide: { select: { id: true, name: true, avatar: true, country: true } } },
        },
        tourist: {
          select: {
            id: true,
            name: true,
            email: true,
            avatar: true,
            passportNumber: true,
            idCardNumber: true,
            birthDate: true,
            title: true,
            age: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json(bookings);
  } catch (error) {
    console.error("Bookings GET error:", error);
    return NextResponse.json({ message: "Internal server error" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const user = session.user as any;
    const data = await req.json();

    const gig = await prisma.gig.findUnique({
      where: { id: data.gigId },
      include: { guide: { select: { id: true, walletAddress: true } } },
    });
    if (!gig) {
      return NextResponse.json({ message: "Gig not found" }, { status: 404 });
    }

    // Prevent Tour Guides from booking their OWN tours (Admin & Tourists can book for testing)
    if (user.role !== "ADMIN" && (gig.guideId === user.id || (user.email && gig.guideId === user.email))) {
      return NextResponse.json(
        { message: "Tour Guides cannot book their own tours." },
        { status: 403 }
      );
    }

    // Calculate pricing based on selected package if provided
    let client_price = 0;
    let guide_price = 0;
    let platform_fee = 0;

    if (data.selectedPackage) {
      client_price = parseFloat(data.selectedPackage.client_price || data.selectedPackage.priceUSD || "0");
      guide_price = parseFloat(data.selectedPackage.guide_price || (client_price / 1.10).toFixed(2));
      platform_fee = Math.round((client_price - guide_price) * 100) / 100;
    } else {
      client_price = gig.client_price || gig.priceUSD;
      guide_price = gig.guide_price || Math.round((client_price / 1.10) * 100) / 100;
      platform_fee = Math.round((client_price - guide_price) * 100) / 100;
    }

    const groupSize = Math.max(1, Number(data.groupSize) || 1);
    const subtotalUSD = Math.round(client_price * groupSize * 100) / 100;

    // Server-side validation & calculation of selected Add-Ons
    const gigAddOns: any[] = Array.isArray((gig as any).addOns) ? (gig as any).addOns : [];
    const requestedAddOnIds: string[] = Array.isArray(data.selectedAddOns)
      ? data.selectedAddOns.map((a: any) => (typeof a === "string" ? a : String(a?.id || "")))
      : [];
    const resolvedSelectedAddOns = gigAddOns
      .filter((a) => requestedAddOnIds.includes(String(a.id)))
      .map((a) => {
        const unitClient = parseFloat(String(a.client_price ?? a.priceUSD ?? "0"));
        const unitGuide = parseFloat(String(a.guide_price ?? (unitClient / 1.10).toFixed(2)));
        const unitFee = Math.round((unitClient - unitGuide) * 100) / 100;
        const multiplier = a.perPerson ? groupSize : 1;
        return {
          id: a.id,
          name: a.name,
          category: a.category || "EXTRA",
          perPerson: Boolean(a.perPerson),
          priceUSD: unitClient,
          guideTotalUSD: Math.round(unitGuide * multiplier * 100) / 100,
          feeTotalUSD: Math.round(unitFee * multiplier * 100) / 100,
          totalUSD: Math.round(unitClient * multiplier * 100) / 100,
        };
      });

    const addOnsClientTotal = Math.round(
      resolvedSelectedAddOns.reduce((sum, a) => sum + a.totalUSD, 0) * 100
    ) / 100;
    const addOnsGuideTotal = Math.round(
      resolvedSelectedAddOns.reduce((sum, a) => sum + a.guideTotalUSD, 0) * 100
    ) / 100;
    const addOnsFeeTotal = Math.round(
      resolvedSelectedAddOns.reduce((sum, a) => sum + a.feeTotalUSD, 0) * 100
    ) / 100;

    const discountUSD = data.discountUSD ? parseFloat(data.discountUSD) : 0;
    const finalTotalPriceUSD = Math.max(
      0.01,
      Math.round((subtotalUSD + addOnsClientTotal - discountUSD) * 100) / 100
    );
    const totalGuidePrice = Math.round((guide_price * groupSize + addOnsGuideTotal) * 100) / 100;
    const totalPlatformFee = Math.round((platform_fee * groupSize + addOnsFeeTotal) * 100) / 100;

    // Multi-Day date range & Guide double-booking collision check
    const startDate = new Date(data.bookingDate);
    startDate.setHours(0, 0, 0, 0);
    const durationDays = Math.max(1, Number((gig as any).durationDays) || 1);
    const endDate = new Date(startDate);
    endDate.setDate(endDate.getDate() + (durationDays - 1));
    endDate.setHours(23, 59, 59, 999);

    // Check against dates manually blocked by the guide
    const manualBlockedDates: string[] = Array.isArray((gig as any).blockedDates)
      ? (gig as any).blockedDates
      : [];
    const hitsBlockedDate = manualBlockedDates.some((dStr) => {
      const bDate = new Date(`${dStr}T12:00:00`);
      return bDate >= startDate && bDate <= endDate;
    });
    if (hitsBlockedDate) {
      return NextResponse.json(
        { message: "One or more dates in your selection have been blocked by the guide." },
        { status: 409 }
      );
    }

    const overlappingBookings = await prisma.booking.findMany({
      where: {
        gig: { guideId: gig.guideId },
        status: { in: ["CONFIRMED", "PAID", "IN_PROGRESS"] },
      },
      select: { id: true, bookingDate: true },
    });
    const hasOverlap = overlappingBookings.some((existing: any) => {
      const exStart = new Date(existing.bookingDate);
      exStart.setHours(0, 0, 0, 0);
      const exEnd = existing.endDate ? new Date(existing.endDate) : new Date(exStart);
      exEnd.setHours(23, 59, 59, 999);
      return startDate <= exEnd && endDate >= exStart;
    });
    if (hasOverlap) {
      return NextResponse.json(
        {
          message:
            durationDays > 1
              ? `This guide is already booked during your selected ${durationDays}-day range. Please pick another start date.`
              : "This guide is already booked on the selected date. Please pick another date.",
        },
        { status: 409 }
      );
    }

    const oneDayInMs = 24 * 60 * 60 * 1000;
    const expiresAt = new Date(Date.now() + oneDayInMs);

    // ─── Idempotency Check ───────────────────────────────────────────────────
    // If user already has an unpaid PENDING booking for this gig, reuse and update it
    // instead of creating duplicate records in the database.
    const existingPending = await prisma.booking.findFirst({
      where: {
        touristId: user.id,
        gigId: data.gigId,
        status: "PENDING" as const,
      },
      orderBy: { createdAt: "desc" },
    });

    const bookingPayload: any = {
      gigId: data.gigId,
      touristId: user.id,
      bookingDate: startDate,
      endDate,
      bookingTime: data.bookingTime || null,
      participants: data.participants || null,
      groupSize,
      totalPriceUSD: finalTotalPriceUSD,
      totalPriceCrypto: finalTotalPriceUSD,
      discountUSD: discountUSD > 0 ? discountUSD : null,
      promoCode: data.promoCode || null,
      selectedPackage: data.selectedPackage || null,
      selectedAddOns: resolvedSelectedAddOns.length > 0 ? resolvedSelectedAddOns : null,
      cryptoToken: data.cryptoToken || "USDT",
      guide_price: totalGuidePrice,
      client_price: finalTotalPriceUSD,
      platform_fee: totalPlatformFee,
      specialRequests: data.specialRequests,
      status: "PENDING" as const,
      expiresAt,
      // Lock the gig's custom payout address (or guide's default wallet) at booking creation time.
      guideWalletSnapshot: gig.payoutAddress || gig.guide.walletAddress || null,
    };

    let booking;
    if (existingPending) {
      booking = await prisma.booking.update({
        where: { id: existingPending.id },
        data: bookingPayload,
      });
    } else {
      booking = await prisma.booking.create({
        data: bookingPayload,
      });
    }

    // Auto-save new companions in the background (non-blocking for ultra-fast response)
    if (data.participants && Array.isArray(data.participants)) {
      (async () => {
        try {
          for (const p of data.participants) {
            if (p.isMainUser || !p.name) continue;

            const existing = await prisma.groupMember.findFirst({
              where: {
                userId: user.id,
                name: p.name,
              },
            });

            if (!existing) {
              await prisma.groupMember.create({
                data: {
                  userId: user.id,
                  name: p.name,
                  passportNumber: p.passportNumber || null,
                  idCardNumber: p.idCardNumber || null,
                  birthDate: p.birthDate ? new Date(p.birthDate) : null,
                  title: p.title || null,
                  age: p.age ? parseInt(p.age) : null,
                },
              });
            }
          }
        } catch (compErr) {
          console.error("Auto-save companion notice:", compErr);
        }
      })();
    }

    return NextResponse.json(booking, { status: 201 });
  } catch (error) {
    console.error("Bookings POST error:", error);
    return NextResponse.json({ message: "Internal server error" }, { status: 500 });
  }
}
