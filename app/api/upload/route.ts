import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import {
  buildR2ObjectKey,
  isR2Configured,
  parseBase64DataUrl,
  sanitizeFolder,
  uploadBufferToR2,
} from "@/lib/r2";

const MAX_BYTES = 6 * 1024 * 1024; // 6 MB
const ALLOWED_MIMES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/gif",
]);

export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    if (!isR2Configured()) {
      return NextResponse.json(
        {
          message:
            "Cloudflare R2 is not configured yet. Please set R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET_NAME, and R2_PUBLIC_URL.",
        },
        { status: 503 }
      );
    }

    const userId = String((session.user as any).id || "user");
    const contentTypeHeader = req.headers.get("content-type") || "";

    let bytes: Uint8Array;
    let mimeType: string;
    let folder = "general";

    if (contentTypeHeader.includes("multipart/form-data")) {
      const formData = await req.formData();
      const file = formData.get("file");
      folder = sanitizeFolder(formData.get("folder")?.toString());

      if (!(file instanceof File)) {
        return NextResponse.json({ message: "No image file provided" }, { status: 400 });
      }

      mimeType = file.type.toLowerCase();
      if (!ALLOWED_MIMES.has(mimeType)) {
        return NextResponse.json(
          { message: "Unsupported image format. Use JPG, PNG, WebP, or GIF." },
          { status: 400 }
        );
      }

      if (file.size > MAX_BYTES) {
        return NextResponse.json(
          { message: "Image exceeds 6 MB limit." },
          { status: 400 }
        );
      }

      bytes = new Uint8Array(await file.arrayBuffer());
    } else {
      const body = await req.json().catch(() => null);
      if (!body || typeof body.dataUrl !== "string") {
        return NextResponse.json({ message: "Invalid upload payload" }, { status: 400 });
      }
      folder = sanitizeFolder(body.folder);
      const parsed = parseBase64DataUrl(body.dataUrl);
      if (!parsed) {
        return NextResponse.json({ message: "Invalid base64 image data URL" }, { status: 400 });
      }
      mimeType = parsed.contentType;
      if (!ALLOWED_MIMES.has(mimeType)) {
        return NextResponse.json(
          { message: "Unsupported image format. Use JPG, PNG, WebP, or GIF." },
          { status: 400 }
        );
      }
      if (parsed.bytes.byteLength > MAX_BYTES) {
        return NextResponse.json(
          { message: "Image exceeds 6 MB limit." },
          { status: 400 }
        );
      }
      bytes = parsed.bytes;
    }

    const key = buildR2ObjectKey(folder, userId, mimeType);
    const uploaded = await uploadBufferToR2(bytes, mimeType, key);

    return NextResponse.json({
      url: uploaded.url,
      key: uploaded.key,
    });
  } catch (error: any) {
    console.error("R2 upload error:", error);
    return NextResponse.json(
      { message: error?.message || "Failed to upload image to R2" },
      { status: 500 }
    );
  }
}
