import { prismaMainnet } from "../lib/prisma";
import bcrypt from "bcryptjs";

async function main() {
  console.log("Seeding Mainnet Database (Aiven PostgreSQL)...");

  const defaultPass = process.env.ADMIN_INITIAL_PASSWORD || process.env.ADMIN_PASSWORD || "GuideBlocAdmin2026!";
  const hashedPassword = await bcrypt.hash(defaultPass, 10);

  // 1. Admin: Rayhan
  const admin = await prismaMainnet.user.upsert({
    where: { email: "rayhan@guidebloc.com" },
    update: {
      password: hashedPassword,
      role: "ADMIN",
      name: "Rayhan",
      walletAddress: "0x079D9c349741C27565ee04e31E4174F640F512aE",
    },
    create: {
      name: "Rayhan",
      email: "rayhan@guidebloc.com",
      password: hashedPassword,
      role: "ADMIN",
      walletAddress: "0x079D9c349741C27565ee04e31E4174F640F512aE",
      bio: "Official GuideBloc Platform Administrator",
    },
  });
  console.log("Mainnet Admin seeded successfully:", admin.email);

  console.log("Mainnet Database Seeding Complete!");
}

main()
  .catch((e) => {
    console.error("Mainnet seeding error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prismaMainnet.$disconnect();
  });
