import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { findAvailableUsername } from "../lib/username";

const prisma = new PrismaClient();

async function main() {
  const users = await prisma.user.findMany({
    where: { username: null },
    select: { id: true, name: true },
  });

  console.log(`Found ${users.length} user(s) without username.`);

  for (const u of users) {
    const username = await findAvailableUsername(prisma, u.name, u.id);
    await prisma.user.update({
      where: { id: u.id },
      data: { username },
    });
    console.log(`Assigned ${username} -> ${u.name} (${u.id})`);
  }

  console.log("Backfill complete.");
}

main()
  .catch((err) => {
    console.error("Backfill failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
