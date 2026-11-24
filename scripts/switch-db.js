/**
 * GuideBloc Database Switcher Utility
 * Usage:
 *   node scripts/switch-db.js [mainnet | testnet]
 */
const fs = require("fs");
const path = require("path");

const target = (process.argv[2] || "").toLowerCase().trim();

if (!["mainnet", "testnet", "fuji"].includes(target)) {
  console.log(`
Usage:
  node scripts/switch-db.js <mainnet | testnet>

Examples:
  node scripts/switch-db.js mainnet   # Switch active DATABASE_URL to Aiven Mainnet
  node scripts/switch-db.js testnet   # Switch active DATABASE_URL to Neon Testnet
`);
  process.exit(1);
}

const isMainnet = target === "mainnet";
const envPath = path.resolve(__dirname, "../.env");

if (!fs.existsSync(envPath)) {
  console.error("Error: .env file not found at", envPath);
  process.exit(1);
}

let envContent = fs.readFileSync(envPath, "utf-8");

// Mainnet & Testnet URLs
const MAINNET_URL = process.env.DATABASE_URL_MAINNET || "";
const TESTNET_URL = process.env.DATABASE_URL_TESTNET || "";

// Extract URLs from .env if present
const mainnetMatch = envContent.match(/^DATABASE_URL_MAINNET=["']?([^"'\r\n]+)["']?/m);
const testnetMatch = envContent.match(/^DATABASE_URL_TESTNET=["']?([^"'\r\n]+)["']?/m);

const selectedUrl = isMainnet
  ? (mainnetMatch ? mainnetMatch[1] : MAINNET_URL)
  : (testnetMatch ? testnetMatch[1] : TESTNET_URL);

// Update DATABASE_URL and DIRECT_URL
if (/^DATABASE_URL=.*$/m.test(envContent)) {
  envContent = envContent.replace(/^DATABASE_URL=.*$/m, `DATABASE_URL="${selectedUrl}"`);
} else {
  envContent += `\nDATABASE_URL="${selectedUrl}"\n`;
}

if (/^DIRECT_URL=.*$/m.test(envContent)) {
  envContent = envContent.replace(/^DIRECT_URL=.*$/m, `DIRECT_URL="${selectedUrl}"`);
} else {
  envContent += `\nDIRECT_URL="${selectedUrl}"\n`;
}

// Update NEXT_PUBLIC_AVALANCHE_NETWORK / NEXT_PUBLIC_AVAX_NETWORK if present
const networkName = isMainnet ? "mainnet" : "fuji";
if (/^NEXT_PUBLIC_AVALANCHE_NETWORK=.*$/m.test(envContent)) {
  envContent = envContent.replace(/^NEXT_PUBLIC_AVALANCHE_NETWORK=.*$/m, `NEXT_PUBLIC_AVALANCHE_NETWORK="${networkName}"`);
}
if (/^NEXT_PUBLIC_AVAX_NETWORK=.*$/m.test(envContent)) {
  envContent = envContent.replace(/^NEXT_PUBLIC_AVAX_NETWORK=.*$/m, `NEXT_PUBLIC_AVAX_NETWORK="${networkName}"`);
}

fs.writeFileSync(envPath, envContent, "utf-8");

console.log(`\x1b[32m✔ Successfully switched active database to: ${isMainnet ? "MAINNET (Aiven PostgreSQL)" : "TESTNET (Neon PostgreSQL)"}\x1b[0m`);
console.log(`  Active URL: ${selectedUrl}`);
console.log(`  Target Network: ${networkName}`);
