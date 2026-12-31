const ALLOWED_FOLDERS = new Set([
  "avatars",
  "gigs",
  "meeting-points",
  "kyc",
  "proofs",
  "reviews",
  "meet",
  "chats",
  "general",
]);

export function sanitizeFolder(folder?: string | null): string {
  const clean = (folder || "general").trim().toLowerCase();
  return ALLOWED_FOLDERS.has(clean) ? clean : "general";
}

import { getActiveNetworkKey } from "@/lib/crypto/networkConfig";

export function getR2Config(networkOverride?: "sepolia" | "fuji" | "mainnet") {
  const accountId = process.env.R2_ACCOUNT_ID?.trim() || "";
  const accessKeyId = process.env.R2_ACCESS_KEY_ID?.trim() || "";
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY?.trim() || "";

  const activeNetwork = networkOverride || getActiveNetworkKey();
  const isMainnet = activeNetwork === "mainnet";

  const bucketName = isMainnet
    ? process.env.R2_MAINNET_BUCKET_NAME?.trim() || ""
    : process.env.R2_TESTNET_BUCKET_NAME?.trim() ||
      process.env.R2_BUCKET_NAME?.trim() ||
      "";

  const rawPublicUrl = isMainnet
    ? process.env.R2_MAINNET_PUBLIC_URL?.trim() || ""
    : process.env.R2_TESTNET_PUBLIC_URL?.trim() || process.env.R2_PUBLIC_URL?.trim() || "";

  const publicUrl = rawPublicUrl.replace(/\/+$/, "");

  return {
    accountId,
    accessKeyId,
    secretAccessKey,
    bucketName,
    publicUrl,
  };
}

export function isR2Configured(): boolean {
  const cfg = getR2Config();
  return Boolean(
    cfg.accountId &&
      cfg.accessKeyId &&
      cfg.secretAccessKey &&
      cfg.bucketName &&
      cfg.publicUrl
  );
}

function toHex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function sha256Hex(data: Uint8Array | string): Promise<string> {
  const bytes =
    typeof data === "string" ? new TextEncoder().encode(data) : new Uint8Array(data);
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return toHex(hash);
}

async function hmacSha256(
  key: ArrayBuffer | Uint8Array | string,
  data: string
): Promise<ArrayBuffer> {
  const rawKey =
    typeof key === "string"
      ? new TextEncoder().encode(key)
      : key instanceof Uint8Array
      ? new Uint8Array(key)
      : key;

  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    rawKey,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  return crypto.subtle.sign("HMAC", cryptoKey, new TextEncoder().encode(data));
}

async function getSigningKey(
  secretKey: string,
  dateStamp: string,
  region: string,
  service: string
): Promise<ArrayBuffer> {
  const kDate = await hmacSha256(`AWS4${secretKey}`, dateStamp);
  const kRegion = await hmacSha256(kDate, region);
  const kService = await hmacSha256(kRegion, service);
  return hmacSha256(kService, "aws4_request");
}

function extensionFromMime(mime: string): string {
  const m = mime.toLowerCase();
  if (m.includes("webp")) return "webp";
  if (m.includes("png")) return "png";
  if (m.includes("gif")) return "gif";
  return "jpg";
}

