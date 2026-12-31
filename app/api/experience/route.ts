import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const experiences = await prisma.booking.findMany({
      where: {
        status: "COMPLETED",
        AND: [
          {
            OR: [
              { proofPhoto: { startsWith: "https://" } },
              { proofPhoto: { startsWith: "http://" } },
              { proofPhoto: { startsWith: "/" } },
              { proofPhoto: { startsWith: "data:image/" } },
            ],
          },
        ],
        tourist: {
          name: { notIn: ["Alexander Rayhan", "Rayhan Tourist"] },
          email: { notIn: ["rayhanabbrar233@gmail.com", "tourist@guidebloc.com"] },
        },
      },
      select: {
        id: true,
        proofPhoto: true,
        bookingTime: true,
        gig: {
          select: {
            title: true,
            location: true,
          },
        },
        tourist: {
          select: {
            name: true,
            avatar: true,
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
      take: 8,
    });

    return NextResponse.json({ experiences });
  } catch (error: any) {
    console.error("Failed to fetch experiences:", error);
    return NextResponse.json({ message: "Internal server error" }, { status: 500 });
  }
}
