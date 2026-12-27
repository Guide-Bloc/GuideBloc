/**
 * One-time migration script:
 * Finds all Base64 `data:image/...;base64,...` strings stored in PostgreSQL,
 * uploads each image to Cloudflare R2, and replaces the DB column with the R2 URL.
 *
 * Usage:
 *   npx tsx scripts/migrate-images-to-r2.ts --dry-run   # preview only
 *   npx tsx scripts/migrate-images-to-r2.ts             # execute migration
 */
import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import {
  buildR2ObjectKey,
  isR2Configured,
  parseBase64DataUrl,
  uploadBufferToR2,
} from "../lib/r2";

const prisma = new PrismaClient();
const isDryRun = process.argv.includes("--dry-run");

function isBase64Image(val?: string | null): val is string {
  return Boolean(val && val.startsWith("data:image/"));
}

async function migrateSingleField(
  value: string | null | undefined,
  folder: string,
  ownerId: string
): Promise<string | null> {
  if (!isBase64Image(value)) return null;
  const parsed = parseBase64DataUrl(value);
  if (!parsed) return null;

  if (isDryRun) {
    return `[DRY-RUN] https://r2/${folder}/${ownerId}.webp (${parsed.bytes.byteLength} bytes)`;
  }

  const key = buildR2ObjectKey(folder, ownerId, parsed.contentType);
  const uploaded = await uploadBufferToR2(parsed.bytes, parsed.contentType, key);
  return uploaded.url;
}

async function main() {
  if (!isDryRun && !isR2Configured()) {
    console.error(
      "Missing Cloudflare R2 env vars. Set R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET_NAME, and R2_PUBLIC_URL in .env first."
    );
    process.exit(1);
  }

  console.log(
    isDryRun
      ? "=== DRY RUN: Scanning PostgreSQL for Base64 images ==="
      : "=== MIGRATING Base64 images from PostgreSQL to Cloudflare R2 ==="
  );

  let migratedCount = 0;

  // 1. Users (avatar, idCardPhoto, passportPhoto, certificationFile)
  const users = await prisma.user.findMany({
    select: {
      id: true,
      avatar: true,
      idCardPhoto: true,
      passportPhoto: true,
      certificationFile: true,
    },
  });

  for (const u of users) {
    const data: Record<string, string> = {};
    const newAvatar = await migrateSingleField(u.avatar, "avatars", u.id);
    if (newAvatar) {
      data.avatar = newAvatar;
      migratedCount++;
    }
    const newIdCard = await migrateSingleField(u.idCardPhoto, "kyc", u.id);
    if (newIdCard) {
      data.idCardPhoto = newIdCard;
      migratedCount++;
    }
    const newPassport = await migrateSingleField(u.passportPhoto, "kyc", u.id);
    if (newPassport) {
      data.passportPhoto = newPassport;
      migratedCount++;
    }
    const newCert = await migrateSingleField(u.certificationFile, "kyc", u.id);
    if (newCert) {
      data.certificationFile = newCert;
      migratedCount++;
    }

    if (!isDryRun && Object.keys(data).length > 0) {
      await prisma.user.update({ where: { id: u.id }, data });
      console.log(`Updated User ${u.id}:`, Object.keys(data).join(", "));
    }
  }

  // 2. Gigs (images[], meetingPointPhoto)
  const gigs = await prisma.gig.findMany({
    select: { id: true, images: true, meetingPointPhoto: true },
  });

  for (const g of gigs) {
    let changed = false;
    const updatedImages: string[] = [];

    for (const img of g.images) {
      const migratedUrl = await migrateSingleField(img, "gigs", g.id);
      if (migratedUrl) {
        updatedImages.push(migratedUrl);
        migratedCount++;
        changed = true;
      } else {
        updatedImages.push(img);
      }
    }

    const newMeetingPhoto = await migrateSingleField(
      g.meetingPointPhoto,
      "meeting-points",
      g.id
    );
    if (newMeetingPhoto) {
      migratedCount++;
      changed = true;
    }

    if (!isDryRun && changed) {
      await prisma.gig.update({
        where: { id: g.id },
        data: {
          images: updatedImages,
          ...(newMeetingPhoto ? { meetingPointPhoto: newMeetingPhoto } : {}),
        },
      });
      console.log(`Updated Gig ${g.id}`);
    }
  }

  // 3. Bookings (proofPhoto)
  const bookings = await prisma.booking.findMany({
    where: { proofPhoto: { startsWith: "data:image/" } },
    select: { id: true, proofPhoto: true },
  });
  for (const b of bookings) {
    const newProof = await migrateSingleField(b.proofPhoto, "proofs", b.id);
    if (newProof) {
      migratedCount++;
      if (!isDryRun) {
        await prisma.booking.update({
          where: { id: b.id },
          data: { proofPhoto: newProof },
        });
        console.log(`Updated Booking ${b.id}`);
      }
    }
  }

  // 4. Reviews (images[])
  const reviews = await prisma.review.findMany({
    select: { id: true, images: true },
  });
  for (const r of reviews) {
    let changed = false;
    const updatedImages: string[] = [];
    for (const img of r.images) {
      const migratedUrl = await migrateSingleField(img, "reviews", r.id);
      if (migratedUrl) {
        updatedImages.push(migratedUrl);
        migratedCount++;
        changed = true;
      } else {
        updatedImages.push(img);
      }
    }
    if (!isDryRun && changed) {
      await prisma.review.update({
        where: { id: r.id },
        data: { images: updatedImages },
      });
      console.log(`Updated Review ${r.id}`);
    }
  }

  // 5. Messages (mediaUrl)
  const messages = await prisma.message.findMany({
    where: { mediaUrl: { startsWith: "data:image/" } },
    select: { id: true, mediaUrl: true },
  });
  for (const m of messages) {
    const newMedia = await migrateSingleField(m.mediaUrl, "general", m.id);
    if (newMedia) {
      migratedCount++;
      if (!isDryRun) {
        await prisma.message.update({
          where: { id: m.id },
          data: { mediaUrl: newMedia },
        });
        console.log(`Updated Message ${m.id}`);
      }
    }
  }

  // 6. MeetSessions (touristPhoto, guidePhoto)
  const meets = await prisma.meetSession.findMany({
    select: { id: true, touristPhoto: true, guidePhoto: true },
  });
  for (const ms of meets) {
    const data: Record<string, string> = {};
    const tPhoto = await migrateSingleField(ms.touristPhoto, "meet", ms.id);
    if (tPhoto) {
      data.touristPhoto = tPhoto;
      migratedCount++;
    }
    const gPhoto = await migrateSingleField(ms.guidePhoto, "meet", ms.id);
    if (gPhoto) {
      data.guidePhoto = gPhoto;
      migratedCount++;
    }
    if (!isDryRun && Object.keys(data).length > 0) {
      await prisma.meetSession.update({ where: { id: ms.id }, data });
      console.log(`Updated MeetSession ${ms.id}`);
    }
  }

  console.log(
    isDryRun
      ? `=== DRY RUN COMPLETE: Found ${migratedCount} Base64 image(s) ready to migrate ===`
      : `=== MIGRATION COMPLETE: Migrated ${migratedCount} image(s) to Cloudflare R2 ===`
  );
}

main()
  .catch((err) => {
    console.error("Migration error:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
