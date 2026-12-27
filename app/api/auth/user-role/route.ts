import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const email = searchParams.get("email");

    if (!email) {
      return NextResponse.json({ message: "Email is required" }, { status: 400 });
    }

    const cleanEmail = email.trim().toLowerCase();

    const DUMMY_ROLES: Record<string, string> = {
      "tourist@guidebloc.com": "TOURIST",
      "guide@guidebloc.com": "GUIDE",
      "admin@guidebloc.com": "ADMIN",
    };
    if (DUMMY_ROLES[cleanEmail]) {
      return NextResponse.json({ role: DUMMY_ROLES[cleanEmail] });
    }

    const user = await prisma.user.findFirst({
      where: {
        email: {
          equals: cleanEmail,
          mode: "insensitive",
        },
      },
      select: { role: true, guideStatus: true },
    });

    if (!user) {
      return NextResponse.json({ message: "User not found" }, { status: 404 });
    }

    return NextResponse.json({ role: user.role, guideStatus: user.guideStatus });
  } catch (error) {
    console.error("User role fetch error:", error);
    return NextResponse.json({ message: "Internal server error" }, { status: 500 });
  }
}
