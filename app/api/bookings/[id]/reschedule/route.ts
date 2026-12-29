import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { sendTransactionalEmail } from "@/lib/email";

const MAX_RESCHEDULES_PER_BOOKING = 2;

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const body = await req.json();
    const action = String(body?.action || "");

    const user = await prisma.user.findUnique({
      where: { email: session.user.email.trim().toLowerCase() },
      select: { id: true, name: true, email: true },
    });
    if (!user) {
      return NextResponse.json({ message: "User not found" }, { status: 404 });
    }

    const booking = await prisma.booking.findUnique({
      where: { id },
      include: {
        tourist: { select: { id: true, name: true, email: true } },
        gig: {
          select: {
            id: true,
            title: true,
            guideId: true,
            guide: { select: { id: true, name: true, email: true } },
          },
        },
      },
    });

    if (!booking) {
      return NextResponse.json({ message: "Booking not found" }, { status: 404 });
    }

    const isTourist = booking.touristId === user.id;
    const isGuide = booking.gig.guideId === user.id;
    if (!isTourist && !isGuide) {
      return NextResponse.json({ message: "Forbidden" }, { status: 403 });
    }

    if (!["CONFIRMED", "PAID"].includes(booking.status)) {
      return NextResponse.json(
        { message: `Cannot reschedule a booking with status ${booking.status}.` },
        { status: 400 }
      );
    }

    if (booking.startedAt) {
      return NextResponse.json(
        { message: "Tour has already started and cannot be rescheduled." },
        { status: 400 }
      );
    }

    const requesterRole = isTourist ? "TOURIST" : "GUIDE";

    if (action === "request") {
      const { newDate, newTime, reason } = body;
      if (!newDate || !newTime) {
        return NextResponse.json(
          { message: "Please select both a new date and departure time." },
          { status: 400 }
        );
      }

      if ((booking.rescheduleCount || 0) >= MAX_RESCHEDULES_PER_BOOKING) {
        return NextResponse.json(
          {
            message: `Maximum of ${MAX_RESCHEDULES_PER_BOOKING} reschedules per booking has been reached.`,
          },
          { status: 400 }
        );
      }

      if (booking.rescheduleStatus === "PENDING") {
        return NextResponse.json(
          { message: "A reschedule request is already pending approval." },
          { status: 400 }
        );
      }

      const parsedDate = new Date(newDate);
      if (isNaN(parsedDate.getTime())) {
        return NextResponse.json({ message: "Invalid new date." }, { status: 400 });
      }

      const todayStart = new Date();
      todayStart.setHours(0, 0, 0, 0);
      if (parsedDate < todayStart) {
        return NextResponse.json(
          { message: "New tour date cannot be in the past." },
          { status: 400 }
        );
      }

      const updated = await prisma.booking.update({
        where: { id: booking.id },
        data: {
          rescheduleStatus: "PENDING",
          rescheduleRequestedBy: requesterRole,
          rescheduleProposedDate: parsedDate,
          rescheduleProposedTime: String(newTime),
          rescheduleReason: reason ? String(reason).slice(0, 400) : null,
        },
      });

      const recipient = isTourist ? booking.gig.guide : booking.tourist;
      const formattedNewDate = parsedDate.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      });

      if (recipient?.email) {
        sendTransactionalEmail({
          to: recipient.email,
          subject: `Reschedule Request for "${booking.gig.title}" - GuideBloc.`,
          html: `
            <h2 style="color: #0f172a; margin-top: 0;">Tour Reschedule Request</h2>
            <p>Hello ${recipient.name || "there"},</p>
            <p><strong>${user.name}</strong> (${isTourist ? "Traveler" : "Local Guide"}) requested to reschedule <strong>"${booking.gig.title}"</strong>.</p>
            <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-left: 4px solid #1d4ed8; padding: 14px 16px; border-radius: 10px; margin: 16px 0;">
              <p style="margin: 0; font-size: 13px; line-height: 1.7;">
                <strong>Proposed Date:</strong> ${formattedNewDate}<br/>
                <strong>Proposed Time:</strong> ${newTime}<br/>
                ${reason ? `<strong>Reason:</strong> ${String(reason).slice(0, 300)}` : ""}
              </p>
            </div>
            <p>Please open your GuideBloc dashboard to <strong>Approve</strong> or <strong>Decline</strong> this request.</p>
          `,
        }).catch(() => {});
      }

      return NextResponse.json({
        success: true,
        message: "Reschedule request sent! Waiting for approval.",
        booking: updated,
      });
    }

    if (action === "approve") {
      if (booking.rescheduleStatus !== "PENDING" || !booking.rescheduleProposedDate) {
        return NextResponse.json(
          { message: "No pending reschedule request to approve." },
          { status: 400 }
        );
      }

      if (booking.rescheduleRequestedBy === requesterRole) {
        return NextResponse.json(
          { message: "You cannot approve your own reschedule request." },
          { status: 403 }
        );
      }

      const updated = await prisma.booking.update({
        where: { id: booking.id },
        data: {
          bookingDate: booking.rescheduleProposedDate,
          bookingTime: booking.rescheduleProposedTime || booking.bookingTime,
          rescheduleStatus: "APPROVED",
          rescheduleCount: (booking.rescheduleCount || 0) + 1,
          rescheduleProposedDate: null,
          rescheduleProposedTime: null,
        },
      });

      const recipient = isTourist ? booking.gig.guide : booking.tourist;
      const formattedApprovedDate = updated.bookingDate.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      });

      if (recipient?.email) {
        sendTransactionalEmail({
          to: recipient.email,
          subject: `Reschedule Approved for "${booking.gig.title}" - GuideBloc.`,
          html: `
            <h2 style="color: #059669; margin-top: 0;">Reschedule Approved</h2>
            <p>Hello ${recipient.name || "there"},</p>
            <p>Your reschedule request for <strong>"${booking.gig.title}"</strong> has been approved!</p>
            <p><strong>New Schedule:</strong> ${formattedApprovedDate} · ${updated.bookingTime || "09:00 AM"}</p>
          `,
        }).catch(() => {});
      }

      return NextResponse.json({
        success: true,
        message: "Reschedule approved! Tour schedule updated.",
        booking: updated,
      });
    }

    if (action === "decline") {
      if (booking.rescheduleStatus !== "PENDING") {
        return NextResponse.json(
          { message: "No pending reschedule request to decline." },
          { status: 400 }
        );
      }

      if (booking.rescheduleRequestedBy === requesterRole) {
        return NextResponse.json(
          { message: "Use cancel_request to withdraw your own request." },
          { status: 400 }
        );
      }

      const updated = await prisma.booking.update({
        where: { id: booking.id },
        data: {
          rescheduleStatus: "DECLINED",
          rescheduleProposedDate: null,
          rescheduleProposedTime: null,
        },
      });

      return NextResponse.json({
        success: true,
        message: "Reschedule request declined. Original schedule kept.",
        booking: updated,
      });
    }

    if (action === "cancel_request") {
      if (booking.rescheduleStatus !== "PENDING" || booking.rescheduleRequestedBy !== requesterRole) {
        return NextResponse.json(
          { message: "No pending request from you to cancel." },
          { status: 400 }
        );
      }

      const updated = await prisma.booking.update({
        where: { id: booking.id },
        data: {
          rescheduleStatus: "NONE",
          rescheduleRequestedBy: null,
          rescheduleProposedDate: null,
          rescheduleProposedTime: null,
          rescheduleReason: null,
        },
      });

      return NextResponse.json({
        success: true,
        message: "Reschedule request withdrawn.",
        booking: updated,
      });
    }

    return NextResponse.json({ message: "Invalid action" }, { status: 400 });
  } catch (error: any) {
    console.error("Reschedule API error:", error);
    return NextResponse.json(
      { message: error?.message || "Failed to process reschedule" },
      { status: 500 }
    );
  }
}
