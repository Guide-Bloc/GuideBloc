import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import crypto from "crypto";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { isR2Configured, uploadBufferToR2 } from "@/lib/r2";

export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions);

    const body = await req.json();
    const {
      certificationFile,
      country,
      bio,
      experienceYears,
      birthDate,
      userEmail,
    } = body;
    const targetEmail = session?.user?.email || userEmail;

    if (!targetEmail) {
      return NextResponse.json(
        { message: "Unauthorized. Please connect your Google account first." },
        { status: 401 }
      );
    }

    if (!certificationFile) {
      return NextResponse.json(
        { message: "A valid certificate file is required." },
        { status: 400 }
      );
    }

    if (!country || !String(country).trim()) {
      return NextResponse.json(
        { message: "Country is required." },
        { status: 400 }
      );
    }

    if (!experienceYears || !String(experienceYears).trim()) {
      return NextResponse.json(
        { message: "Experience is required." },
        { status: 400 }
      );
    }

    if (!birthDate) {
      return NextResponse.json(
        { message: "Date of birth is required." },
        { status: 400 }
      );
    }

    const parsedBirthDate = new Date(birthDate);
    if (isNaN(parsedBirthDate.getTime())) {
      return NextResponse.json(
        { message: "Invalid date of birth." },
        { status: 400 }
      );
    }

    if (!bio || String(bio).trim().length < 10) {
      return NextResponse.json(
        { message: "Please provide a short bio (at least 10 characters)." },
        { status: 400 }
      );
    }

    // Verify user exists
    const user = await prisma.user.findUnique({
      where: { email: targetEmail },
    });

    if (!user) {
      return NextResponse.json(
        { message: "User account not found." },
        { status: 404 }
      );
    }

    // Enforce single verification request per guide
    if (
      user.guideStatus === "PENDING" ||
      user.guideStatus === "APPROVED" ||
      user.guideStatus === "REJECTED" ||
      Boolean(user.certificationFile)
    ) {
      return NextResponse.json(
        { message: "Verification request already submitted. Only one submission is allowed." },
        { status: 409 }
      );
    }

    // Upload certificate to Cloudflare R2 with opaque key (never store original filename)
    let storedCertUrl = String(certificationFile);
    if (typeof certificationFile === "string" && certificationFile.startsWith("data:")) {
      const match = certificationFile.match(/^data:([^;]+);base64,(.+)$/);
      if (!match) {
        return NextResponse.json(
          { message: "Invalid certificate file format." },
          { status: 400 }
        );
      }
      const mimeType = match[1];
      const base64Data = match[2];
      const extMap: Record<string, string> = {
        "application/pdf": "pdf",
        "image/jpeg": "jpg",
        "image/png": "png",
        "image/webp": "webp",
      };
      const ext = extMap[mimeType] || "bin";
      const fileBuffer = Buffer.from(base64Data, "base64");

      if (isR2Configured()) {
        const opaqueKey = `certificates/${user.id}/${crypto.randomUUID()}.${ext}`;
        const uploaded = await uploadBufferToR2(fileBuffer, opaqueKey, mimeType);
        storedCertUrl = uploaded.url;
      }
    }

    // Update user to Guide with PENDING status and store R2 certificate URL + profile details
    const updatedUser = await prisma.user.update({
      where: { email: targetEmail },
      data: {
        role: "GUIDE",
        guideStatus: "PENDING",
        certificationFile: storedCertUrl,
        certificationText: `Experience: ${String(experienceYears).trim()} · Submitted via Tour Guide Onboarding`,
        country: String(country).trim(),
        bio: String(bio).trim(),
        birthDate: parsedBirthDate,
      },
    });

    // Attempt to trigger welcome/confirmation email
    try {
      const { triggerWelcomeEmail } = await import("@/lib/email");
      await triggerWelcomeEmail(user.email.toLowerCase(), user.name, "GUIDE");
    } catch (err) {
      console.warn("Welcome email notification error (non-fatal):", err);
    }

    return NextResponse.json(
      {
        success: true,
        message: "Credentials submitted successfully. Your guide profile is under review.",
        userId: updatedUser.id,
      },
      { status: 200 }
    );
  } catch (error: any) {
    console.error("Verify guide error:", error);
    return NextResponse.json(
      { message: error?.message || "Internal server error occurred." },
      { status: 500 }
    );
  }
}
