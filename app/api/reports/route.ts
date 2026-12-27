import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const VALID_CATEGORIES = new Set([
  "POOR_PERFORMANCE",
  "SEVERE_DELAY",
  "UNPROFESSIONAL",
  "MISLEADING_TOUR",
  "SAFETY_SCAM",
]);

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const user = session.user as any;
    const isAdmin = user.role === "ADMIN";

    const reports = await prisma.guideReport.findMany({
      where: isAdmin ? undefined : { reporterId: user.id },
      include: {
        reporter: { select: { id: true, name: true, email: true } },
        guide: {
          select: {
            id: true,
            name: true,
            email: true,
            username: true,
            isBlocked: true,
          },
        },
        booking: {
          select: {
            id: true,
            status: true,
            gig: { select: { title: true } },
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 50,
    });

    // Compute 30-day report counts per guide for Admin "Under Review" flag
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const guideCounts: Record<string, number> = {};
    for (const r of reports) {
      if (r.status !== "DISMISSED" && r.createdAt >= thirtyDaysAgo) {
        guideCounts[r.guideId] = (guideCounts[r.guideId] || 0) + 1;
      }
    }

    return NextResponse.json({ reports, guideCounts });
  } catch (error) {
    console.error("Reports GET error:", error);
    return NextResponse.json({ message: "Internal server error" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const reporterId = String((session.user as any).id || "");
    const body = await req.json();
    const {
      guideId,
      bookingId,
      category,
      description,
      evidenceUrl,
    } = body || {};

    if (!guideId || !category || !description?.trim()) {
      return NextResponse.json(
        { message: "Guide, category, and description are required." },
        { status: 400 }
      );
    }

    if (!VALID_CATEGORIES.has(String(category))) {
      return NextResponse.json(
        { message: "Invalid report category." },
        { status: 400 }
      );
    }

    if (reporterId === guideId) {
      return NextResponse.json(
        { message: "You cannot report your own profile." },
        { status: 400 }
      );
    }

    // If bookingId provided, verify ownership and enforce 1 report per booking
    let verifiedBookingId: string | null = null;
    if (bookingId) {
      const booking = await prisma.booking.findFirst({
        where: { id: String(bookingId), touristId: reporterId },
        include: { gig: { select: { guideId: true, title: true } } },
      });
      if (!booking || booking.gig.guideId !== guideId) {
        return NextResponse.json(
          { message: "Booking not found for this guide." },
          { status: 404 }
        );
      }
      const existing = await prisma.guideReport.findFirst({
        where: { reporterId, bookingId: booking.id },
        select: { id: true },
      });
      if (existing) {
        return NextResponse.json(
          { message: "You have already submitted a report for this booking." },
          { status: 409 }
        );
      }
      verifiedBookingId = booking.id;
    }

    const guide = await prisma.user.findUnique({
      where: { id: String(guideId) },
      select: { id: true, name: true },
    });
    if (!guide) {
      return NextResponse.json({ message: "Guide not found." }, { status: 404 });
    }

    const report = await prisma.guideReport.create({
      data: {
        reporterId,
        guideId: guide.id,
        bookingId: verifiedBookingId,
        category: String(category),
        description: String(description).trim().slice(0, 1500),
        evidenceUrl:
          typeof evidenceUrl === "string" && evidenceUrl.startsWith("https://")
            ? evidenceUrl
            : null,
        status: "OPEN",
      },
    });

    // Notify admins in-app
    const admins = await prisma.user.findMany({
      where: { role: "ADMIN" },
      select: { id: true },
    });
    if (admins.length > 0) {
      await prisma.mail.createMany({
        data: admins.map((adm) => ({
          recipientId: adm.id,
          subject: `New Guide Report: ${guide.name}`,
          body: `Category: ${category}${
            verifiedBookingId ? ` · Booking: ${verifiedBookingId}` : ""
          }\n\n${String(description).trim().slice(0, 400)}`,
        })),
      });
    }

    return NextResponse.json({ report }, { status: 201 });
  } catch (error: any) {
    console.error("Reports POST error:", error);
    return NextResponse.json(
      { message: error?.message || "Failed to submit report" },
      { status: 500 }
    );
  }
}
