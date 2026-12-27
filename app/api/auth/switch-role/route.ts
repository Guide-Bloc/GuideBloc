import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const ALLOWED_ROLES = ["ADMIN", "GUIDE", "TOURIST"] as const;

export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const email = session.user.email.trim().toLowerCase();
    const masterEmail = (process.env.MASTER_ACCOUNT_EMAIL || "rayhan@guidebloc.com").trim().toLowerCase();
    if (!masterEmail || email !== masterEmail) {
      return NextResponse.json(
        { message: "Role switching is restricted to the master account." },
        { status: 403 }
      );
    }

    const body = await req.json();
    const targetRole = String(body?.role || "").toUpperCase();
    if (!ALLOWED_ROLES.includes(targetRole as any)) {
      return NextResponse.json({ message: "Invalid role specified." }, { status: 400 });
    }

    const updated = await prisma.user.update({
      where: { email: masterEmail },
      data: {
        role: targetRole as "ADMIN" | "GUIDE" | "TOURIST",
        ...(targetRole === "GUIDE" ? { guideStatus: "APPROVED" } : {}),
      },
      select: { id: true, email: true, role: true, guideStatus: true },
    });

    return NextResponse.json({
      success: true,
      role: updated.role,
      guideStatus: updated.guideStatus,
    });
  } catch (error: any) {
    console.error("Switch role error:", error);
    return NextResponse.json(
      { message: error?.message || "Internal server error" },
      { status: 500 }
    );
  }
}
