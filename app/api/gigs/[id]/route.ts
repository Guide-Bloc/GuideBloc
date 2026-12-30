import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { PRESET_CATEGORIES, dedupeCategories, resolveCanonicalCategory } from "@/lib/category";
import { ethers } from "ethers";

export const dynamic = "force-dynamic";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  try {
    const gig = await prisma.gig.findUnique({
      where: { id: id },
      include: {
        guide: {
          select: {
            id: true,
            username: true,
            name: true,
            avatar: true,
            country: true,
            bio: true,
            language: true,
            walletAddress: true,
            verificationStatus: true,
            localLicenseStatus: true,
            localLicenseLabel: true,
          },
        },
        reviews: {
          where: {
            reviewer: {
              role: { not: "GUIDE" },
            },
          },
          include: {
            reviewer: { select: { id: true, name: true, avatar: true, role: true } },
            guide: { select: { id: true, name: true, avatar: true } },
          },
          orderBy: { createdAt: "desc" },
        },
      },
    });

    if (!gig) {
      return NextResponse.json({ message: "Gig not found" }, { status: 404 });
    }

    const avgRating =
      gig.reviews.length > 0
        ? gig.reviews.reduce((sum: number, r: any) => sum + r.rating, 0) / gig.reviews.length
        : 0;

    // Fetch active booked date ranges for this guide (supports multi-day collision blocking)
    const activeGuideBookings = await prisma.booking.findMany({
      where: {
        gig: { guideId: gig.guideId },
        status: { in: ["CONFIRMED", "PAID", "IN_PROGRESS"] },
      },
      select: {
        bookingDate: true,
        gig: { select: { durationHours: true } },
      },
    });
    const manualBlockedDates: string[] = Array.isArray((gig as any).blockedDates)
      ? (gig as any).blockedDates
      : [];
    const bookedRanges = [
      ...activeGuideBookings.map((b: any) => {
        const start = new Date(b.bookingDate);
        const end = b.endDate ? new Date(b.endDate) : new Date(start);
        return {
          startDate: start.toISOString().split("T")[0],
          endDate: end.toISOString().split("T")[0],
        };
      }),
      ...manualBlockedDates.map((dateStr) => ({
        startDate: dateStr,
        endDate: dateStr,
      })),
    ];

    return NextResponse.json({
      ...gig,
      avgRating,
      reviewCount: gig.reviews.length,
      bookedRanges,
    });
  } catch (error) {
    console.error("Gig detail error:", error);
    return NextResponse.json({ message: "Internal server error" }, { status: 500 });
  }
}

