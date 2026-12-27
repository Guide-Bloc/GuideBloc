const ALLOWED_HOSTS = new Set([
  "guidebloc.com",
  "www.guidebloc.com",
  "tourist.guidebloc.com",
  "guide.guidebloc.com",
  "adm.guidebloc.com",
  "media.guidebloc.com",
  "maps.google.com",
  "maps.app.goo.gl",
  "waze.com",
  "www.waze.com",
]);

const SHORTENER_HOSTS = new Set([
  "bit.ly",
  "tinyurl.com",
  "t.co",
  "cutt.ly",
  "rb.gy",
  "is.gd",
  "shorturl.at",
  "rebrand.ly",
  "s.id",
  "linktr.ee",
  "ow.ly",
  "tiny.cc",
  "goo.gl",
]);

const PHISHING_KEYWORDS = [
  "walletconnect",
  "metamask",
  "claim-usdc",
  "claim-usdt",
  "airdrop",
  "seedphrase",
  "seed-phrase",
  "recovery-phrase",
  "verify-wallet",
  "sync-wallet",
  "drainer",
  "gu1debloc",
  "guidebl0c",
  "guidebloc-verify",
  "guidebloc-claim",
];

function isAllowedGoogleMapsUrl(parsed: URL): boolean {
  const host = parsed.hostname.toLowerCase();
  if (host === "maps.google.com" || host === "maps.app.goo.gl") return true;
  if (
    (host === "www.google.com" || host === "google.com") &&
    parsed.pathname.startsWith("/maps")
  ) {
    return true;
  }
  if (host === "goo.gl" && parsed.pathname.startsWith("/maps")) {
    return true;
  }
  return false;
}

export interface PhishingCheckResult {
  safe: boolean;
  reason?: string;
  matched?: string;
}

/**
 * Multi-layer anti-phishing & off-platform link detector for GuideBloc chat.
 * Normalizes obfuscated domains (`[.]`, `(dot)`, `hxxp://`) and enforces
 * a strict allowlist (GuideBloc & Google/Waze Maps only).
 */
export function checkMessageForPhishing(rawContent: string): PhishingCheckResult {
  if (!rawContent || !rawContent.trim()) {
    return { safe: true };
  }

  // Normalize common obfuscation tricks
  const normalized = rawContent
    .replace(/hxxps?:\/\//gi, "https://")
    .replace(/\[\.\]/g, ".")
    .replace(/\(\s*dot\s*\)/gi, ".")
    .replace(/\[\s*dot\s*\]/gi, ".");

  const lower = normalized.toLowerCase();

  // 1. Block dangerous schemes immediately
  if (/(?:javascript|data|vbscript):/i.test(lower)) {
    return {
      safe: false,
      reason: "Blocked: Unsafe script/data link detected.",
      matched: "unsafe-scheme",
    };
  }

  // 2. Block explicit crypto/wallet phishing keywords paired with any link-like pattern
  for (const kw of PHISHING_KEYWORDS) {
    if (lower.includes(kw)) {
      return {
        safe: false,
        reason: `Blocked: Suspected phishing pattern ("${kw}") detected. Never share wallet links or seed phrases in chat.`,
        matched: kw,
      };
    }
  }

  // 3. Extract URLs (with protocol or bare domain.tld)
  const urlRegex =
    /(?:https?:\/\/[^\s<>()]+|(?:www\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)+(?:\/[^\s<>()]*)?)/gi;
  const matches = normalized.match(urlRegex) || [];

  for (const token of matches) {
    // Ignore decimal numbers like 10.50 or 5.0
    if (/^\d+(?:\.\d+)+$/.test(token)) continue;
    // Ignore common file/abbrev false positives without TLD letters
    const withProto = /^https?:\/\//i.test(token) ? token : `https://${token}`;

    let parsed: URL;
    try {
      parsed = new URL(withProto);
    } catch {
      continue;
    }

    const host = parsed.hostname.toLowerCase();
    // Must contain at least one letter in TLD to avoid matching numbers
    const tld = host.split(".").pop() || "";
    if (!/^[a-z]{2,}$/.test(tld)) continue;

    // Block Punycode homograph attacks (xn--)
    if (host.includes("xn--")) {
      return {
        safe: false,
        reason: "Blocked: Suspected lookalike (Punycode) phishing domain detected.",
        matched: token,
      };
    }

    // Block credential-masking URLs like https://guidebloc.com@evil.com
    if (parsed.username || parsed.password || token.includes("@")) {
      return {
        safe: false,
        reason: "Blocked: Suspected masked phishing URL detected.",
        matched: token,
      };
    }

    // Block raw IP addresses
    if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(host)) {
      return {
        safe: false,
        reason: "Blocked: Direct IP address links are not allowed in chat.",
        matched: token,
      };
    }

    // Block URL shorteners
    if (SHORTENER_HOSTS.has(host) && !isAllowedGoogleMapsUrl(parsed)) {
      return {
        safe: false,
        reason: "Blocked: Shortened URLs are not allowed for anti-phishing protection.",
        matched: token,
      };
    }

    // Enforce strict domain allowlist (GuideBloc & Maps only)
    const isAllowed =
      ALLOWED_HOSTS.has(host) ||
      host.endsWith(".guidebloc.com") ||
      isAllowedGoogleMapsUrl(parsed);

    if (!isAllowed) {
      return {
        safe: false,
        reason:
          "Blocked: External links are disabled to protect you from phishing. Only GuideBloc and Google Maps links are permitted.",
        matched: token,
      };
    }
  }

  return { safe: true };
}
