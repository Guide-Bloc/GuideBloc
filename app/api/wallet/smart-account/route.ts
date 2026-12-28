import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ethers } from "ethers";
import { SafeAccountV0_3_0 } from "abstractionkit";
import { getNetworkConfig } from "@/lib/crypto/networkConfig";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const user = await prisma.user.findUnique({
      where: { email: session.user.email.trim().toLowerCase() },
      select: {
        id: true,
        email: true,
        name: true,
        walletAddress: true,
        smartAccountAddress: true,
        passkeyCredentialId: true,
        passkeyPublicKeyX: true,
        passkeyPublicKeyY: true,
        recoveryGuardianAddress: true,
        recoveryEmail: true,
        isSmartAccountDeployed: true,
      },
    });

    if (!user) {
      return NextResponse.json({ message: "User not found" }, { status: 404 });
    }

    const hasPasskey = Boolean(
      user.passkeyCredentialId && user.passkeyPublicKeyX && user.passkeyPublicKeyY
    );

    // Do NOT auto-provision a temporary dummy address before Passkey activation.
    // The permanent Smart Account address is generated strictly from the user's WebAuthn Passkey
    // so users can never accidentally deposit funds to an unlinked/temporary address.
    return NextResponse.json(
      {
        smartAccountAddress: hasPasskey ? user.smartAccountAddress : null,
        walletAddress: hasPasskey ? user.walletAddress || user.smartAccountAddress : null,
        hasPasskey,
        isLegacyUnlinkedAddress: Boolean(!hasPasskey && user.smartAccountAddress),
        passkeyCredentialId: user.passkeyCredentialId,
        passkeyPublicKeyX: user.passkeyPublicKeyX,
        passkeyPublicKeyY: user.passkeyPublicKeyY,
        recoveryGuardianAddress: user.recoveryGuardianAddress,
        recoveryEmail: user.recoveryEmail,
        isSmartAccountDeployed: user.isSmartAccountDeployed,
      },
      {
        headers: {
          "Cache-Control": "no-store, no-cache, must-revalidate",
        },
      }
    );
  } catch (error: any) {
    console.error("Smart Account GET error:", error);
    return NextResponse.json(
      { message: error?.message || "Internal server error" },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const user = await prisma.user.findUnique({
      where: { email: session.user.email.trim().toLowerCase() },
    });

    if (!user) {
      return NextResponse.json({ message: "User not found" }, { status: 404 });
    }

    const body = await req.json();
    const action = body?.action;

    if (action === "register_passkey") {
      const { credentialId, publicKeyX, publicKeyY, smartAccountAddress } = body;
      if (!credentialId || !publicKeyX || !publicKeyY || !smartAccountAddress) {
        return NextResponse.json(
          { message: "Missing Passkey registration data." },
          { status: 400 }
        );
      }

      if (!ethers.isAddress(smartAccountAddress)) {
        return NextResponse.json({ message: "Invalid Smart Account address." }, { status: 400 });
      }

      const normalizedAddr = ethers.getAddress(smartAccountAddress);
      const alreadyHasPasskey = Boolean(
        user.passkeyCredentialId && user.passkeyPublicKeyX && user.passkeyPublicKeyY
      );

      // Protect against overwriting a deployed OR funded Passkey Smart Account (prevents orphaned funds on Mainnet)
      if (
        alreadyHasPasskey &&
        user.smartAccountAddress &&
        user.smartAccountAddress.toLowerCase() !== normalizedAddr.toLowerCase()
      ) {
        if (user.isSmartAccountDeployed) {
          return NextResponse.json(
            {
              message:
                "Cannot replace your existing Passkey Wallet because it is already deployed on-chain. Use Account Recovery to switch devices.",
            },
            { status: 409 }
          );
        }

        try {
          const cfg = getNetworkConfig();
          const provider = new ethers.JsonRpcProvider(cfg.rpcUrl);
          const erc20Abi = ["function balanceOf(address account) view returns (uint256)"];
          const usdcContract = new ethers.Contract(cfg.usdcTokenAddress, erc20Abi, provider);
          const usdtContract = new ethers.Contract(cfg.usdtTokenAddress, erc20Abi, provider);

          const [deployedCode, nativeBal, usdcBal, usdtBal] = await Promise.all([
            provider.getCode(user.smartAccountAddress),
            provider.getBalance(user.smartAccountAddress),
            usdcContract.balanceOf(user.smartAccountAddress) as Promise<bigint>,
            usdtContract.balanceOf(user.smartAccountAddress) as Promise<bigint>,
          ]);

          const isActuallyDeployed = deployedCode !== "0x" && deployedCode.length > 2;
          if (isActuallyDeployed) {
            await prisma.user.update({
              where: { id: user.id },
              data: { isSmartAccountDeployed: true },
            });
            return NextResponse.json(
              {
                message:
                  "Cannot replace your existing Passkey Wallet because it is already deployed on-chain. Use Account Recovery to switch devices.",
              },
              { status: 409 }
            );
          }

          if (nativeBal > BigInt(0) || usdcBal > BigInt(0) || usdtBal > BigInt(0)) {
            return NextResponse.json(
              {
                message:
                  "Cannot replace your existing Passkey Wallet because it currently holds funds on-chain. Please use your original device/browser or Account Recovery so your balance is never lost.",
              },
              { status: 409 }
            );
          }
        } catch (rpcErr) {
          console.error("On-chain balance guard failed:", rpcErr);
          return NextResponse.json(
            {
              message:
                "Unable to verify your existing Smart Account balance on-chain. Refusing to overwrite to protect your funds.",
            },
            { status: 503 }
          );
        }
      }

      const updated = await prisma.user.update({
        where: { id: user.id },
        data: {
          passkeyCredentialId: String(credentialId),
          passkeyPublicKeyX: String(publicKeyX),
          passkeyPublicKeyY: String(publicKeyY),
          smartAccountAddress: normalizedAddr,
          walletAddress: normalizedAddr,
        },
      });

      return NextResponse.json({
        success: true,
        smartAccountAddress: updated.smartAccountAddress,
        walletAddress: updated.walletAddress,
        hasPasskey: true,
      });
    }

    if (action === "mark_deployed") {
      await prisma.user.update({
        where: { id: user.id },
        data: { isSmartAccountDeployed: true },
      });
      return NextResponse.json({ success: true });
    }

    if (action === "set_recovery") {
      const { recoveryGuardianAddress, recoveryEmail } = body;

      if (recoveryGuardianAddress && !ethers.isAddress(recoveryGuardianAddress)) {
        return NextResponse.json(
          { message: "Invalid Guardian wallet address format (must be 0x...)." },
          { status: 400 }
        );
      }

      if (recoveryEmail && !String(recoveryEmail).includes("@")) {
        return NextResponse.json(
          { message: "Please provide a valid recovery email address." },
          { status: 400 }
        );
      }

      const updated = await prisma.user.update({
        where: { id: user.id },
        data: {
          recoveryGuardianAddress: recoveryGuardianAddress
            ? ethers.getAddress(recoveryGuardianAddress)
            : null,
          recoveryEmail: recoveryEmail ? String(recoveryEmail).trim().toLowerCase() : null,
        },
      });

      return NextResponse.json({
        success: true,
        recoveryGuardianAddress: updated.recoveryGuardianAddress,
        recoveryEmail: updated.recoveryEmail,
      });
    }

    if (action === "recover_account") {
      const {
        verificationValue,
        credentialId,
        publicKeyX,
        publicKeyY,
        smartAccountAddress,
      } = body;

      if (!verificationValue) {
        return NextResponse.json(
          { message: "Please enter your configured Recovery Email or Guardian Address." },
          { status: 400 }
        );
      }

      const cleanVerify = String(verificationValue).trim().toLowerCase();
      const matchesEmail =
        user.recoveryEmail && user.recoveryEmail.trim().toLowerCase() === cleanVerify;
      const matchesGuardian =
        user.recoveryGuardianAddress &&
        user.recoveryGuardianAddress.trim().toLowerCase() === cleanVerify;

      if (!matchesEmail && !matchesGuardian) {
        return NextResponse.json(
          { message: "Recovery verification failed. Email or Guardian address does not match." },
          { status: 403 }
        );
      }

      if (!credentialId || !publicKeyX || !publicKeyY || !smartAccountAddress) {
        return NextResponse.json(
          { message: "Missing new Passkey credentials for recovery." },
          { status: 400 }
        );
      }

      const updated = await prisma.user.update({
        where: { id: user.id },
        data: {
          passkeyCredentialId: String(credentialId),
          passkeyPublicKeyX: String(publicKeyX),
          passkeyPublicKeyY: String(publicKeyY),
          smartAccountAddress: ethers.getAddress(smartAccountAddress),
          walletAddress: ethers.getAddress(smartAccountAddress),
          isSmartAccountDeployed: false,
        },
      });

      return NextResponse.json({
        success: true,
        message: "Smart Account recovered with your new Passkey!",
        smartAccountAddress: updated.smartAccountAddress,
        walletAddress: updated.walletAddress,
      });
    }

    return NextResponse.json({ message: "Unsupported action." }, { status: 400 });
  } catch (error: any) {
    console.error("Smart Account POST error:", error);
    return NextResponse.json(
      { message: error?.message || "Internal server error" },
      { status: 500 }
    );
  }
}
