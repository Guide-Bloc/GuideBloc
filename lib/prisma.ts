import { PrismaClient } from "@prisma/client";
import { Pool, neonConfig } from "@neondatabase/serverless";
import { PrismaNeon } from "@prisma/adapter-neon";
import { cookies } from "next/headers";
import { ACTIVE_NETWORK } from "./crypto/networkConfig";

if (typeof WebSocket !== "undefined") {
  neonConfig.webSocketConstructor = WebSocket;
}
// Use stateless HTTP fetch for Pool queries so Cloudflare Workers never fail with
// cross-request WebSocket I/O errors ("Cannot perform I/O on behalf of a different request").
neonConfig.poolQueryViaFetch = true;

// Default connection fallback strings
export const MAINNET_DATABASE_URL =
  process.env.DATABASE_URL_MAINNET ||
  "";

export const TESTNET_DATABASE_URL =
  process.env.DATABASE_URL_TESTNET ||
  "";

/**
 * Resolves the database connection string for a given network target or environment.
 * Aligns with ACTIVE_NETWORK ("sepolia" | "fuji" -> Testnet DB, "mainnet" -> Mainnet DB).
 */
export function getDatabaseUrl(targetNetwork?: "mainnet" | "testnet" | "fuji"): string {
  if (targetNetwork === "testnet" || targetNetwork === "fuji") {
    return process.env.DATABASE_URL_TESTNET || TESTNET_DATABASE_URL;
  }
  if (targetNetwork === "mainnet") {
    return process.env.DATABASE_URL_MAINNET || MAINNET_DATABASE_URL;
  }

  const network = (
    process.env.APP_NETWORK ||
    process.env.NEXT_PUBLIC_ACTIVE_NETWORK ||
    ACTIVE_NETWORK
  ).toLowerCase();

  if (network === "mainnet") {
    return process.env.DATABASE_URL_MAINNET || MAINNET_DATABASE_URL || process.env.DATABASE_URL || "";
  }

  return process.env.DATABASE_URL_TESTNET || TESTNET_DATABASE_URL || process.env.DATABASE_URL || "";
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
  const connectionString = withPoolParams(url);
  if (!connectionString) {
    return new PrismaClient();
  }
  const pool = new Pool({ connectionString });
  const adapter = new PrismaNeon(pool);
  return new PrismaClient({ adapter } as any);
}

/**
 * Resolves the active network ("mainnet" | "testnet") for the current request
 * from the `guidebloc_active_network` cookie, falling back to env / ACTIVE_NETWORK.
 */
async function getRequestNetwork(): Promise<"mainnet" | "testnet"> {
  try {
    const cookieStore = await cookies();
    const val = cookieStore.get("guidebloc_active_network")?.value;
    if (val === "mainnet") return "mainnet";
    if (val === "sepolia" || val === "fuji" || val === "testnet") return "testnet";
  } catch {
    // Called outside Next.js request context (build, CLI script, etc.)
  }
  const fallback = (
    process.env.APP_NETWORK ||
    process.env.NEXT_PUBLIC_ACTIVE_NETWORK ||
    ACTIVE_NETWORK
  ).toLowerCase();
  return fallback === "mainnet" ? "mainnet" : "testnet";
}

export async function getRequestPrismaClient(): Promise<PrismaClient> {
  const net = await getRequestNetwork();
  return net === "mainnet" ? getPrismaMainnet() : getPrismaTestnet();
}

function createDeferredQuery(model: string | symbol, method: string | symbol, args: any[]) {
  const execute = async () => {
    const client = await getRequestPrismaClient();
    return (client as any)[model][method](...args);
  };
  return {
    __build: (client: PrismaClient) => (client as any)[model][method](...args),
    then: (onFulfilled?: any, onRejected?: any) => execute().then(onFulfilled, onRejected),
    catch: (onRejected?: any) => execute().catch(onRejected),
    finally: (onFinally?: any) => execute().finally(onFinally),
  };
}

/**
 * Request-aware Prisma client: automatically routes every query to
 * Mainnet DB or Testnet DB based on the user's NetworkSwitcher cookie.
 */
export const prisma: PrismaClient = new Proxy({} as PrismaClient, {
  get(_target, prop) {
    if (prop === "$transaction") {
      return async (arg: any, options?: any) => {
        const client = await getRequestPrismaClient();
        if (Array.isArray(arg)) {
          const ops = arg.map((op) =>
            op && typeof op.__build === "function" ? op.__build(client) : op
          );
          return client.$transaction(ops, options);
        }
        return client.$transaction(arg, options);
      };
    }

    if (typeof prop === "string" && prop.startsWith("$")) {
      return async (...args: any[]) => {
        const client = await getRequestPrismaClient();
        const fn = (client as any)[prop];
        return typeof fn === "function" ? fn.apply(client, args) : fn;
      };
    }

    return new Proxy(
      {},
      {
        get(_modelTarget, method) {
          return (...args: any[]) => createDeferredQuery(prop, method, args);
        },
      }
    );
  },
});

/**
 * Lazy getter for Mainnet Prisma client (Aiven / Neon Cloud).
 * Never caches Pool in globalThis in production/Cloudflare Workers to avoid cross-request I/O 500 errors.
 */
export function getPrismaMainnet(): PrismaClient {
  const url = process.env.DATABASE_URL_MAINNET || MAINNET_DATABASE_URL;
  if (process.env.NODE_ENV === "development") {
    if (!globalForPrisma.prismaMainnet) {
      globalForPrisma.prismaMainnet = createClient(url);
    }
    return globalForPrisma.prismaMainnet;
  }
  return createClient(url);
}

/**
 * Lazy getter for Testnet Prisma client (Neon Cloud).
 * Never caches Pool in globalThis in production/Cloudflare Workers to avoid cross-request I/O 500 errors.
 */
export function getPrismaTestnet(): PrismaClient {
  const url = process.env.DATABASE_URL_TESTNET || TESTNET_DATABASE_URL;
  if (process.env.NODE_ENV === "development") {
    if (!globalForPrisma.prismaTestnet) {
      globalForPrisma.prismaTestnet = createClient(url);
    }
    return globalForPrisma.prismaTestnet;
  }
  return createClient(url);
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
