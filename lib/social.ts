export type SocialPlatform = "instagram" | "facebook" | "x" | "linkedin";

const PLATFORM_BASES: Record<SocialPlatform, string> = {
  instagram: "https://instagram.com/",
  facebook: "https://facebook.com/",
  x: "https://x.com/",
  linkedin: "https://linkedin.com/in/",
};

/**
 * Normalizes and validates a user-supplied social profile URL or handle.
 * Returns null for empty values or disallowed URL schemes (e.g. javascript:).
 */
export function normalizeSocialUrl(
  raw: unknown,
  platform: SocialPlatform
): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // Reject dangerous schemes
  const lower = trimmed.toLowerCase();
  if (
    lower.startsWith("javascript:") ||
    lower.startsWith("data:") ||
    lower.startsWith("vbscript:")
  ) {
    return null;
  }

  let candidate = trimmed;
  if (!/^https?:\/\//i.test(candidate)) {
    const cleanHandle = candidate.replace(/^@+/, "").replace(/^\/+/, "");
    if (!cleanHandle) return null;
    if (
      /^(www\.)?(instagram\.com|facebook\.com|fb\.com|x\.com|twitter\.com|linkedin\.com)\//i.test(
        cleanHandle
      )
    ) {
      candidate = `https://${cleanHandle}`;
    } else {
      candidate = `${PLATFORM_BASES[platform]}${cleanHandle}`;
    }
  }

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}
