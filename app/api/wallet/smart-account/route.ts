import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ethers } from "ethers";
import { SafeAccountV0_3_0 } from "abstractionkit";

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

    // Auto-provision deterministic Smart Account address if missing
    if (!user.smartAccountAddress) {
      const seed = ethers.keccak256(ethers.toUtf8Bytes("guidebloc-sa-owner:" + user.id));
      const owner = new ethers.Wallet(seed).address;
      const saAddr = SafeAccountV0_3_0.createAccountAddress([owner]);

      await prisma.user.update({
        where: { id: user.id },
        data: {
          smartAccountAddress: saAddr,
          walletAddress: user.walletAddress || saAddr,
        },
      });
      user.smartAccountAddress = saAddr;
      user.walletAddress = user.walletAddress || saAddr;
    }

    return NextResponse.json({
      smartAccountAddress: user.smartAccountAddress,
      walletAddress: user.walletAddress || user.smartAccountAddress,
      hasPasskey: Boolean(
        user.passkeyCredentialId && user.passkeyPublicKeyX && user.passkeyPublicKeyY
      ),
      passkeyCredentialId: user.passkeyCredentialId,
      passkeyPublicKeyX: user.passkeyPublicKeyX,
      passkeyPublicKeyY: user.passkeyPublicKeyY,
      recoveryGuardianAddress: user.recoveryGuardianAddress,
      recoveryEmail: user.recoveryEmail,
      isSmartAccountDeployed: user.isSmartAccountDeployed,
    });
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

      const updated = await prisma.user.update({
        where: { id: user.id },
        data: {
          passkeyCredentialId: String(credentialId),
          passkeyPublicKeyX: String(publicKeyX),
          passkeyPublicKeyY: String(publicKeyY),
          smartAccountAddress: ethers.getAddress(smartAccountAddress),
          walletAddress: ethers.getAddress(smartAccountAddress),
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
