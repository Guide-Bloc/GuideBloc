const RESERVED_USERNAMES = new Set([
  "admin",
  "api",
  "auth",
  "dashboard",
  "explore",
  "freelancer",
  "gigs",
  "guide",
  "guides",
  "help-center",
  "how-it-works",
  "login",
  "maintenance",
  "messages",
  "milestones",
  "privacy-policy",
  "profile",
  "register",
  "safety",
  "settings",
  "team",
  "terms-of-service",
  "tourist",
  "tourists",
  "verify",
  "wallet",
]);

export function slugifyName(name: string): string {
  const normalized = (name || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 32)
    .replace(/-+$/g, "");

  return normalized || "user";
}

function randomCode(len = 5): string {
  const chars = "abcdefghijklmnopqrstuvwxyz0123456789";
  let out = "";
  for (let i = 0; i < len; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

/**
 * Generates a LinkedIn-style profile slug: `<name-slug>-<short-code>`
 * Example: "Rayhan Abbrar" -> "rayhan-abbrar-lkiy3"
 */
export function generateLinkedInUsername(name: string, seedId?: string): string {
  const base = slugifyName(name);
  const cleanSeed = (seedId || "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
  const code = cleanSeed.length >= 5 ? cleanSeed.slice(-5) : randomCode(5);
  return `${base}-${code}`;
}

export function validateCustomUsername(raw: string): {
  valid: boolean;
  value?: string;
  error?: string;
} {
  const value = raw.trim().toLowerCase();
  if (value.length < 3 || value.length > 48) {
    return {
      valid: false,
      error: "Profile username must be between 3 and 48 characters.",
    };
  }
  if (!/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(value) || value.includes("--")) {
    return {
      valid: false,
      error: "Use only lowercase letters, numbers, and single hyphens (-).",
    };
  }
  if (RESERVED_USERNAMES.has(value)) {
    return {
      valid: false,
      error: "This username is reserved. Please choose another.",
    };
  }
  return { valid: true, value };
}

export async function findAvailableUsername(
  prismaClient: { user: { findUnique: (args: any) => Promise<any> } },
  name: string,
  seedId?: string
): Promise<string> {
  const firstCandidate = generateLinkedInUsername(name, seedId);
  const existing = await prismaClient.user.findUnique({
    where: { username: firstCandidate },
    select: { id: true },
  });
  if (!existing) return firstCandidate;

  const base = slugifyName(name);
  for (let i = 0; i < 8; i++) {
    const candidate = `${base}-${randomCode(5)}`;
    const hit = await prismaClient.user.findUnique({
      where: { username: candidate },
      select: { id: true },
    });
    if (!hit) return candidate;
  }

  return `${base}-${Date.now().toString(36).slice(-6)}`;
}
