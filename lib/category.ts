export const PRESET_CATEGORIES = [
  "Adventure",
  "Cultural",
  "Food",
  "Nature",
  "City",
  "Water",
  "Historical",
  "Nightlife",
  "Photography",
  "Wellness",
];

export const MAX_CATEGORY_LENGTH = 28;

/**
 * Formats a raw category string into clean Title Case with collapsed spaces.
 */
export function normalizeCategoryFormat(raw: string): string {
  const cleaned = raw
    .trim()
    .replace(/[^\p{L}\p{N}\s&-]/gu, "")
    .replace(/\s+/g, " ")
    .slice(0, MAX_CATEGORY_LENGTH)
    .trim();

  if (!cleaned) return "";

  return cleaned
    .split(" ")
    .map((word) =>
      word
        .split("-")
        .map((part) => (part ? part.charAt(0).toUpperCase() + part.slice(1).toLowerCase() : ""))
        .join("-")
    )
    .join(" ");
}

/**
 * Normalizes to a comparison key (lowercase, no punctuation/spaces, basic singularization)
 * so "jungle", "Jungle", "jungles", "Jungle " all map to the same canonical key.
 */
function toCanonicalKey(value: string): string {
  let key = value
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, "");

  if (key.length > 4 && key.endsWith("ies")) {
    key = key.slice(0, -3) + "y";
  } else if (key.length > 4 && key.endsWith("es") && !key.endsWith("ses")) {
    key = key.slice(0, -2);
  } else if (key.length > 3 && key.endsWith("s") && !key.endsWith("ss")) {
    key = key.slice(0, -1);
  }

  return key;
}

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (Math.abs(m - n) > 2) return 99;
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[m][n];
}

/**
 * Resolves a user-entered category against existing categories so duplicates
 * (case differences, extra spaces, plural/singular, or 1-char typos) merge cleanly.
 */
export function resolveCanonicalCategory(
  rawInput: string,
  existingCategories: string[] = PRESET_CATEGORIES
): { category: string; matchedExisting: boolean; wasMerged: boolean } {
  const formatted = normalizeCategoryFormat(rawInput);
  if (!formatted) {
    return { category: "", matchedExisting: false, wasMerged: false };
  }

  const inputLower = formatted.toLowerCase();
  const inputKey = toCanonicalKey(formatted);

  // 1. Exact case-insensitive match
  for (const existing of existingCategories) {
    if (existing.trim().toLowerCase() === inputLower) {
      return {
        category: existing.trim(),
        matchedExisting: true,
        wasMerged: existing.trim() !== rawInput.trim(),
      };
    }
  }

  // 2. Canonical key match (handles spacing, hyphens, plural/singular)
  for (const existing of existingCategories) {
    if (toCanonicalKey(existing) === inputKey) {
      return { category: existing.trim(), matchedExisting: true, wasMerged: true };
    }
  }

  // 3. Near-duplicate typo match (Levenshtein <= 1 for words >= 5 chars)
  if (inputKey.length >= 5) {
    for (const existing of existingCategories) {
      const existingKey = toCanonicalKey(existing);
      if (existingKey.length >= 5 && levenshtein(inputKey, existingKey) <= 1) {
        return { category: existing.trim(), matchedExisting: true, wasMerged: true };
      }
    }
  }

  return { category: formatted, matchedExisting: false, wasMerged: false };
}

/**
 * Deduplicates a list of categories while preserving canonical casing.
 */
export function dedupeCategories(list: string[]): string[] {
  const result: string[] = [];
  for (const item of list) {
    if (!item || !item.trim()) continue;
    const { category, matchedExisting } = resolveCanonicalCategory(item, result);
    if (category && !matchedExisting) {
      result.push(category);
    }
  }
  return result;
}
