import {
  SafeAccountV0_3_0,
  CandidePaymaster,
  SocialRecoveryModuleV2,
  fromSafeWebauthn,
  webauthnSignatureFromAssertion,
  WebauthnDummySignerSignaturePair,
  type WebauthnPublicKey,
  type MetaTransaction,
} from "abstractionkit";
import { ethers } from "ethers";
import { getNetworkConfig } from "./networkConfig";

export interface PasskeyRegistrationResult {
  credentialId: string;
  publicKeyX: string;
  publicKeyY: string;
  smartAccountAddress: string;
}

export interface SmartAccountState {
  smartAccountAddress: string | null;
  walletAddress: string | null;
  hasPasskey: boolean;
  passkeyCredentialId: string | null;
  passkeyPublicKeyX: string | null;
  passkeyPublicKeyY: string | null;
  recoveryGuardianAddress: string | null;
  recoveryEmail: string | null;
  isSmartAccountDeployed: boolean;
}

function bufferToBase64Url(buffer: ArrayBuffer | Uint8Array): string {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  let binary = "";
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function base64UrlToUint8Array(base64url: string): Uint8Array {
  const base64 = base64url.replace(/-/g, "+").replace(/_/g, "/");
  const pad = base64.length % 4 === 0 ? "" : "=".repeat(4 - (base64.length % 4));
  const binary = atob(base64 + pad);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function hexToUint8Array(hex: string): Uint8Array {
  const clean = hex.startsWith("0x") ? hex.slice(2) : hex;
  const bytes = new Uint8Array(clean.length / 2);
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(clean.substr(i * 2, 2), 16);
  }
  return bytes;
}

/**
 * Extracts P-256 (x, y) public key coordinates from a WebAuthn SPKI public key.
 * Standard uncompressed EC P-256 SPKI ends with 0x04 || X(32 bytes) || Y(32 bytes).
 */
function extractP256Coordinates(spkiBuffer: ArrayBuffer): { x: string; y: string } {
  const bytes = new Uint8Array(spkiBuffer);
  if (bytes.length < 65) {
    throw new Error("Invalid WebAuthn public key length.");
  }
  const offset = bytes.length - 65;
  if (bytes[offset] !== 0x04) {
    throw new Error("Unsupported WebAuthn key format (expected uncompressed P-256).");
  }
  const xBytes = bytes.slice(offset + 1, offset + 33);
  const yBytes = bytes.slice(offset + 33, offset + 65);
  const xHex = "0x" + Array.from(xBytes).map((b) => b.toString(16).padStart(2, "0")).join("");
  const yHex = "0x" + Array.from(yBytes).map((b) => b.toString(16).padStart(2, "0")).join("");
  return {
    x: BigInt(xHex).toString(),
    y: BigInt(yHex).toString(),
  };
}

function getPasskeyRpId(): string {
  const host = window.location.hostname;
  if (host === "guidebloc.com" || host.endsWith(".guidebloc.com")) {
    return "guidebloc.com";
  }
  return host;
}

/**
 * Registers a hardware-backed WebAuthn Passkey (FaceID / Fingerprint / Windows Hello / PIN)
 * and computes the deterministic Safe Smart Account address via Candide AbstractionKit.
 */
export async function registerPasskeySmartAccount(
  userId: string,
  userEmail: string,
  userName: string
): Promise<PasskeyRegistrationResult> {
  if (typeof window === "undefined" || !window.PublicKeyCredential) {
    throw new Error("Passkeys (WebAuthn) are not supported on this browser or device.");
  }

  const challenge = new Uint8Array(32);
  window.crypto.getRandomValues(challenge);

  const credential = (await navigator.credentials.create({
    publicKey: {
      challenge,
      rp: {
        name: "GuideBloc.",
        id: getPasskeyRpId(),
      },
      user: {
        id: new TextEncoder().encode(userId),
        name: userEmail,
        displayName: userName || userEmail,
      },
      pubKeyCredParams: [{ alg: -7, type: "public-key" }], // ES256 (secp256r1)
      authenticatorSelection: {
        residentKey: "required",
        requireResidentKey: true,
        userVerification: "required",
      },
      timeout: 60000,
      attestation: "none",
    },
  })) as PublicKeyCredential | null;

  if (!credential) {
    throw new Error("Passkey registration was cancelled.");
  }

  const attestationResponse = credential.response as AuthenticatorAttestationResponse;
  const spki = attestationResponse.getPublicKey?.();
  if (!spki) {
    throw new Error("Browser did not return a Passkey public key. Please use a modern browser.");
  }

  const { x, y } = extractP256Coordinates(spki);
  const pubKey: WebauthnPublicKey = { x: BigInt(x), y: BigInt(y) };
  const smartAccountAddress = SafeAccountV0_3_0.createAccountAddress([pubKey]);

  return {
    credentialId: bufferToBase64Url(credential.rawId),
    publicKeyX: x,
    publicKeyY: y,
    smartAccountAddress,
  };
}

/**
 * Prompts the user's Passkey to sign a 32-byte challenge / EIP-712 hash.
 */
export async function signChallengeWithPasskey(
  credentialId: string,
  challengeInput: string | Uint8Array
): Promise<{
  authenticatorData: ArrayBuffer;
  clientDataJSON: ArrayBuffer;
  signature: ArrayBuffer;
}> {
  if (typeof window === "undefined" || !window.PublicKeyCredential) {
    throw new Error("Passkeys are not supported on this browser.");
  }

  const challengeBytes =
    typeof challengeInput === "string" ? hexToUint8Array(challengeInput) : challengeInput;
  const credBytes = base64UrlToUint8Array(credentialId);

  const assertion = (await navigator.credentials.get({
    publicKey: {
      challenge: challengeBytes as unknown as BufferSource,
      rpId: getPasskeyRpId(),
      allowCredentials: [
        {
          id: credBytes as unknown as BufferSource,
          type: "public-key",
        },
      ],
      userVerification: "required",
      timeout: 60000,
    },
  })) as PublicKeyCredential | null;

  if (!assertion) {
    throw new Error("Passkey signature was cancelled.");
  }

  const res = assertion.response as AuthenticatorAssertionResponse;
  return {
    authenticatorData: res.authenticatorData,
    clientDataJSON: res.clientDataJSON,
    signature: res.signature,
  };
}

export function getCandideConfig() {
  const cfg = getNetworkConfig();

  if (cfg.networkKey === "mainnet") {
    const bundlerUrl = process.env.NEXT_PUBLIC_CANDIDE_MAINNET_BUNDLER_URL || "";
    const paymasterUrl = process.env.NEXT_PUBLIC_CANDIDE_MAINNET_PAYMASTER_URL || bundlerUrl;
    const sponsorshipPolicyId =
      process.env.NEXT_PUBLIC_CANDIDE_MAINNET_SPONSORSHIP_POLICY_ID ||
      ("candideSponsorshipPolicyId" in cfg ? cfg.candideSponsorshipPolicyId : "") ||
      "9cbb9996239c6487";

    return {
      bundlerUrl,
      paymasterUrl,
      sponsorshipPolicyId,
      isConfigured: Boolean(bundlerUrl),
    };
  }

  // Testnet (Sepolia / Fuji)
  const bundlerUrl = process.env.NEXT_PUBLIC_CANDIDE_TESTNET_BUNDLER_URL || "";
  // Candide v3 Unified Endpoint supports both bundler and paymaster on the same URL
  const paymasterUrl = process.env.NEXT_PUBLIC_CANDIDE_TESTNET_PAYMASTER_URL || bundlerUrl;
  const sponsorshipPolicyId = process.env.NEXT_PUBLIC_CANDIDE_TESTNET_SPONSORSHIP_POLICY_ID || "";
  return {
    bundlerUrl,
    paymasterUrl,
    sponsorshipPolicyId,
    isConfigured: Boolean(bundlerUrl),
  };
}

/**
 * Shared helper: builds, gas-sponsors via Candide Paymaster, signs via WebAuthn Passkey,
 * and submits an ERC-4337 UserOperation for one or more MetaTransactions.
 */
async function executeSponsoredPasskeyTransactions(params: {
  transactions: MetaTransaction[];
  smartAccountAddress: string;
  passkeyCredentialId: string;
  passkeyPublicKeyX: string;
  passkeyPublicKeyY: string;
  isSmartAccountDeployed: boolean;
}): Promise<{ txHash: string; deployedNow: boolean }> {
  const cfg = getNetworkConfig();
  const { bundlerUrl, paymasterUrl, sponsorshipPolicyId } = getCandideConfig();

  const pubKey: WebauthnPublicKey = {
    x: BigInt(params.passkeyPublicKeyX),
    y: BigInt(params.passkeyPublicKeyY),
  };

  if (!bundlerUrl) {
    throw new Error(
      "Smart Account Bundler service is not configured yet. Please check your environment configuration."
    );
  }

  const provider = new ethers.JsonRpcProvider(cfg.rpcUrl);
  const deployedCode = await provider.getCode(params.smartAccountAddress).catch(() => "0x");
  const isActuallyDeployed = deployedCode !== "0x" && deployedCode.length > 2;
  const isInit = !isActuallyDeployed;

  const safeAccount = isInit
    ? SafeAccountV0_3_0.initializeNewAccount([pubKey])
    : new SafeAccountV0_3_0(params.smartAccountAddress);

  let userOperation;
  try {
    userOperation = await safeAccount.createUserOperation(
      params.transactions,
      cfg.rpcUrl,
      bundlerUrl,
      {
        dummySignerSignaturePairs: [WebauthnDummySignerSignaturePair],
      }
    );
  } catch (estErr: any) {
    const rawDetail =
      estErr?.cause?.cause?.message ||
      estErr?.cause?.message ||
      estErr?.aaCode ||
      estErr?.message ||
      "Gas estimation failed";
    throw new Error(`Smart Account simulation failed: ${rawDetail}`);
  }

  if (paymasterUrl) {
    try {
      const paymaster = new CandidePaymaster(paymasterUrl);
      const sponsoredResult = await paymaster.createSponsorPaymasterUserOperation(
        safeAccount,
        userOperation,
        bundlerUrl,
        sponsorshipPolicyId || undefined
      );
      userOperation = sponsoredResult.userOperation;
    } catch (pmErr: any) {
      const detail = pmErr?.cause?.message || pmErr?.message || "Paymaster sponsorship failed";
      throw new Error(`Paymaster error: ${detail}`);
    }
  }

  const webauthnSigner = fromSafeWebauthn({
    publicKey: pubKey,
    isInit,
    accountClass: SafeAccountV0_3_0,
    getAssertion: async (challenge: Uint8Array) => {
      const assertion = await signChallengeWithPasskey(params.passkeyCredentialId, challenge);
      return webauthnSignatureFromAssertion(assertion);
    },
  });

  userOperation.signature = await safeAccount.signUserOperationWithSigners(
    userOperation,
    [webauthnSigner],
    BigInt(cfg.chainIdDecimal)
  );

  const sendResponse = await safeAccount.sendUserOperation(userOperation, bundlerUrl);
  const inclusionResult = await sendResponse.included();

  if (!inclusionResult || !inclusionResult.receipt?.transactionHash) {
    throw new Error("Smart Account transaction was submitted but receipt hash was not returned.");
  }

  return {
    txHash: inclusionResult.receipt.transactionHash,
    deployedNow: isInit,
  };
}

/**
 * Verifies that the Smart Account has enough ERC-20 balance before running UserOp simulation,
 * preventing opaque bundler "no revert data" errors on empty accounts.
 */
async function ensureSufficientTokenBalance(
  smartAccountAddress: string,
  token: "USDC" | "USDT",
  tokenAddress: string,
  requiredUnits: bigint,
  requiredUSD: number
): Promise<void> {
  const cfg = getNetworkConfig();
  const provider = new ethers.JsonRpcProvider(cfg.rpcUrl);
  const tokenContract = new ethers.Contract(
    tokenAddress,
    ["function balanceOf(address account) view returns (uint256)"],
    provider
  );
  const balance: bigint = await tokenContract.balanceOf(smartAccountAddress);
  if (balance < requiredUnits) {
    const available = Number(ethers.formatUnits(balance, 6)).toFixed(2);
    throw new Error(
      `Insufficient ${token} balance in your Smart Account. Available: $${available} ${token}, Required: $${requiredUSD.toFixed(2)} ${token}. Please top up your Smart Account address first.`
    );
  }
}

/**
 * Executes a 1-click batched ERC-4337 UserOperation (ERC20 approve + Escrow deposit)
 * signed by the user's Passkey and sponsored by Candide Paymaster.
 */
export async function executePasskeyEscrowPayment(params: {
  bookingId: string;
  amountUSD: number;
  token: "USDC" | "USDT";
  guideAddress: string;
  smartAccountAddress: string;
  passkeyCredentialId: string;
  passkeyPublicKeyX: string;
  passkeyPublicKeyY: string;
  isSmartAccountDeployed: boolean;
}): Promise<{ txHash: string; deployedNow: boolean }> {
  const cfg = getNetworkConfig();

  const tokenAddress =
    params.token === "USDT" ? cfg.usdtTokenAddress : cfg.usdcTokenAddress;
  const escrowAddress = cfg.escrowContractAddress;
  const resolvedGuide =
    params.guideAddress && ethers.isAddress(params.guideAddress)
      ? ethers.getAddress(params.guideAddress)
      : cfg.treasuryAddress;

  if (resolvedGuide.toLowerCase() === params.smartAccountAddress.toLowerCase()) {
    throw new Error(
      "Cannot book & pay using the same Smart Account address as the Tour Guide payout wallet."
    );
  }

  const amountUnits = ethers.parseUnits(params.amountUSD.toFixed(6), 6);
  await ensureSufficientTokenBalance(
    params.smartAccountAddress,
    params.token,
    tokenAddress,
    amountUnits,
    params.amountUSD
  );
  const bookingIdBytes32 = ethers.encodeBytes32String(params.bookingId.slice(0, 31));

  const erc20Iface = new ethers.Interface([
    "function approve(address spender, uint256 amount) returns (bool)",
  ]);
  const escrowIface = new ethers.Interface([
    "function deposit(bytes32 bookingId, address guide, address token, uint256 amount)",
  ]);

  const txApprove: MetaTransaction = {
    to: tokenAddress,
    value: BigInt(0),
    data: erc20Iface.encodeFunctionData("approve", [escrowAddress, amountUnits]),
  };

  const txDeposit: MetaTransaction = {
    to: escrowAddress,
    value: BigInt(0),
    data: escrowIface.encodeFunctionData("deposit", [
      bookingIdBytes32,
      resolvedGuide,
      tokenAddress,
      amountUnits,
    ]),
  };

  return executeSponsoredPasskeyTransactions({
    transactions: [txApprove, txDeposit],
    smartAccountAddress: params.smartAccountAddress,
    passkeyCredentialId: params.passkeyCredentialId,
    passkeyPublicKeyX: params.passkeyPublicKeyX,
    passkeyPublicKeyY: params.passkeyPublicKeyY,
    isSmartAccountDeployed: params.isSmartAccountDeployed,
  });
}

/**
 * Sends USDC or USDT from the user's Safe Smart Account to any EVM address
 * (personal wallet or Exchange deposit address) via gas-sponsored UserOperation.
 */
export async function sendTokenWithSmartAccount(params: {
  toAddress: string;
  token: "USDC" | "USDT";
  amountUSD: number;
  smartAccountAddress: string;
  passkeyCredentialId: string;
  passkeyPublicKeyX: string;
  passkeyPublicKeyY: string;
  isSmartAccountDeployed: boolean;
}): Promise<{ txHash: string; deployedNow: boolean }> {
  if (!ethers.isAddress(params.toAddress)) {
    throw new Error("Invalid destination EVM address.");
  }
  if (!Number.isFinite(params.amountUSD) || params.amountUSD <= 0) {
    throw new Error("Amount must be greater than 0.");
  }

  const cfg = getNetworkConfig();
  const tokenAddress =
    params.token === "USDT" ? cfg.usdtTokenAddress : cfg.usdcTokenAddress;
  const recipient = ethers.getAddress(params.toAddress);
  const amountUnits = ethers.parseUnits(params.amountUSD.toFixed(6), 6);
  await ensureSufficientTokenBalance(
    params.smartAccountAddress,
    params.token,
    tokenAddress,
    amountUnits,
    params.amountUSD
  );

  const erc20Iface = new ethers.Interface([
    "function transfer(address to, uint256 amount) returns (bool)",
  ]);

  const txTransfer: MetaTransaction = {
    to: tokenAddress,
    value: BigInt(0),
    data: erc20Iface.encodeFunctionData("transfer", [recipient, amountUnits]),
  };

  return executeSponsoredPasskeyTransactions({
    transactions: [txTransfer],
    smartAccountAddress: params.smartAccountAddress,
    passkeyCredentialId: params.passkeyCredentialId,
    passkeyPublicKeyX: params.passkeyPublicKeyX,
    passkeyPublicKeyY: params.passkeyPublicKeyY,
    isSmartAccountDeployed: params.isSmartAccountDeployed,
  });
}

/**
 * Fetches live USDC, USDT, and AVAX balances for a Smart Account address.
 */
export async function fetchSmartAccountBalances(address: string): Promise<{
  avax: string;
  usdc: string;
  usdt: string;
}> {
  const cfg = getNetworkConfig();
  const provider = new ethers.JsonRpcProvider(cfg.rpcUrl);
  const erc20Abi = ["function balanceOf(address account) view returns (uint256)"];
  const usdcContract = new ethers.Contract(cfg.usdcTokenAddress, erc20Abi, provider);
  const usdtContract = new ethers.Contract(cfg.usdtTokenAddress, erc20Abi, provider);

  const [avaxBal, usdcBal, usdtBal] = await Promise.all([
    provider.getBalance(address).catch(() => BigInt(0)),
    usdcContract.balanceOf(address).catch(() => BigInt(0)),
    usdtContract.balanceOf(address).catch(() => BigInt(0)),
  ]);

  return {
    avax: Number(ethers.formatEther(avaxBal)).toFixed(4),
    usdc: Number(ethers.formatUnits(usdcBal, 6)).toFixed(2),
    usdt: Number(ethers.formatUnits(usdtBal, 6)).toFixed(2),
  };
}

/**
 * Helper returning SocialRecoveryModuleV2 metadata for guardian configuration.
 */
export function getRecoveryModuleInfo() {
  return {
    moduleAddress: SocialRecoveryModuleV2.DEFAULT_SOCIAL_RECOVERY_ADDRESS,
    gracePeriodLabel: "3 Days Grace Period (Safe Social Recovery V2)",
  };
}
