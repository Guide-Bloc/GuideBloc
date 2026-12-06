import { PrismaClient } from "@prisma/client";

// Default connection fallback strings
export const MAINNET_DATABASE_URL =
  process.env.DATABASE_URL_MAINNET ||
  "";

export const TESTNET_DATABASE_URL =
  process.env.DATABASE_URL_TESTNET ||
  "";

/**
 * Resolves the database connection string for a given network target or environment.
 */
export function getDatabaseUrl(targetNetwork?: "mainnet" | "testnet" | "fuji"): string {
  if (targetNetwork === "testnet" || targetNetwork === "fuji") {
    return process.env.DATABASE_URL_TESTNET || TESTNET_DATABASE_URL;
  }
  if (targetNetwork === "mainnet") {
    return process.env.DATABASE_URL_MAINNET || MAINNET_DATABASE_URL;
  }

  // Determine from environment flags if not explicitly supplied
  const network = (
    process.env.APP_NETWORK ||
    process.env.NEXT_PUBLIC_AVALANCHE_NETWORK ||
    process.env.NEXT_PUBLIC_AVAX_NETWORK ||
    ""
  ).toLowerCase();

  if (network === "fuji" || network === "testnet") {
    return process.env.DATABASE_URL_TESTNET || TESTNET_DATABASE_URL;
  }
  if (network === "mainnet") {
    return process.env.DATABASE_URL_MAINNET || MAINNET_DATABASE_URL;
  }

  // Fallback to active DATABASE_URL or Mainnet
  return process.env.DATABASE_URL || MAINNET_DATABASE_URL;
}

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
  prismaMainnet: PrismaClient | undefined;
  prismaTestnet: PrismaClient | undefined;
};

function withPoolParams(url?: string): string | undefined {
  if (!url) return undefined;
  try {
    const parsed = new URL(url);
    if (!parsed.searchParams.has("connection_limit")) {
      parsed.searchParams.set("connection_limit", "1");
    }
    if (!parsed.searchParams.has("pool_timeout")) {
      parsed.searchParams.set("pool_timeout", "15");
    }
    return parsed.toString();
  } catch {
    return url;
  }
}

function createClient(url?: string): PrismaClient {
  const pooledUrl = withPoolParams(url);
  return new PrismaClient({
    datasources: pooledUrl ? { db: { url: pooledUrl } } : undefined,
  });
}

// Active client respecting the current environment/network
export const prisma =
  globalForPrisma.prisma ?? createClient(getDatabaseUrl());

/**
 * Lazy getter for Mainnet Prisma client (Aiven Cloud)
 */
export function getPrismaMainnet(): PrismaClient {
  if (!globalForPrisma.prismaMainnet) {
    globalForPrisma.prismaMainnet = createClient(
      process.env.DATABASE_URL_MAINNET || MAINNET_DATABASE_URL
    );
  }
  return globalForPrisma.prismaMainnet;
}

/**
 * Lazy getter for Testnet Prisma client (Neon Cloud)
 */
export function getPrismaTestnet(): PrismaClient {
  if (!globalForPrisma.prismaTestnet) {
    globalForPrisma.prismaTestnet = createClient(
      process.env.DATABASE_URL_TESTNET || TESTNET_DATABASE_URL
    );
  }
  return globalForPrisma.prismaTestnet;
}

/**
 * Dedicated proxy client pointing directly to Mainnet DB (Aiven)
 */
export const prismaMainnet = new Proxy({} as PrismaClient, {
  get(_target, prop) {
    const client = getPrismaMainnet();
    const value = (client as any)[prop];
    return typeof value === "function" ? value.bind(client) : value;
  },
});

/**
 * Dedicated proxy client pointing directly to Testnet DB (Neon)
 */
export const prismaTestnet = new Proxy({} as PrismaClient, {
  get(_target, prop) {
    const client = getPrismaTestnet();
    const value = (client as any)[prop];
    return typeof value === "function" ? value.bind(client) : value;
  },
});

/**
 * Helper to get Prisma client for a specific network
 */
export function getPrismaClient(network?: "mainnet" | "testnet" | "fuji"): PrismaClient {
  if (network === "testnet" || network === "fuji") {
    return prismaTestnet;
  }
  if (network === "mainnet") {
    return prismaMainnet;
  }
  return prisma;
}

/**
 * Helper to inspect active database metadata
 */
export function getActiveDatabaseInfo() {
  const url = getDatabaseUrl();
  const isAiven = url.includes("aivencloud.com");
  const isNeon = url.includes("neon.tech");
  const mainnetUrl = process.env.DATABASE_URL_MAINNET || MAINNET_DATABASE_URL;
  const isMainnet = (mainnetUrl && url === mainnetUrl) || isAiven || url.includes("mainnet");

  return {
    network: isMainnet ? "mainnet" : "testnet",
    provider: isAiven ? "Aiven PostgreSQL" : isNeon ? "Neon PostgreSQL" : "Custom PostgreSQL",
    host: url.replace(/^.*@/, "").replace(/[:/].*$/, ""),
  };
}

globalForPrisma.prisma = prisma;
