import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function PATCH(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user || (session.user as any).role !== "ADMIN") {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const adminId = String((session.user as any).id || "admin");
    const body = await req.json();
    const { reportId, action, adminNote } = body || {};

    if (!reportId || !["DISMISS", "WARN", "BLOCK"].includes(action)) {
      return NextResponse.json(
        { message: "Valid reportId and action (DISMISS | WARN | BLOCK) are required." },
        { status: 400 }
      );
    }

    const report = await prisma.guideReport.findUnique({
      where: { id: String(reportId) },
      include: { guide: { select: { id: true, name: true } } },
    });

    if (!report) {
      return NextResponse.json({ message: "Report not found." }, { status: 404 });
    }

    if (action === "DISMISS") {
      const updated = await prisma.guideReport.update({
        where: { id: report.id },
        data: {
          status: "DISMISSED",
          adminNote: typeof adminNote === "string" ? adminNote.trim() : null,
        },
      });
      return NextResponse.json({ report: updated });
    }

    if (action === "WARN") {
      await prisma.$transaction([
        prisma.warning.create({
          data: {
            userId: report.guideId,
            adminId,
            reason: `Reported for ${report.category.replace(/_/g, " ").toLowerCase()}`,
            details:
              (typeof adminNote === "string" && adminNote.trim()) ||
              report.description.slice(0, 300),
          },
        }),
        prisma.mail.create({
          data: {
            recipientId: report.guideId,
            subject: "Official Account Warning Notice",
            body: `Our Trust & Safety team reviewed a traveler report regarding your tour service (${report.category.replace(
              /_/g,
              " "
            )}). Please uphold GuideBloc quality standards to avoid account suspension.`,
          },
        }),
        prisma.guideReport.update({
          where: { id: report.id },
          data: {
            status: "WARNING_ISSUED",
            adminNote: typeof adminNote === "string" ? adminNote.trim() : null,
          },
        }),
      ]);
      return NextResponse.json({ status: "WARNING_ISSUED" });
    }

    // BLOCK
    await prisma.$transaction([
      prisma.user.update({
        where: { id: report.guideId },
        data: { isBlocked: true },
      }),
      prisma.warning.create({
        data: {
          userId: report.guideId,
          adminId,
          reason: `Account suspended due to ${report.category.replace(/_/g, " ").toLowerCase()}`,
          details: report.description.slice(0, 300),
        },
      }),
      prisma.guideReport.update({
        where: { id: report.id },
        data: {
          status: "BLOCKED",
          adminNote: typeof adminNote === "string" ? adminNote.trim() : null,
        },
      }),
    ]);

    return NextResponse.json({ status: "BLOCKED" });
  } catch (error) {
    console.error("Admin reports PATCH error:", error);
    return NextResponse.json({ message: "Internal server error" }, { status: 500 });
  }
}
