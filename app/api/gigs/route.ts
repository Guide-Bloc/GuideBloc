import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { recalculateGigRankingScore } from "@/lib/ranking";
import { PRESET_CATEGORIES, dedupeCategories, resolveCanonicalCategory } from "@/lib/category";
import { ethers } from "ethers";

export const dynamic = "force-dynamic";

let cachedCountries: { data: string[]; timestamp: number } | null = null;
const COUNTRIES_CACHE_TTL = 60_000;

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const search = searchParams.get("search") || "";
    const category = searchParams.get("category") || "";
    const country = searchParams.get("country") || "";
    const region = searchParams.get("region") || "";
    const tourFormat = searchParams.get("tourFormat") || "";
    const multiDay = searchParams.get("multiDay") === "true";
    const minPrice = searchParams.get("minPrice");
    const maxPrice = searchParams.get("maxPrice");
    const sortBy = searchParams.get("sortBy") || "ranking";
    const page = parseInt(searchParams.get("page") || "1");
    const limit = parseInt(searchParams.get("limit") || "12");
    const guideId = searchParams.get("guideId");

    const where: any = { isActive: true };

    if (guideId) {
      let resolvedGuideId = guideId;
      if (guideId === "dummy-guide-1") {
        const dbGuide = await prisma.user.findUnique({
          where: { email: "guide@guidebloc.com" },
          select: { id: true },
        });
        if (dbGuide?.id) resolvedGuideId = dbGuide.id;
      }
      where.guideId = resolvedGuideId;
      delete where.isActive; // guides can manage inactive gigs
    }

    if (search) {
      where.OR = [
        { title: { contains: search, mode: "insensitive" } },
        { location: { contains: search, mode: "insensitive" } },
        { description: { contains: search, mode: "insensitive" } },
        { country: { contains: search, mode: "insensitive" } },
      ];
    }

    if (category) where.category = { equals: category, mode: "insensitive" };
    if (tourFormat === "PRIVATE" || tourFormat === "GROUP") {
      where.tourFormat = tourFormat;
    }
    if (multiDay) {
      where.durationDays = { gte: 2 };
    }
    
    if (country && country !== "All") {
      where.country = { contains: country, mode: "insensitive" };
    } else if (region && region !== "All") {
      const regionCountriesMap: Record<string, string[]> = {
        "Southeast Asia": ["Indonesia", "Thailand", "Vietnam", "Singapore", "Malaysia", "Philippines", "Bali"],
        "East Asia": ["Japan", "South Korea", "China", "Taiwan", "Hong Kong", "Tokyo", "Seoul"],
        "Europe": ["France", "Italy", "Spain", "United Kingdom", "Greece", "Switzerland", "Netherlands", "Germany", "Paris", "Rome"],
        "Americas": ["United States", "Canada", "Mexico", "Brazil", "Peru", "Argentina", "New York"],
        "Middle East & Africa": ["United Arab Emirates", "Egypt", "Saudi Arabia", "Turkey", "Morocco", "Dubai"],
        "Oceania": ["Australia", "New Zealand", "Sydney"],
      };
      
      const targetCountries = regionCountriesMap[region];
      if (targetCountries && targetCountries.length > 0) {
        where.OR = [
          ...(where.OR || []),
          ...targetCountries.map(c => ({ country: { contains: c, mode: "insensitive" } })),
          ...targetCountries.map(c => ({ location: { contains: c, mode: "insensitive" } })),
        ];
      }
    }

    if (minPrice || maxPrice) {
      where.priceUSD = {};
      if (minPrice) where.priceUSD.gte = parseFloat(minPrice);
      if (maxPrice) where.priceUSD.lte = parseFloat(maxPrice);
    }

    // Fetch active countries (cached) and gigs in parallel
    const countriesPromise = (cachedCountries && Date.now() - cachedCountries.timestamp < COUNTRIES_CACHE_TTL)
      ? Promise.resolve(cachedCountries.data)
      : prisma.gig.findMany({
          where: { isActive: true },
          select: { country: true },
          distinct: ["country"],
        }).then((dbCountries) => {
          const countries = Array.from(new Set(dbCountries.map((g) => g.country).filter(Boolean)));
          cachedCountries = { data: countries, timestamp: Date.now() };
          return countries;
        });

    const categoriesPromise = prisma.gig
      .findMany({
        where: { isActive: true },
        select: { category: true },
        distinct: ["category"],
      })
      .then((rows) =>
        dedupeCategories([
          ...PRESET_CATEGORIES,
          ...rows.map((r) => r.category).filter(Boolean),
        ])
      );

    const gigsPromise = prisma.gig.findMany({
      where,
      take: 60,
      include: {
        guide: { select: { id: true, name: true, avatar: true, country: true } },
      },
    });

    const [availableCountries, availableCategories, allGigs] = await Promise.all([
      countriesPromise,
      categoriesPromise,
      gigsPromise,
    ]);

    // Return actual database gigs (empty if no gigs have been created yet)
    const effectiveGigs = allGigs || [];

    // 1. Sort based on criteria
    const sortFunctions: Record<string, (a: any, b: any) => number> = {
      newest: (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      price_asc: (a, b) => a.priceUSD - b.priceUSD,
      price_desc: (a, b) => b.priceUSD - a.priceUSD,
      rating: (a, b) => (b.avgRating || 0) - (a.avgRating || 0) || (b.ranking_score || 0) - (a.ranking_score || 0),
      popular: (a, b) => (b.booking_count || 0) - (a.booking_count || 0) || (b.ranking_score || 0) - (a.ranking_score || 0),
      ranking: (a, b) => (b.ranking_score || 0) - (a.ranking_score || 0) || (b.avgRating || 0) - (a.avgRating || 0) || new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    };

    const sortFn = sortFunctions[sortBy] || sortFunctions.ranking;
    const sortedGigs = [...effectiveGigs].sort(sortFn);

    // 2. Prepend active boosted gigs (featured_until is in the future) to the top
    const now = new Date();
    const featuredGigs = (sortedGigs as any[]).filter(g => g.featured_until && new Date(g.featured_until) > now);
    const regularGigs = (sortedGigs as any[]).filter(g => !g.featured_until || new Date(g.featured_until) <= now);
    
    const finalGigs = [...featuredGigs, ...regularGigs];

    // 3. Paginate
    const total = finalGigs.length;
    const paginatedGigs = finalGigs.slice((page - 1) * limit, page * limit);

    const mergedCountries = Array.from(new Set(availableCountries || []));

    return NextResponse.json({
      gigs: paginatedGigs,
      total,
      page,
      totalPages: Math.ceil(total / limit) || 1,
      availableCountries: mergedCountries,
      availableCategories,
    });
  } catch (error) {
    console.error("Gigs GET error:", error);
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
    if (user.role !== "GUIDE" && user.role !== "ADMIN") {
      return NextResponse.json({ message: "Only guides can create gigs" }, { status: 403 });
    }

    // Resolve the actual database user ID (handles dummy/mock session IDs like "dummy-guide-1")
    const dbGuide = await prisma.user.findFirst({
      where: {
        OR: [
          ...(user.id ? [{ id: user.id }] : []),
          ...(user.email ? [{ email: user.email }] : []),
        ],
      },
      select: { id: true },
    });

    if (!dbGuide) {
      return NextResponse.json(
        { message: "Guide account not found in database. Please re-login." },
        { status: 404 }
      );
    }

    const data = await req.json();

    const guide_price = Math.round(parseFloat(data.guide_price || data.priceUSD || "0") * 100) / 100;
    const client_price = Math.round((guide_price * 1.10) * 100) / 100;
    const platform_fee = Math.round((client_price - guide_price) * 100) / 100;

    const formattedPackages = Array.isArray(data.packages)
      ? data.packages.map((pkg: any) => {
          const gPrice = parseFloat(pkg.guide_price || pkg.priceUSD || guide_price.toString());
          const cPrice = Math.round((gPrice * 1.10) * 100) / 100;
          const pFee = Math.round((cPrice - gPrice) * 100) / 100;
          return {
            ...pkg,
            guide_price: gPrice,
            client_price: cPrice,
            platform_fee: pFee,
            priceUSD: cPrice,
          };
        })
      : null;

    const formattedAddOns = Array.isArray(data.addOns)
      ? data.addOns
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
          })
      : null;

    const resolvedDurationDays = Math.max(1, Math.min(30, Number(data.durationDays) || 1));
    const resolvedTourFormat = data.tourFormat === "PRIVATE" ? "PRIVATE" : "GROUP";

    const parsedLat = data.lat !== undefined && data.lat !== null && data.lat !== "" ? parseFloat(String(data.lat)) : null;
    const parsedLng = data.lng !== undefined && data.lng !== null && data.lng !== "" ? parseFloat(String(data.lng)) : null;

    // Normalize & deduplicate category against existing DB + preset categories
    const existingCategoryRows = await prisma.gig.findMany({
      select: { category: true },
      distinct: ["category"],
    });
    const knownCategories = dedupeCategories([
      ...PRESET_CATEGORIES,
      ...existingCategoryRows.map((r) => r.category).filter(Boolean),
    ]);
    const { category: canonicalCategory } = resolveCanonicalCategory(
      String(data.category || ""),
      knownCategories
    );
    if (!canonicalCategory || canonicalCategory.length < 2) {
      return NextResponse.json(
        { message: "Please provide a valid category (at least 2 characters)." },
        { status: 400 }
      );
    }

    let resolvedPayoutAddress: string | null = null;
    if (data.payoutAddress && String(data.payoutAddress).trim() !== "") {
      const rawPayout = String(data.payoutAddress).trim();
      if (!ethers.isAddress(rawPayout)) {
        return NextResponse.json(
          { message: "Invalid custom payout wallet address. Must be a valid 0x EVM address." },
          { status: 400 }
        );
      }
      resolvedPayoutAddress = ethers.getAddress(rawPayout);
    }

    const gig = await prisma.gig.create({
      data: {
        title: data.title,
        description: data.description,
        category: canonicalCategory,
        country: data.country,
        location: data.location,
        meetingPoint: data.meetingPoint || null,
        lat: parsedLat !== null && !Number.isNaN(parsedLat) ? parsedLat : null,
        lng: parsedLng !== null && !Number.isNaN(parsedLng) ? parsedLng : null,
        meetingPointPhoto: data.meetingPointPhoto || null,
        durationHours: Number(data.durationHours) || 4,
        durationDays: resolvedDurationDays,
        tourFormat: resolvedTourFormat,
        maxGroupSize: Number(data.maxGroupSize) || 6,
        languages: Array.isArray(data.languages) ? data.languages : ["English"],
        images: Array.isArray(data.images) ? data.images : [],
        tags: Array.isArray(data.tags) ? data.tags : [],
        included: Array.isArray(data.included) ? data.included : [],
        excluded: Array.isArray(data.excluded) ? data.excluded : [],
        benefits: Array.isArray(data.benefits) ? data.benefits : [],
        packages: formattedPackages ?? data.packages ?? null,
        addOns: formattedAddOns,
        promos: data.promos ?? null,
        guide_price,
        client_price,
        platform_fee,
        priceUSD: client_price,
        payoutAddress: resolvedPayoutAddress,
        guideId: dbGuide.id,
        availableDays: Array.isArray(data.availableDays) && data.availableDays.length > 0
          ? data.availableDays
          : ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
        availableTimes: Array.isArray(data.availableTimes) && data.availableTimes.length > 0
          ? data.availableTimes
          : ["08:00 AM", "10:00 AM", "01:00 PM", "04:00 PM"],
        blockedDates: Array.isArray(data.blockedDates)
          ? data.blockedDates.filter((d: any) => typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d))
          : [],
      } as any,
    });

    // Calculate initial ranking score safely
    try {
      await recalculateGigRankingScore(gig.id);
    } catch (rankErr) {
      console.warn("Initial ranking calculation warning:", rankErr);
    }

    // Fetch newly created gig with updated score
    const updatedGig = await prisma.gig.findUnique({
      where: { id: gig.id }
    });

    return NextResponse.json(updatedGig || gig, { status: 201 });
  } catch (error: any) {
    console.error("Gigs POST error:", error);
    return NextResponse.json(
      { message: error?.message || "Internal server error" },
      { status: 500 }
    );
  }
}
