"use client";

import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import { FileText } from "lucide-react";

export default function TermsOfServicePage() {
  return (
    <div className="min-h-screen bg-dark-50 flex flex-col justify-between">
      <div>
        <Navbar />

        <section className="bg-gradient-to-br from-dark-900 via-dark-800 to-primary/20 pt-28 pb-16 text-center relative">
          <div className="absolute inset-0 bg-[url('https://images.unsplash.com/photo-1450133064473-71024230f91b?w=1200')] bg-cover bg-center opacity-5" />
          <div className="relative max-w-4xl mx-auto px-4 z-10 space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-primary/20 text-primary flex items-center justify-center mx-auto mb-2 border border-primary-500/20">
              <FileText className="w-6 h-6" />
            </div>
            <h1 className="font-display text-4xl md:text-5xl font-black text-white">
              Terms of Service
            </h1>
            <p className="text-dark-300 text-sm max-w-xl mx-auto leading-relaxed">
              Last updated: December 2, 2026. Please read our service agreement terms carefully.
            </p>
          </div>
        </section>

        <section className="max-w-4xl mx-auto px-4 py-16">
          <div className="card p-8 md:p-12 space-y-6 text-sm text-dark-700 leading-relaxed">
            <h2 className="text-lg font-bold text-dark-900 font-display border-b border-dark-100 pb-2">
              1. Acceptance of Terms
            </h2>
            <p>
              By accessing and using GuideBloc. (the &quot;Platform&quot;), you agree to comply with and be bound by these Terms of Service. If you do not agree to these terms, please do not use the Platform.
            </p>

            <h2 className="text-lg font-bold text-dark-900 font-display border-b border-dark-100 pb-2 pt-4">
              2. User Accounts, Passkey Smart Accounts &amp; Recovery
            </h2>
            <p>
              Users register as either Tourists or Tour Guides. Tour Guides are subject to identity verification checks, though GuideBloc. does not guarantee the conduct or safety of any user. Each account is provisioned with a non-custodial <strong>Safe Smart Account (ERC-4337)</strong> controlled via your <strong>WebAuthn Passkey</strong>—no external browser wallet extension is required.
            </p>
            <p>
              You are solely responsible for safeguarding your Passkey device and configuring a <strong>Recovery Email</strong> or <strong>Guardian Wallet Address</strong>. Because your Smart Account is non-custodial, GuideBloc. cannot unilaterally access, freeze, or recover lost funds without your authorized signer or configured recovery guardian.
            </p>

            <h2 className="text-lg font-bold text-dark-900 font-display border-b border-dark-100 pb-2 pt-4">
              3. Escrow Payments, Gas Sponsorship &amp; Testnet Notice
            </h2>
            <p>
              GuideBloc. uses audited Web3 smart contracts to hold booking payments (USDC/USDT) in escrow until tour completion. A 10% platform commission is routed to the protocol treasury upon completion, while 90% is settled atomically to the Tour Guide. Refund terms are detailed in our Cancellation Policy.
            </p>
            <p>
              Eligible Smart Account transactions may be gas-sponsored via ERC-4337 Paymaster infrastructure. During active testnet phases (such as <strong>Ethereum Sepolia Testnet</strong>), faucet tokens (MockUSDC/MockUSDT) and testnet ETH have <strong>no real-world monetary value</strong> and are provided strictly for testing.
            </p>

            <h2 className="text-lg font-bold text-dark-900 font-display border-b border-dark-100 pb-2 pt-4">
              4. Prohibited Actions
            </h2>
            <p>
              Users may not request offline cash/crypto transactions to bypass platform fees, submit fraudulent identity verification documents, abuse testnet faucets or sponsored gas paymasters, or post abusive, misleading, or unsafe content on listings.
            </p>

            <h2 className="text-lg font-bold text-dark-900 font-display border-b border-dark-100 pb-2 pt-4">
              5. Dispute Resolution
            </h2>
            <p>
              Disputed escrow releases are arbitrated by GuideBloc.&apos;s administration and arbitration panel, whose decision is final and binding on both guides and tourists.
            </p>

            <h2 className="text-lg font-bold text-amber-600 dark:text-amber-400 font-display border-b border-dark-100 pb-2 pt-4 flex items-center gap-2">
              6. Marketplace Platform Role & Trip Liability Disclaimer
            </h2>
            <div className="p-4 bg-amber-500/10 border border-amber-500/20 rounded-xl space-y-3 text-dark-800 dark:text-dark-200">
              <p className="font-semibold text-amber-700 dark:text-amber-300">
                Important Notice:
              </p>
              <p>
                <strong>GuideBloc. operates solely as a marketplace platform provider</strong> connecting Tourists with independent Tour Guides. GuideBloc. does not own, manage, or operate physical tour services directly.
              </p>
              <p>
                All travel risks, incidents, physical accidents, injuries, property damage, or losses occurring during any tour are <strong>solely and fully the personal responsibility of the Tour Guide and Tourist (Tour Guide & Traveler Responsibility)</strong>. GuideBloc., as a marketplace platform facilitator, is exempt and released from any legal claims, lawsuits, damages, or liabilities arising from accidents or unforeseen events during the execution of any tour.
              </p>
            </div>
          </div>
        </section>
      </div>

      <Footer />
    </div>
  );
}