async function signedR2Fetch(
  method: "PUT" | "GET" | "DELETE",
  key: string,
  options?: {
    body?: Uint8Array;
    contentType?: string;
    cacheControl?: string;
  }
): Promise<{ res: Response; cleanKey: string; publicUrl: string }> {
  const cfg = getR2Config();
  if (!isR2Configured()) {
    throw new Error("Cloudflare R2 environment variables are not configured.");
  }

  const host = `${cfg.accountId}.r2.cloudflarestorage.com`;
  const cleanKey = key.replace(/^\/+/, "");
  const encodedPath = `/${cfg.bucketName}/${cleanKey
    .split("/")
    .map((seg) => encodeURIComponent(seg))
    .join("/")}`;
  const endpoint = `https://${host}${encodedPath}`;

  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
  const dateStamp = amzDate.slice(0, 8);
  const region = "auto";
  const service = "s3";

  const payloadHash = await sha256Hex(options?.body ?? new Uint8Array(0));
  const contentType = options?.contentType;

  const headerPairs: Array<[string, string]> = [];
  if (contentType) headerPairs.push(["content-type", contentType]);
  headerPairs.push(["host", host]);
  headerPairs.push(["x-amz-content-sha256", payloadHash]);
  headerPairs.push(["x-amz-date", amzDate]);

  const canonicalHeaders = headerPairs.map(([k, v]) => `${k}:${v}\n`).join("");
  const signedHeaders = headerPairs.map(([k]) => k).join(";");

  const canonicalRequest = [
    method,
    encodedPath,
    "",
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join("\n");

  const credentialScope = `${dateStamp}/${region}/${service}/aws4_request`;
  const stringToSign = [
    "AWS4-HMAC-SHA256",
    amzDate,
    credentialScope,
    await sha256Hex(canonicalRequest),
  ].join("\n");

  const signingKey = await getSigningKey(
    cfg.secretAccessKey,
    dateStamp,
    region,
    service
  );
  const signature = toHex(await hmacSha256(signingKey, stringToSign));

  const authorization =
    `AWS4-HMAC-SHA256 Credential=${cfg.accessKeyId}/${credentialScope}, ` +
    `SignedHeaders=${signedHeaders}, Signature=${signature}`;

  const headers: Record<string, string> = {
    "x-amz-content-sha256": payloadHash,
    "x-amz-date": amzDate,
    Authorization: authorization,
  };
  if (contentType) headers["Content-Type"] = contentType;
  if (options?.cacheControl) headers["Cache-Control"] = options.cacheControl;

  const res = await fetch(endpoint, {
    method,
    headers,
    body: options?.body ? new Uint8Array(options.body) : undefined,
    cache: "no-store",
  });

  return { res, cleanKey, publicUrl: `${cfg.publicUrl}/${cleanKey}` };
}

/**
 * Uploads raw bytes to Cloudflare R2 using AWS Signature Version 4.
 */
export async function uploadBufferToR2(
  bytes: Uint8Array,
  contentType: string,
  key: string,
  cacheControl = "public, max-age=31536000, immutable"
): Promise<{ url: string; key: string }> {
  const { res, cleanKey, publicUrl } = await signedR2Fetch("PUT", key, {
    body: bytes,
    contentType,
    cacheControl,
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`R2 upload failed (${res.status}): ${text.slice(0, 300)}`);
  }

  return { key: cleanKey, url: publicUrl };
}

export async function getTextFromR2(key: string): Promise<string | null> {
  const { res } = await signedR2Fetch("GET", key);
  if (res.status === 404) return null;
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`R2 get failed (${res.status}): ${text.slice(0, 300)}`);
  }
  return res.text();
}

export async function deleteObjectFromR2(key: string): Promise<void> {
  const { res } = await signedR2Fetch("DELETE", key);
  if (!res.ok && res.status !== 404) {
    const text = await res.text().catch(() => "");
    throw new Error(`R2 delete failed (${res.status}): ${text.slice(0, 300)}`);
  }
}

export function buildR2ObjectKey(
  folder: string,
  ownerId: string,
  contentType: string
): string {
  const safeFolder = sanitizeFolder(folder);
  const safeOwner = ownerId.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 32) || "user";
  const ext = extensionFromMime(contentType);
  const rand = Math.random().toString(36).slice(2, 10);
  return `${safeFolder}/${safeOwner}-${Date.now()}-${rand}.${ext}`;
}

export function parseBase64DataUrl(
  dataUrl: string
): { bytes: Uint8Array; contentType: string } | null {
  const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  if (!match) return null;
  const contentType = match[1].toLowerCase();
  const base64 = match[2];
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return { bytes, contentType };
}
