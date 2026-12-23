/**
 * Edge-compatible global API rate limiter.
 * - Uses Upstash Redis REST API automatically when UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN are set.
 * - Falls back to a bounded in-memory window Map when Redis is not configured.
 */

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  retryAfterSeconds: number;
}

interface Bucket {
  count: number;
  resetAt: number;
}

const memoryBuckets = new Map<string, Bucket>();
const MAX_BUCKETS = 5000;

function pruneMemoryBuckets(now: number) {
  if (memoryBuckets.size <= MAX_BUCKETS) return;
  for (const [key, bucket] of memoryBuckets.entries()) {
    if (bucket.resetAt <= now) {
      memoryBuckets.delete(key);
    }
  }
  if (memoryBuckets.size > MAX_BUCKETS) {
    const oldestKey = memoryBuckets.keys().next().value;
    if (oldestKey) memoryBuckets.delete(oldestKey);
  }
}

function checkMemoryRateLimit(key: string, limit: number, windowSeconds: number): RateLimitResult {
  const now = Date.now();
  const windowMs = windowSeconds * 1000;
  const existing = memoryBuckets.get(key);

  if (!existing || existing.resetAt <= now) {
    pruneMemoryBuckets(now);
    memoryBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return {
      allowed: true,
      limit,
      remaining: Math.max(0, limit - 1),
      retryAfterSeconds: windowSeconds,
    };
  }

  existing.count += 1;
  const retryAfterSeconds = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
  return {
    allowed: existing.count <= limit,
    limit,
    remaining: Math.max(0, limit - existing.count),
    retryAfterSeconds,
  };
}

async function checkUpstashRateLimit(
  key: string,
  limit: number,
  windowSeconds: number,
  url: string,
  token: string
): Promise<RateLimitResult | null> {
  try {
    const res = await fetch(`${url.replace(/\/$/, "")}/pipeline`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify([
        ["INCR", key],
        ["EXPIRE", key, String(windowSeconds), "NX"],
        ["TTL", key],
      ]),
    });

    if (!res.ok) return null;
    const data = (await res.json()) as Array<{ result?: number }>;
    const count = Number(data?.[0]?.result ?? 1);
    const ttl = Math.max(1, Number(data?.[2]?.result ?? windowSeconds));

    return {
      allowed: count <= limit,
      limit,
      remaining: Math.max(0, limit - count),
      retryAfterSeconds: ttl,
    };
  } catch {
    return null;
  }
}

export function getRateLimitPolicy(pathname: string): { tier: string; limit: number; windowSeconds: number } | null {
  if (!pathname.startsWith("/api/")) return null;

  // Exempt internal NextAuth session checks and cron jobs (cron has its own secret)
  if (
    pathname === "/api/auth/session" ||
    pathname === "/api/auth/providers" ||
    pathname === "/api/auth/csrf" ||
    pathname.startsWith("/api/cron/")
  ) {
    return null;
  }

  // Strict tier: auth mutations, faucet, payment verification
  if (
    pathname.startsWith("/api/auth/register") ||
    pathname.startsWith("/api/auth/forgot-password") ||
    pathname.startsWith("/api/auth/reset-password") ||
    pathname.startsWith("/api/faucet") ||
    pathname.startsWith("/api/payments/")
  ) {
    return { tier: "strict", limit: 15, windowSeconds: 60 };
  }

  // Medium tier: bookings, wallet, boost, tips
  if (
    pathname.startsWith("/api/bookings") ||
    pathname.startsWith("/api/wallet") ||
    pathname.startsWith("/api/boost") ||
    pathname.startsWith("/api/tips")
  ) {
    return { tier: "mutation", limit: 40, windowSeconds: 60 };
  }

  // General API tier
  return { tier: "general", limit: 120, windowSeconds: 60 };
}

export async function checkApiRateLimit(ip: string, pathname: string): Promise<RateLimitResult | null> {
  const policy = getRateLimitPolicy(pathname);
  if (!policy) return null;

  const cleanIp = ip.split(",")[0]?.trim() || "unknown";
  const key = `rl:${policy.tier}:${cleanIp}`;

  const upstashUrl = process.env.UPSTASH_REDIS_REST_URL;
  const upstashToken = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (upstashUrl && upstashToken) {
    const redisResult = await checkUpstashRateLimit(
      key,
      policy.limit,
      policy.windowSeconds,
      upstashUrl,
      upstashToken
    );
    if (redisResult) return redisResult;
  }

  return checkMemoryRateLimit(key, policy.limit, policy.windowSeconds);
}
