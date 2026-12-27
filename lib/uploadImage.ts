export type UploadFolder =
  | "avatars"
  | "gigs"
  | "meeting-points"
  | "kyc"
  | "proofs"
  | "reviews"
  | "meet"
  | "general";

async function compressFileToBlob(
  file: File,
  maxWidth = 1400,
  quality = 0.82
): Promise<Blob> {
  if (typeof document === "undefined" || file.type === "image/gif") {
    return file;
  }

  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        let { width, height } = img;
        if (width > maxWidth) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        }
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(file);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        canvas.toBlob(
          (blob) => resolve(blob || file),
          "image/webp",
          quality
        );
      };
      img.onerror = () => resolve(file);
      img.src = event.target?.result as string;
    };
    reader.onerror = () => resolve(file);
    reader.readAsDataURL(file);
  });
}

/**
 * Compresses an image file on the client and uploads it to Cloudflare R2 via /api/upload.
 * Returns the public R2 URL.
 */
export async function uploadImageFile(
  file: File,
  folder: UploadFolder,
  options?: { compress?: boolean; maxWidth?: number; quality?: number }
): Promise<string> {
  const shouldCompress = options?.compress !== false;
  const payloadBlob = shouldCompress
    ? await compressFileToBlob(
        file,
        options?.maxWidth ?? 1400,
        options?.quality ?? 0.82
      )
    : file;

  const formData = new FormData();
  const ext = payloadBlob.type.includes("webp") ? "webp" : "jpg";
  formData.append(
    "file",
    payloadBlob instanceof File
      ? payloadBlob
      : new File([payloadBlob], `upload.${ext}`, { type: payloadBlob.type || "image/webp" })
  );
  formData.append("folder", folder);

  const res = await fetch("/api/upload", {
    method: "POST",
    body: formData,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.url) {
    throw new Error(data?.message || "Failed to upload image");
  }

  return data.url as string;
}