async function resolveSessionUserId(user: any): Promise<string | null> {
  if (!user) return null;
  const emailToLookup =
    user.email || (user.id === "dummy-guide-1" ? "guide@guidebloc.com" : undefined);
  const dbUser = await prisma.user.findFirst({
    where: {
      OR: [
        ...(user.id ? [{ id: user.id }] : []),
        ...(emailToLookup ? [{ email: emailToLookup }] : []),
      ],
    },
    select: { id: true },
  });
  return dbUser?.id || user.id || null;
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

    const user = session.user as any;
    const resolvedUserId = await resolveSessionUserId(user);
    const gig = await prisma.gig.findUnique({ where: { id: id } });

    if (!gig) {
      return NextResponse.json({ message: "Gig not found" }, { status: 404 });
    }

    if (gig.guideId !== resolvedUserId && gig.guideId !== user.id && user.role !== "ADMIN") {
      return NextResponse.json({ message: "Forbidden" }, { status: 403 });
    }

    const data = await req.json();
    const updateData: any = {};

    if (data.title !== undefined) updateData.title = data.title;
    if (data.description !== undefined) updateData.description = data.description;
    if (data.category !== undefined) {
      const existingRows = await prisma.gig.findMany({
        select: { category: true },
        distinct: ["category"],
      });
      const known = dedupeCategories([
        ...PRESET_CATEGORIES,
        ...existingRows.map((r) => r.category).filter(Boolean),
      ]);
      const { category: canonicalCategory } = resolveCanonicalCategory(String(data.category), known);
      if (canonicalCategory && canonicalCategory.length >= 2) {
        updateData.category = canonicalCategory;
      }
    }
    if (data.country !== undefined) updateData.country = data.country;
    if (data.location !== undefined) updateData.location = data.location;
    if (data.meetingPoint !== undefined) updateData.meetingPoint = data.meetingPoint || null;
    if (data.meetingPointPhoto !== undefined) updateData.meetingPointPhoto = data.meetingPointPhoto || null;
    if (data.lat !== undefined) {
      const parsedLat = data.lat !== null && data.lat !== "" ? parseFloat(String(data.lat)) : null;
      updateData.lat = parsedLat !== null && !Number.isNaN(parsedLat) ? parsedLat : null;
    }
    if (data.lng !== undefined) {
      const parsedLng = data.lng !== null && data.lng !== "" ? parseFloat(String(data.lng)) : null;
      updateData.lng = parsedLng !== null && !Number.isNaN(parsedLng) ? parsedLng : null;
    }
    if (data.durationHours !== undefined) updateData.durationHours = Number(data.durationHours) || 4;
    if (data.maxGroupSize !== undefined) updateData.maxGroupSize = Number(data.maxGroupSize) || 6;
    if (Array.isArray(data.languages)) updateData.languages = data.languages;
    if (Array.isArray(data.images)) updateData.images = data.images;
    if (Array.isArray(data.tags)) updateData.tags = data.tags;
    if (Array.isArray(data.included)) updateData.included = data.included;
    if (Array.isArray(data.excluded)) updateData.excluded = data.excluded;
    if (Array.isArray(data.benefits)) updateData.benefits = data.benefits;
    if (Array.isArray(data.availableDays) && data.availableDays.length > 0) updateData.availableDays = data.availableDays;
    if (Array.isArray(data.availableTimes) && data.availableTimes.length > 0) updateData.availableTimes = data.availableTimes;
    if (data.promos !== undefined) updateData.promos = data.promos;
    if (data.isActive !== undefined) updateData.isActive = Boolean(data.isActive);
    if (data.payoutAddress !== undefined) {
      const rawPayout = data.payoutAddress ? String(data.payoutAddress).trim() : "";
      if (!rawPayout) {
        updateData.payoutAddress = null;
      } else if (!ethers.isAddress(rawPayout)) {
        return NextResponse.json(
          { message: "Invalid custom payout wallet address. Must be a valid 0x EVM address." },
          { status: 400 }
        );
      } else {
        updateData.payoutAddress = ethers.getAddress(rawPayout);
      }
    }

    if (data.guide_price !== undefined || data.priceUSD !== undefined) {
      const guide_price = Math.round(parseFloat(data.guide_price || data.priceUSD || "0") * 100) / 100;
      const client_price = Math.round((guide_price * 1.10) * 100) / 100;
      const platform_fee = Math.round((client_price - guide_price) * 100) / 100;
      updateData.guide_price = guide_price;
      updateData.client_price = client_price;
      updateData.platform_fee = platform_fee;
      updateData.priceUSD = client_price;
    }

    if (Array.isArray(data.packages)) {
      const baseGuidePrice = updateData.guide_price ?? gig.guide_price;
      updateData.packages = data.packages.map((pkg: any) => {
        const gPrice = parseFloat(pkg.guide_price || pkg.priceUSD || String(baseGuidePrice));
        const cPrice = Math.round((gPrice * 1.10) * 100) / 100;
        const pFee = Math.round((cPrice - gPrice) * 100) / 100;
        return {
          ...pkg,
          guide_price: gPrice,
          client_price: cPrice,
          platform_fee: pFee,
          priceUSD: cPrice,
        };
      });
    }

    if (data.durationDays !== undefined) {
      updateData.durationDays = Math.max(1, Math.min(30, Number(data.durationDays) || 1));
    }
    if (data.tourFormat === "PRIVATE" || data.tourFormat === "GROUP") {
      updateData.tourFormat = data.tourFormat;
    }
    if (Array.isArray(data.blockedDates)) {
      updateData.blockedDates = data.blockedDates.filter(
        (d: any) => typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d)
      );
    }
    if (Array.isArray(data.addOns)) {
      updateData.addOns = data.addOns
        .filter((a: any) => a && String(a.name || "").trim() && Number(a.guide_price ?? a.priceUSD) > 0)
        .map((a: any, idx: number) => {
          const gPrice = Math.round(parseFloat(String(a.guide_price ?? a.priceUSD ?? "0")) * 100) / 100;
          const cPrice = Math.round(gPrice * 1.10 * 100) / 100;
          const pFee = Math.round((cPrice - gPrice) * 100) / 100;
          return {
            id: a.id || `addon_${Date.now()}_${idx}`,
            name: String(a.name).trim(),
            category: String(a.category || "EXTRA"),
            perPerson: Boolean(a.perPerson),
            guide_price: gPrice,
            client_price: cPrice,
            platform_fee: pFee,
            priceUSD: cPrice,
          };
        });
    }

    const updated = await prisma.gig.update({
      where: { id: id },
      data: updateData,
    });

    return NextResponse.json(updated);
  } catch (error: any) {
    console.error("Gig update error:", error);
    return NextResponse.json({ message: error?.message || "Internal server error" }, { status: 500 });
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

    const user = session.user as any;
    const resolvedUserId = await resolveSessionUserId(user);
    const gig = await prisma.gig.findUnique({ where: { id: id } });

    if (!gig) {
      return NextResponse.json({ message: "Gig not found" }, { status: 404 });
    }

    if (gig.guideId !== resolvedUserId && gig.guideId !== user.id && user.role !== "ADMIN") {
      return NextResponse.json({ message: "Forbidden" }, { status: 403 });
    }

    // Execute check + soft/hard delete atomically inside a single DB transaction to prevent race conditions
    const result = await prisma.$transaction(async (tx) => {
      // 1. Block deletion if ANY booking still has locked funds, active tour, dispute, or in-flight txHash
      const activeEscrowCount = await tx.booking.count({
        where: {
          gigId: id,
          OR: [
            { status: { in: ["CONFIRMED", "PAID", "IN_PROGRESS", "DISPUTED"] } },
            {
              AND: [
                { txHash: { not: null } },
                { txHash: { not: "" } },
                { status: { notIn: ["COMPLETED", "CANCELLED", "EXPIRED"] } },
              ],
            },
          ],
        },
      });

      if (activeEscrowCount > 0) {
        return {
          status: 400 as const,
          body: {
            message:
              "Cannot delete gig with active bookings, ongoing tours, open disputes, or pending on-chain transactions. Complete or cancel them first, or deactivate the gig (isActive: false) to stop accepting new bookings.",
          },
        };
      }

      // 2. If the gig has ANY historical bookings, soft-delete (deactivate) to preserve append-only financial/audit records
      const totalBookingCount = await tx.booking.count({
        where: { gigId: id },
      });

      if (totalBookingCount > 0) {
        await tx.gig.update({
          where: { id },
          data: { isActive: false },
        });
        return {
          status: 200 as const,
          body: {
            softDeleted: true,
            message:
              "Gig has been deactivated and hidden from Explore. Historical bookings, receipts, and on-chain audit logs are permanently preserved.",
          },
        };
      }

      // 3. Hard delete ONLY when the gig has zero bookings (never delete paymentAuditLog or escrowPayout)
      const conversations = await tx.conversation.findMany({
        where: { gigId: id },
        select: { id: true },
      });
      const convIds = conversations.map((c) => c.id);
      if (convIds.length > 0) {
        await tx.message.deleteMany({ where: { conversationId: { in: convIds } } });
        await tx.conversation.deleteMany({ where: { id: { in: convIds } } });
      }

      await tx.gigBoost.deleteMany({ where: { gigId: id } });
      await tx.gig.delete({ where: { id } });

      return {
        status: 200 as const,
        body: {
          softDeleted: false,
          message: "Gig permanently deleted.",
        },
      };
    });

    return NextResponse.json(result.body, { status: result.status });
  } catch (error: any) {
    console.error("Gig delete error:", error);
    return NextResponse.json({ message: error?.message || "Internal server error" }, { status: 500 });
  }
}
