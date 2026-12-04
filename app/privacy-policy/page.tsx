"use client";

import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import { FileText } from "lucide-react";

export default function PrivacyPolicyPage() {
  return (
    <div className="min-h-screen bg-dark-50 flex flex-col justify-between">
      <div>
        <Navbar />

        <section className="bg-gradient-to-br from-dark-900 via-dark-800 to-primary/20 pt-28 pb-16 text-center relative">
          <div className="absolute inset-0 bg-[url('https://images.unsplash.com/photo-1557200134-90327ee9fafa?w=1200')] bg-cover bg-center opacity-5" />
          <div className="relative max-w-4xl mx-auto px-4 z-10 space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-primary/20 text-primary flex items-center justify-center mx-auto mb-2 border border-primary-500/20">
              <FileText className="w-6 h-6" />
            </div>
            <h1 className="font-display text-4xl md:text-5xl font-black text-white">
              Privacy Policy
            </h1>
            <p className="text-dark-300 text-sm max-w-xl mx-auto leading-relaxed">
              Last updated: December 2, 2026. How we collect, secure, and handle your personal details and Passkey Smart Account data.
            </p>
          </div>
        </section>

        <section className="max-w-4xl mx-auto px-4 py-16">
          <div className="card p-8 md:p-12 space-y-6 text-sm text-dark-700 leading-relaxed">
            <h2 className="text-lg font-bold text-dark-900 font-display border-b border-dark-100 pb-2">
              1. Information We Collect
            </h2>
            <p>
              We collect personal data you provide directly, including your name, username, email address, BCrypt-hashed password, OAuth profile information, country, bio, and identity verification documents (passport/ID numbers and scans for Tour Guide vetting). We also store your non-custodial <strong>Safe Smart Account</strong> public address, <strong>WebAuthn Passkey</strong> public key metadata (credential ID and public key), and optional <strong>Recovery Email</strong> or <strong>Guardian Wallet Address</strong>.
            </p>

            <h2 className="text-lg font-bold text-dark-900 font-display border-b border-dark-100 pb-2 pt-4">
              2. How We Use Information
            </h2>
            <p>
              Your data is used to provision and manage your Safe Smart Account, process Web3 escrow bookings, verify Tour Guide identities, enable Passkey and Guardian account recovery, facilitate in-app messaging and GPS meetup verification, send automated transaction receipts via email, and maintain platform leaderboards.
            </p>

            <h2 className="text-lg font-bold text-dark-900 font-display border-b border-dark-100 pb-2 pt-4">
              3. Passkeys, Biometrics &amp; Data Security
            </h2>
            <p>
              All passwords are cryptographically hashed using BCrypt, and KYC verification records are stored with restricted access. <strong>Your biometric data (Fingerprint, FaceID, Windows Hello, or device PIN) never leaves your device.</strong> WebAuthn Passkey private keys remain exclusively inside your device&apos;s secure hardware enclave; GuideBloc only stores the public key needed to verify your Smart Account signatures.
            </p>

            <h2 className="text-lg font-bold text-dark-900 font-display border-b border-dark-100 pb-2 pt-4">
              4. On-Chain Public Transparency
            </h2>
            <p>
              Blockchain networks are public ledgers. Your Smart Account address, ERC-4337 <code>UserOperation</code> hashes, escrow deposit/release events, and token balances on supported networks (such as Ethereum Sepolia Testnet and Avalanche) are publicly visible and immutable once confirmed on-chain.
            </p>

            <h2 className="text-lg font-bold text-dark-900 font-display border-b border-dark-100 pb-2 pt-4">
              5. Cookies, Security &amp; Third-Party Infrastructure
            </h2>
            <p>
              We use functional session cookies (via NextAuth) to keep you authenticated, Cloudflare Turnstile to protect registration and login from automated abuse, Cloudinary for media storage, and ERC-4337 Account Abstraction Bundler/Paymaster infrastructure to relay gasless Smart Account transactions. Detailed cookie usage is explained in our Cookie Policy.
            </p>

            <h2 className="text-lg font-bold text-dark-900 font-display border-b border-dark-100 pb-2 pt-4">
              6. Your Rights &amp; Contact
            </h2>
            <p>
              You may update your profile, Passkey signers, and recovery settings at any time from your dashboard, or request account data assistance by contacting{" "}
              <a href="mailto:admin@guidebloc.com" className="text-primary font-semibold hover:underline">
                admin@guidebloc.com
              </a>
              . Note that confirmed on-chain blockchain transactions cannot be erased or modified.
            </p>
          </div>
        </section>
      </div>

      <Footer />
    </div>
  );
}
