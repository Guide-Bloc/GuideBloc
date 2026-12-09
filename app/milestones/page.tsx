"use client";

import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import Link from "next/link";
import { HeroReveal, ScrollReveal } from "@/components/ui/ScrollReveal";
import {
  Flag,
  CheckCircle2,
  Sparkles,
  Rocket,
  CreditCard,
  Globe,
  ShieldCheck,
  Fingerprint,
  Compass,
  ArrowRight,
} from "lucide-react";

interface MilestoneItem {
  phase: string;
  timeframe: string;
  title: string;
  status: "completed" | "active" | "upcoming";
  statusLabel: string;
  icon: React.ComponentType<{ className?: string }>;
  summary: string;
  highlights: string[];
}

const MILESTONES: MilestoneItem[] = [
  {
    phase: "Phase 1",
    timeframe: "Foundation",
    title: "Core Marketplace & Pure Web3 Escrow V2",
    status: "completed",
    statusLabel: "Completed",
    icon: ShieldCheck,
    summary:
      "Built the decentralized P2P travel marketplace connecting global Tourists with verified local Tour Guides using non-custodial smart contract escrow.",
    highlights: [
      "Zero-trust USDC & USDT escrow locking with atomic 90% Guide / 10% Treasury settlement.",
      "Fractional micro-pricing starting from $0.01 and dynamic tour availability calendars.",
      "Automated booking receipts, in-app chat, and dispute arbitration.",
    ],
  },
  {
    phase: "Phase 2",
    timeframe: "Trust & Gamification",
    title: "Proof-of-Tour Verification, GPS Radar & XP Engine",
    status: "completed",
    statusLabel: "Completed",
    icon: Compass,
    summary:
      "Introduced real-world meetup verification and gamified discovery to protect both travelers and local guides on the ground.",
    highlights: [
      "Dual Proof-of-Tour photo verification required before escrow release.",
      "Real-time GPS Meetup Radar (Haversine 50m proximity) & single-use QR arrival check-in.",
      "Dynamic XP & Leveling system, global Leaderboard, and AI Executive insights.",
    ],
  },
  {
    phase: "Phase 3",
    timeframe: "Early December 2026",
    title: "Passkey Smart Account (ERC-4337) & Ethereum Sepolia",
    status: "completed",
    statusLabel: "Completed",
    icon: Fingerprint,
    summary:
      "Eliminated browser wallet friction by replacing MetaMask with Passkey Safe Smart Accounts controlled via device biometrics and gasless UserOperations.",
    highlights: [
      "1-click gasless escrow payments signed with Fingerprint, FaceID, Windows Hello, or device PIN.",
      "Auto-provisioned Safe Smart Accounts with Backup Recovery Email & Guardian Wallet support.",
      "Deployed GuideBloc V3 Escrow, MockUSDC & MockUSDT on Ethereum Sepolia (Chain 11155111) with live Testnet Faucet.",
    ],
  },
  {
    phase: "Phase 4",
    timeframe: "December 2026",
    title: "Avalanche C-Chain Mainnet Deployment",
    status: "active",
    statusLabel: "Live on Avalanche",
    icon: Rocket,
    summary:
      "Deployed production Mainnet infrastructure on Avalanche C-Chain (Chain ID 43114) with real stablecoin settlement, ERC-4337 gas sponsorship, and isolated Mainnet/Testnet switching.",
    highlights: [
      "Deployed GuideBloc Escrow on Avalanche C-Chain Mainnet (Chain 43114) supporting native Circle USDC & Tether USDT.",
      "Configured Avalanche C-Chain ERC-4337 Paymaster gas sponsorship policy and live Testnet ↔ Mainnet switcher.",
      "Isolated Mainnet & Testnet databases with tiered on-chain refund rules and public SnowTrace proof verification (/verify).",
    ],
  },
  {
    phase: "Phase 5",
    timeframe: "Post-Mainnet",
    title: "Fiat On-Ramp Integration",
    status: "upcoming",
    statusLabel: "Upcoming",
    icon: CreditCard,
    summary:
      "Bridging everyday travelers to Web3 by letting tourists fund their Smart Account directly with fiat payment methods.",
    highlights: [
      "Seamless card, bank transfer, and local payment On-Ramp directly into Safe Smart Accounts.",
      "Zero crypto-exchange friction for first-time travelers booking local experiences.",
      "Automated stablecoin conversion into booking-ready USDC/USDT balances.",
    ],
  },
  {
    phase: "Phase 6",
    timeframe: "Global Expansion",
    title: "Go Public & Global Rollout",
    status: "upcoming",
    statusLabel: "Upcoming",
    icon: Globe,
    summary:
      "Opening GuideBloc. to travelers and local insiders worldwide as a fully public, borderless travel gig economy.",
    highlights: [
      "Full public launch across premier international travel hubs and local communities.",
      "Expanded AI Travel Concierge matching and multi-language guide discovery.",
      "Open creator & local guide onboarding with instant borderless payouts.",
    ],
  },
];

