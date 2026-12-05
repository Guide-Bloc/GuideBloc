import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import crypto from "crypto";

export const dynamic = "force-dynamic";

/**
 * GET /api/safety/share?token=<safetyShareToken>
 * Public read-only endpoint for a Tourist's emergency contact during an active tour.
 */
export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const token = (searchParams.get("token") || "").trim();

    if (!token) {
      return NextResponse.json({ message: "Safety share token is required." }, { status: 400 });
    }

    const booking = await prisma.booking.findUnique({
      where: { safetyShareToken: token },
      include: {
        gig: {
          select: {
            title: true,
            location: true,
            country: true,
            meetingPoint: true,
            lat: true,
            lng: true,
            guide: { select: { name: true } },
          },
        },
        tourist: { select: { name: true } },
        meetSession: true,
      },
    });

    if (!booking || !booking.safetyShareActive) {
      return NextResponse.json(
        { message: "This temporary location link has expired or been deactivated." },
        { status: 410 }
      );
    }

    if (["COMPLETED", "CANCELLED", "EXPIRED"].includes(booking.status)) {
      return NextResponse.json(
        { message: "Tour has ended. Temporary location data has been deleted for privacy." },
        { status: 410 }
      );
    }

    return NextResponse.json({
      active: true,
      tourTitle: booking.gig.title,
      location: `${booking.gig.location}, ${booking.gig.country}`,
      meetingPoint: booking.gig.meetingPoint,
      status: booking.status,
      touristName: booking.tourist.name || "Traveler",
      guideName: booking.gig.guide.name || "Tour Guide",
      emergencyContactName: booking.emergencyContactName,
      touristLat: booking.meetSession?.touristLat ?? booking.gig.lat ?? null,
      touristLng: booking.meetSession?.touristLng ?? booking.gig.lng ?? null,
      updatedAt: booking.meetSession?.createdAt?.toISOString() || null,
    });
  } catch (error) {
    console.error("[Safety Share GET Error]:", error);
    return NextResponse.json({ message: "Internal server error" }, { status: 500 });
  }
}

/**
 * POST /api/safety/share
 * Tourist enables or disables temporary emergency contact location sharing for an active tour.
 */
export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const user = session.user as any;
    const { bookingId, active, emergencyContactName, emergencyContactEmail } = await req.json();

    if (!bookingId) {
      return NextResponse.json({ message: "bookingId is required" }, { status: 400 });
    }

    const booking = await prisma.booking.findUnique({
      where: { id: bookingId },
      include: {
        gig: {
          select: {
            title: true,
            guide: { select: { name: true } },
          },
        },
        tourist: { select: { name: true } },
      },
    });

    if (!booking) {
      return NextResponse.json({ message: "Booking not found" }, { status: 404 });
    }

    if (booking.touristId !== user.id) {
      return NextResponse.json({ message: "Forbidden" }, { status: 403 });
    }

    if (!["CONFIRMED", "PAID", "IN_PROGRESS"].includes(booking.status)) {
      return NextResponse.json(
        { message: "Emergency sharing is only available for active tours." },
        { status: 400 }
      );
    }

    if (!active) {
      await prisma.booking.update({
        where: { id: bookingId },
        data: {
          safetyShareActive: false,
          safetyShareToken: null,
        },
      });
      return NextResponse.json({ active: false, shareUrl: null });
    }

    const token = booking.safetyShareToken || crypto.randomBytes(16).toString("hex");
    await prisma.booking.update({
      where: { id: bookingId },
      data: {
        safetyShareActive: true,
        safetyShareToken: token,
        emergencyContactName: emergencyContactName ? String(emergencyContactName).trim() : null,
        emergencyContactEmail: emergencyContactEmail ? String(emergencyContactEmail).trim() : null,
      },
    });

    // Notify Admin accounts so Admin receives the temporary live safety link
    try {
      const admins = await prisma.user.findMany({
        where: { role: "ADMIN" },
        select: { id: true },
      });
      if (admins.length > 0) {
        const sharePath = `/safety/live/${token}`;
        await prisma.mail.createMany({
          data: admins.map((a) => ({
            recipientId: a.id,
            subject: `Live Safety Share Active: ${booking.gig.title}`,
            body: `Tourist ${booking.tourist.name || "Traveler"} enabled temporary live tour location sharing (Guide: ${booking.gig.guide.name || "Guide"}). Live link: ${sharePath}${emergencyContactName ? ` | Emergency Contact: ${emergencyContactName}` : ""}`,
          })),
        });
      }
    } catch (mailErr) {
      console.error("[Safety Share Admin Notify Error]:", mailErr);
    }

    return NextResponse.json({
      active: true,
      token,
      shareUrl: `/safety/live/${token}`,
    });
  } catch (error) {
    console.error("[Safety Share POST Error]:", error);
    return NextResponse.json({ message: "Internal server error" }, { status: 500 });
  }
}
