import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

const GEO_COORDS: Record<string, [number, number]> = {
  // Southeast Asia
  indonesia: [-6.2, 106.8],
  jakarta: [-6.2, 106.8],
  bali: [-8.4, 115.19],
  ubud: [-8.51, 115.26],
  yogyakarta: [-7.79, 110.37],
  vietnam: [21.03, 105.85],
  "ha long": [20.95, 107.07],
  "quang ninh": [21.01, 107.29],
  hanoi: [21.03, 105.85],
  "ho chi minh": [10.82, 106.63],
  thailand: [13.76, 100.5],
  bangkok: [13.76, 100.5],
  phuket: [7.88, 98.39],
  chiang: [18.79, 98.98],
  singapore: [1.35, 103.82],
  malaysia: [3.14, 101.69],
  "kuala lumpur": [3.14, 101.69],
  philippines: [14.6, 120.98],
  manila: [14.6, 120.98],
  // East Asia
  japan: [35.68, 139.69],
  tokyo: [35.68, 139.69],
  kyoto: [35.01, 135.77],
  osaka: [34.69, 135.5],
  "south korea": [37.57, 126.98],
  seoul: [37.57, 126.98],
  // Europe & Americas
  france: [48.86, 2.35],
  paris: [48.86, 2.35],
  italy: [41.9, 12.5],
  rome: [41.9, 12.5],
  switzerland: [46.02, 7.75],
  zermatt: [46.02, 7.75],
  spain: [40.42, -3.7],
  uk: [51.51, -0.13],
  london: [51.51, -0.13],
  "united states": [40.71, -74.01],
  usa: [40.71, -74.01],
  "new york": [40.71, -74.01],
  australia: [-33.87, 151.21],
  sydney: [-33.87, 151.21],
};

function resolveCoords(country: string, location: string, index: number): [number, number] {
  const hay = `${location} ${country}`.toLowerCase();
  for (const [key, coords] of Object.entries(GEO_COORDS)) {
    if (hay.includes(key)) {
      // Slight deterministic offset so multiple tours in the same city don't overlap identically
      const offsetLat = ((index % 3) - 1) * 1.4;
      const offsetLng = ((Math.floor(index / 3) % 3) - 1) * 1.8;
      return [coords[0] + offsetLat, coords[1] + offsetLng];
    }
  }
  return [-6.2 + (index % 4) * 3, 106.8 + (index % 5) * 4];
}

function mapBookingProgress(status?: string | null) {
  switch (status) {
    case "COMPLETED":
      return { status: "COMPLETED", label: "Escrow Settled", percent: 100 };
    case "IN_PROGRESS":
      return { status: "IN_PROGRESS", label: "Tour In Progress", percent: 75 };
    case "DISPUTED":
      return { status: "DISPUTED", label: "Dispute Review", percent: 60 };
    case "CONFIRMED":
    case "PAID":
      return { status: "CONFIRMED", label: "Escrow Locked", percent: 50 };
    case "PENDING":
      return { status: "PENDING", label: "Pending Payment", percent: 25 };
    default:
      return { status: "OPEN", label: "Open for Booking", percent: 15 };
  }
}

export async function GET() {
  try {
    const gigs = await prisma.gig.findMany({
      where: { isActive: true },
      orderBy: [{ featured_until: "desc" }, { createdAt: "desc" }],
      select: {
        id: true,
        title: true,
        location: true,
        country: true,
        priceUSD: true,
        category: true,
        durationHours: true,
        maxGroupSize: true,
        featured_until: true,
        images: true,
        guide: {
          select: {
            name: true,
            avatar: true,
            country: true,
          },
        },
        reviews: {
          select: {
            rating: true,
          },
        },
      },
    });

    const tours = gigs.map((g, idx) => {
      const [lat, lng] = resolveCoords(g.country, g.location, idx);
      const reviewCount = g.reviews.length;
      const avgRating =
        reviewCount > 0
          ? Number(
              (
                g.reviews.reduce((sum, r) => sum + r.rating, 0) / reviewCount
              ).toFixed(1)
            )
          : 0;
      return {
        id: g.id,
        title: g.title,
        location: g.location,
        country: g.country,
        priceUSD: g.priceUSD,
        category: g.category,
        durationHours: g.durationHours,
        maxGroupSize: g.maxGroupSize,
        featured_until: g.featured_until,
        images: g.images?.length ? g.images : ["/assets/BG.webp"],
        image: g.images?.[0] || "/assets/BG.webp",
        guide: g.guide,
        avgRating,
        reviewCount,
        lat,
        lng,
      };
    });

    return NextResponse.json({ tours });
  } catch (error) {
    console.error("[Globe API] Failed to load tours:", error);
    return NextResponse.json({ tours: [] }, { status: 200 });
  }
}