export default function MilestonesPage() {
  return (
    <div className="min-h-screen bg-dark-50 flex flex-col justify-between">
      <div>
        <Navbar />

        {/* Hero matching /explore */}
        <section className="relative bg-dark-950 overflow-hidden pt-36 pb-28 text-center">
          <div className="absolute inset-0 bg-[url('https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?w=1200')] bg-cover bg-center opacity-20" />
          <div className="absolute inset-0 bg-gradient-to-t from-dark-950 via-dark-950/60 to-transparent" />
          <HeroReveal className="relative max-w-4xl mx-auto px-4 z-10 space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-primary/20 text-primary flex items-center justify-center mx-auto mb-2 border border-primary-500/20">
              <Flag className="w-6 h-6" />
            </div>
            <h1 className="font-display text-4xl md:text-5xl font-black text-white">
              Product Milestones &amp; Roadmap
            </h1>
            <p className="text-dark-300 text-sm md:text-base max-w-2xl mx-auto leading-relaxed">
              From our first decentralized escrow prototype and Passkey Smart Accounts on Ethereum Sepolia to our Avalanche C-Chain Mainnet deployment—and our upcoming Fiat On-Ramp and Global Rollout.
            </p>
          </HeroReveal>

          {/* Seamless Pure White Wave Divider */}
          <div className="absolute -bottom-px left-0 right-0 w-full overflow-hidden leading-none z-20 pointer-events-none">
            <svg className="relative block w-full h-[45px] sm:h-[60px] md:h-[75px]" viewBox="0 0 1440 100" preserveAspectRatio="none">
              <path d="M0,35 C320,75 520,15 760,50 C1000,85 1200,20 1440,40 L1440,100 L0,100 Z" fill="#FFFFFF" />
            </svg>
          </div>
        </section>

        {/* Timeline */}
        <div className="relative bg-gradient-to-b from-white via-blue-50/70 via-35% to-blue-100/90 overflow-hidden">
          <section className="relative max-w-4xl mx-auto px-4 py-16 z-10">
          <div className="relative space-y-8">
            {/* Vertical connector line */}
            <div className="hidden sm:block absolute left-6 top-6 bottom-6 w-0.5 bg-gradient-to-b from-emerald-400 via-primary to-dark-200" />

            {MILESTONES.map((item) => {
              const Icon = item.icon;
              const isCompleted = item.status === "completed";
              const isActive = item.status === "active";

              return (
                <ScrollReveal key={item.phase} className="relative sm:pl-16">
                  {/* Timeline Node */}
                  <div
                    className={`hidden sm:flex absolute left-0 top-6 w-12 h-12 rounded-2xl items-center justify-center border shadow-sm z-10 ${
                      isCompleted
                        ? "bg-emerald-50 border-emerald-200 text-emerald-600"
                        : isActive
                        ? "bg-primary text-white border-primary shadow-lg shadow-primary/25"
                        : "bg-white border-dark-200 text-dark-500"
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                  </div>

                  {/* Card */}
                  <div
                    className={`card p-6 md:p-8 space-y-4 transition-all ${
                      isActive ? "border-primary/40 ring-2 ring-primary/10" : ""
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-extrabold uppercase tracking-wider text-primary">
                          {item.phase}
                        </span>
                        <span className="text-dark-300">•</span>
                        <span className="text-xs font-semibold text-dark-500">
                          {item.timeframe}
                        </span>
                      </div>

                      <span
                        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold ${
                          isCompleted
                            ? "bg-emerald-500/10 text-emerald-700 border border-emerald-500/20"
                            : isActive
                            ? "bg-primary/10 text-primary border border-primary/20"
                            : "bg-dark-100 text-dark-600 border border-dark-200"
                        }`}
                      >
                        {isCompleted ? (
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        ) : isActive ? (
                          <Sparkles className="w-3.5 h-3.5" />
                        ) : null}
                        {item.statusLabel}
                      </span>
                    </div>

                    <h2 className="text-xl font-bold text-dark-900 font-display">
                      {item.title}
                    </h2>

                    <p className="text-sm text-dark-600 leading-relaxed">
                      {item.summary}
                    </p>

                    <ul className="space-y-2 pt-2 border-t border-dark-100">
                      {item.highlights.map((bullet) => (
                        <li
                          key={bullet}
                          className="flex items-start gap-2.5 text-sm text-dark-700"
                        >
                          <CheckCircle2
                            className={`w-4 h-4 flex-shrink-0 mt-0.5 ${
                              isCompleted
                                ? "text-emerald-500"
                                : isActive
                                ? "text-primary"
                                : "text-dark-400"
                            }`}
                          />
                          <span>{bullet}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </ScrollReveal>
              );
            })}
          </div>

          {/* CTA */}
          <ScrollReveal className="mt-12 card p-6 md:p-8 bg-gradient-to-r from-dark-900 to-dark-800 text-white flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="space-y-1 text-center sm:text-left">
              <h3 className="font-display font-bold text-lg">
                Experience Passkey Smart Accounts Today
              </h3>
              <p className="text-xs text-dark-300">
                Try gasless bookings on Ethereum Sepolia Testnet—no MetaMask required.
              </p>
            </div>
            <Link
              href="/explore"
              className="btn-primary px-5 py-2.5 text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap"
            >
              Explore Tours <ArrowRight className="w-4 h-4" />
            </Link>
          </ScrollReveal>
          </section>
        </div>
      </div>

      <Footer />
    </div>
  );
}
