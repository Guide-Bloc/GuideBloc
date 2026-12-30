import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { generateReceiptPdf } from "@/lib/receipt";

export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const userId = (session.user as any).id;
    const userRole = (session.user as any).role;

    const booking = await prisma.booking.findUnique({
      where: { id },
      include: {
        gig: {
          include: {
            guide: { select: { id: true, name: true, email: true } },
          },
        },
        tourist: { select: { id: true, name: true, email: true } },
      },
    });

    if (!booking) {
      return NextResponse.json({ message: "Booking not found" }, { status: 404 });
    }

    if (userRole !== "ADMIN" && booking.touristId !== userId && booking.gig.guideId !== userId) {
      return NextResponse.json({ message: "Forbidden" }, { status: 403 });
    }

    const pdfBuffer = generateReceiptPdf({
      id: booking.id,
      bookingDate: booking.bookingDate.toISOString(),
      endDate: booking.endDate ? booking.endDate.toISOString() : null,
      bookingTime: booking.bookingTime || "09:00 AM",
      groupSize: booking.groupSize,
      totalPriceUSD: booking.totalPriceUSD,
      paymentNetwork: booking.paymentNetwork || "Avalanche C-Chain",
      txHash: booking.txHash || "Pending Verification",
      paymentMethod: "GuideBloc Protected Checkout",
      selectedAddOns: Array.isArray(booking.selectedAddOns)
        ? (booking.selectedAddOns as { name: string; totalUSD?: number; priceUSD?: number }[])
        : null,
      gig: { title: booking.gig.title, location: booking.gig.location },
      tourist: { name: booking.tourist.name, email: booking.tourist.email },
    });

    return new NextResponse(new Uint8Array(pdfBuffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="Receipt-${booking.id}.pdf"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error: any) {
    console.error("[Receipt PDF Download API Error]:", error);
    return NextResponse.json(
      { message: error.message || "Failed to generate receipt PDF" },
      { status: 500 }
    );
  }
}
