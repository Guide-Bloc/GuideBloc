"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import Link from "next/link";
import {
  Compass,
  UserCheck,
  Fingerprint,
  Wallet,
  Search,
  Ticket,
  MapPin,
  ShieldCheck,
  Camera,
  Coins,
  CheckCircle2,
  ArrowRight,
  BookOpen,
  Sparkles,
  QrCode,
} from "lucide-react";
import { TourismSectionDecorations } from "@/components/ui/TourismOrnaments";

interface TutorialStep {
  step: string;
  title: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
  accent: string;
  checklist: string[];
  ctaLabel?: string;
  ctaHref?: string;
}

const TOURIST_STEPS: TutorialStep[] = [
  {
    step: "Step 01",
    title: "Create Your Tourist Account & 1-Click Passkey Wallet",
    subtitle: "No MetaMask or seed phrases required—sign in with Google or Email and activate your device Passkey.",
    icon: Fingerprint,
    accent: "bg-blue-50 text-blue-600 border-blue-200",
    checklist: [
      "Sign up as a Tourist using Google or Email on the Register page (each email is dedicated to one role).",
      "Open your Wallet tab and tap Activate Passkey Smart Account using Fingerprint, FaceID, Windows Hello, or device PIN.",
      "Optionally add a Recovery Email or Guardian Wallet in case you ever switch devices.",
    ],
    ctaLabel: "Create Tourist Account",
    ctaHref: "/auth/register",
  },
  {
    step: "Step 02",
    title: "Fund Your Smart Wallet with USDC or USDT",
    subtitle: "Copy your Smart Account address or scan its QR code from any wallet or exchange.",
    icon: Wallet,
    accent: "bg-indigo-50 text-indigo-600 border-indigo-200",
    checklist: [
      "Switch between Testnet (Sepolia) and Mainnet (Avalanche C-Chain) using the bottom-right network switcher.",
      "Open Wallet → click Copy or QR Code to display your scannable deposit address.",
      "Send USDC or USDT on the matching network—gas fees for bookings are sponsored automatically.",
    ],
    ctaLabel: "Open Wallet",
    ctaHref: "/dashboard/tourist/wallet",
  },
  {
    step: "Step 03",
    title: "Explore Verified Tours & Lock Funds in Escrow",
    subtitle: "Pick a verified local guide, choose your date and group size, and pay in 1 click.",
    icon: Search,
    accent: "bg-sky-50 text-sky-600 border-sky-200",
    checklist: [
      "Browse tours on Explore and inspect each guide's Identity KYC and Local Guide License badges.",
      "Select your tour date, start time, and guest count, then click Book Now.",
      "Confirm the 1-click Passkey transaction—your payment is safely locked in the Smart Contract Escrow (never sent upfront).",
    ],
    ctaLabel: "Explore Tours",
    ctaHref: "/explore",
  },
  {
    step: "Step 04",
    title: "Get Your Tour Ticket & Add to Google Calendar",
    subtitle: "Receive your official GuideBloc Tour Pass, PDF receipt, and 1-click calendar invite.",
    icon: Ticket,
    accent: "bg-cyan-50 text-cyan-700 border-cyan-200",
    checklist: [
      "Immediately after payment, view your white-and-blue GuideBloc Tour Ticket on screen or anytime in My Bookings.",
      "Check your email inbox for your official PDF Receipt and click Add Tour to Google Calendar (or open the .ics attachment).",
      "Use the Verify link on your ticket to inspect the live on-chain transaction on /verify.",
    ],
    ctaLabel: "View My Bookings",
    ctaHref: "/dashboard/tourist/bookings",
  },
  {
    step: "Step 05",
    title: "Meet Up, Share Live Safety & Release Escrow",
    subtitle: "Navigate to the Meeting Point, stay safe with temporary location sharing, and release funds after the tour.",
    icon: ShieldCheck,
    accent: "bg-emerald-50 text-emerald-600 border-emerald-200",
    checklist: [
      "Open Meeting Point & Maps from your booking to launch Google Maps directions.",
      "During the tour, optionally enable Emergency Safety Live Share (automatically wiped once the tour ends).",
      "When finished, scan your guide's completion QR code or confirm completion to release escrow—or cancel/dispute under tiered protection rules.",
    ],
    ctaLabel: "Verify On-Chain Proof",
    ctaHref: "/verify",
  },
];

const GUIDE_STEPS: TutorialStep[] = [
  {
    step: "Step 01",
    title: "Register as a Tour Guide & Complete Verification",
    subtitle: "Build traveler trust with Identity KYC and an optional Official Local Guide License badge.",
    icon: UserCheck,
    accent: "bg-emerald-50 text-emerald-600 border-emerald-200",
    checklist: [
      "Sign up on the Register page with the Tour Guide tab selected (dedicated Guide account).",
      "Complete your Identity KYC verification (Government ID / Passport) in your Guide Profile.",
      "Submit your official Local Guide License (e.g., HPI certification) to display a separate verified license badge.",
    ],
    ctaLabel: "Register as Tour Guide",
    ctaHref: "/auth/register?role=guide",
  },
  {
    step: "Step 02",
    title: "Activate Your Smart Wallet for Instant Payouts",
    subtitle: "Receive 90% of every booking directly in USDC or USDT with zero seed-phrase management.",
    icon: Wallet,
    accent: "bg-blue-50 text-blue-600 border-blue-200",
    checklist: [
      "Go to Wallet in your Guide dashboard and activate your Passkey Smart Account.",
      "You can also choose a custom payout address per gig when creating your tour.",
      "Use QR Code or Gasless Send anytime to withdraw your earnings to any personal wallet or exchange.",
    ],
    ctaLabel: "Open Guide Wallet",
    ctaHref: "/dashboard/guide/wallet",
  },
  {
    step: "Step 03",
    title: "Create & Publish Your Tour Gig with Map Pin",
    subtitle: "Showcase your itinerary, set transparent pricing, and pin the exact meeting location.",
    icon: MapPin,
    accent: "bg-indigo-50 text-indigo-600 border-indigo-200",
    checklist: [
      "Open Gigs from the top navbar and create your tour listing with photos, duration, max guests, and category.",
      "Pin the exact Meeting Point on the interactive map so travelers can navigate directly via Google Maps.",
      "Publish your gig so global travelers on Mainnet or Testnet can discover and book it.",
    ],
    ctaLabel: "Manage Gigs",
    ctaHref: "/dashboard/guide/gigs",
  },
  {
    step: "Step 04",
    title: "Accept Escrow-Backed Bookings & Start the Tour",
    subtitle: "Get instant notifications when a traveler locks funds in escrow, then start the tour on arrival.",
    icon: QrCode,
    accent: "bg-amber-50 text-amber-700 border-amber-200",
    checklist: [
      "Receive an instant email and dashboard alert as soon as the traveler's USDC/USDT is locked in escrow.",
      "Coordinate with your traveler via in-app Messages and meet at the pinned Meeting Point.",
      "Tap Start Tour when you meet up so the booking enters IN_PROGRESS status.",
    ],
    ctaLabel: "View Guide Bookings",
    ctaHref: "/dashboard/guide/bookings",
  },
  {
    step: "Step 05",
    title: "Submit Proof of Tour & Earn 90% + XP",
    subtitle: "Complete the tour with geofenced photo proof or QR handshake for instant settlement.",
    icon: Coins,
    accent: "bg-sky-50 text-sky-600 border-sky-200",
    checklist: [
      "Upload your Proof-of-Tour photo within the meeting geofence/time window or show your Completion QR Code.",
      "Once confirmed (or after the 24h completion window), 90% of the escrowed amount settles directly to your wallet (10% platform fee).",
      "Earn XP for every completed tour to level up and climb the GuideBloc Leaderboard.",
    ],
    ctaLabel: "View Leaderboard",
    ctaHref: "/leaderboard",
  },
];

export default function TutorialPage() {
  const [activeTab, setActiveTab] = useState<"tourist" | "guide">("tourist");

  const isTourist = activeTab === "tourist";
  const steps = isTourist ? TOURIST_STEPS : GUIDE_STEPS;

  return (
    <div className="min-h-screen bg-dark-50 relative overflow-hidden">
      <Navbar />

      {/* Hero */}
      <section className="relative pt-36 pb-32 overflow-hidden bg-dark-950">
        <div className="absolute inset-0 bg-[url('https://images.unsplash.com/photo-1488646953014-85cb44e25828?w=1200')] bg-cover bg-center opacity-25" />
        <div className="absolute inset-0 bg-gradient-to-t from-dark-950 via-dark-950/60 to-transparent" />
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: "easeOut" }}
          className="relative max-w-4xl mx-auto px-4 text-center z-10 space-y-4"
        >
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-primary/20 border border-primary/30 text-blue-200 text-xs font-bold uppercase tracking-wider">
            <BookOpen className="w-3.5 h-3.5" />
            <span>Step-by-Step Playbook</span>
          </div>
          <h1 className="text-4xl md:text-5xl font-black text-white font-display">
            Guide<span className="text-primary">Bloc.</span> User Tutorial
          </h1>
          <p className="text-base sm:text-lg text-dark-200 max-w-2xl mx-auto leading-relaxed">
            Follow our interactive step-by-step walkthrough for Travelers and Local Tour Guides—from 1-click Passkey Smart Wallet setup to on-chain escrow settlement.
          </p>

          {/* Role Toggle Tabs */}
          <div className="pt-4 flex justify-center">
            <div className="inline-flex p-1.5 rounded-2xl bg-white/10 backdrop-blur-md border border-white/15 gap-1.5">
              <button
                type="button"
                onClick={() => setActiveTab("tourist")}
                className={`px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer flex items-center gap-2 ${
                  isTourist
                    ? "bg-primary text-white shadow-lg shadow-primary/30"
                    : "text-white/75 hover:text-white hover:bg-white/10"
                }`}
              >
                <Compass className="w-4 h-4" />
                For Travelers (Tourist)
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("guide")}
                className={`px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer flex items-center gap-2 ${
                  !isTourist
                    ? "bg-emerald-600 text-white shadow-lg shadow-emerald-600/30"
                    : "text-white/75 hover:text-white hover:bg-white/10"
                }`}
              >
                <UserCheck className="w-4 h-4" />
                For Tour Guides
              </button>
            </div>
          </div>
        </motion.div>

        {/* Seamless Pure White Wave Divider */}
        <div className="absolute -bottom-px left-0 right-0 w-full overflow-hidden leading-none z-20 pointer-events-none">
          <svg className="relative block w-full h-[45px] sm:h-[60px] md:h-[75px]" viewBox="0 0 1440 100" preserveAspectRatio="none">
            <path d="M0,35 C320,75 520,15 760,50 C1000,85 1200,20 1440,40 L1440,100 L0,100 Z" fill="#FFFFFF" />
          </svg>
        </div>
      </section>

      {/* Main Tutorial Content */}
      <div className="relative bg-gradient-to-b from-white via-blue-50/70 via-35% to-blue-100/90 overflow-hidden">
        <TourismSectionDecorations variant="standard" />

        <div className="relative max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-12 z-10">
          {/* Illustrated Overview Banner */}
          <motion.div
            key={`banner-${activeTab}`}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: "easeOut" }}
            className="bg-white rounded-3xl border border-dark-100 shadow-xl shadow-blue-950/5 overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-center"
          >
            <div className="lg:col-span-7 p-8 sm:p-10 space-y-4">
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider border ${
                  isTourist
                    ? "bg-blue-50 text-blue-700 border-blue-200"
                    : "bg-emerald-50 text-emerald-700 border-emerald-200"
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                {isTourist ? "Traveler Walkthrough (5 Steps)" : "Tour Guide Walkthrough (5 Steps)"}
              </span>
              <h2 className="text-2xl sm:text-3xl font-black text-dark-900 font-display">
                {isTourist
                  ? "How Travelers Book & Explore Safely with Smart Escrow"
                  : "How Local Guides Publish Tours & Receive Instant Payouts"}
              </h2>
              <p className="text-sm sm:text-base text-dark-600 leading-relaxed">
                {isTourist
                  ? "Use your Passkey Smart Wallet to book verified local guides in one click, receive your official Tour Ticket and Google Calendar invite, and stay protected with GPS Meeting Points and Live Safety Share."
                  : "Verify your identity and local guide license, publish your tour with an interactive Meeting Point map pin, and collect 90% instant USDC/USDT payouts the moment your tour completes."}
              </p>
              <div className="pt-2 flex flex-wrap gap-3">
                <Link
                  href={isTourist ? "/explore" : "/auth/register?role=guide"}
                  className="btn-primary px-6 py-2.5 text-xs sm:text-sm font-bold inline-flex items-center gap-2"
                >
                  {isTourist ? "Start Exploring Tours" : "Become a Tour Guide"}
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <button
                  type="button"
                  onClick={() => setActiveTab(isTourist ? "guide" : "tourist")}
                  className="btn-outline px-5 py-2.5 text-xs sm:text-sm font-bold cursor-pointer"
                >
                  {isTourist ? "Switch to Guide Tutorial →" : "Switch to Tourist Tutorial →"}
                </button>
              </div>
            </div>

            <div className="lg:col-span-5 bg-gradient-to-br from-blue-50 to-white p-6 flex items-center justify-center border-t lg:border-t-0 lg:border-l border-dark-100">
              <img
                src={isTourist ? "/assets/tutorial-tourist.jpg" : "/assets/tutorial-guide.jpg"}
                alt={isTourist ? "Traveler Step-by-Step Guide Illustration" : "Tour Guide Step-by-Step Illustration"}
                className="w-full max-w-md rounded-2xl shadow-md object-cover border border-blue-100"
              />
            </div>
          </motion.div>

          {/* Step-by-Step Cards */}
          <div key={`steps-${activeTab}`} className="space-y-6">
            {steps.map((item, stepIdx) => {
              const Icon = item.icon;
              return (
                <motion.div
                  key={item.step}
                  initial={{ opacity: 0, y: 24 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.15 }}
                  transition={{ duration: 0.4, ease: "easeOut" }}
                  className="bg-white rounded-3xl p-6 sm:p-8 border border-dark-100 shadow-[0_4px_25px_rgb(0,0,0,0.03)] hover:shadow-[0_16px_40px_rgb(29,78,216,0.08)] transition-all duration-300"
                >
                  <div className="flex flex-col md:flex-row md:items-start gap-6">
                    <div className="flex items-center gap-4 md:flex-col md:items-center md:w-28 flex-shrink-0">
                      <div className={`w-14 h-14 rounded-2xl border flex items-center justify-center shadow-xs ${item.accent}`}>
                        <Icon className="w-7 h-7" />
                      </div>
                      <span className="px-3 py-1 rounded-full bg-dark-900 text-white text-[11px] font-black uppercase tracking-wider">
                        {item.step}
                      </span>
                    </div>

                    <div className="flex-1 space-y-3">
                      <div>
                        <h3 className="text-xl sm:text-2xl font-bold text-dark-900 font-display">
                          {item.title}
                        </h3>
                        <p className="text-sm text-dark-500 mt-1">{item.subtitle}</p>
                      </div>

                      <ul className="space-y-2 pt-2">
                        {item.checklist.map((point, idx) => (
                          <li key={idx} className="flex items-start gap-2.5 text-sm text-dark-700 leading-relaxed">
                            <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-1" />
                            <span>{point}</span>
                          </li>
                        ))}
                      </ul>

                      {item.ctaHref && item.ctaLabel && (
                        <div className="pt-2">
                          <Link
                            href={item.ctaHref}
                            className="inline-flex items-center gap-1.5 text-xs font-bold text-primary hover:underline"
                          >
                            {item.ctaLabel} <ArrowRight className="w-3.5 h-3.5" />
                          </Link>
                        </div>
                      )}
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>

          {/* Direct Exchange Payouts for Tour Guides */}
          {!isTourist && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.15 }}
              transition={{ duration: 0.4, ease: "easeOut" }}
              className="bg-white rounded-3xl p-6 sm:p-8 border border-blue-200/80 shadow-[0_8px_30px_rgba(37,99,235,0.06)] space-y-5"
            >
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-1.5">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 text-blue-700 border border-blue-200 text-xs font-bold uppercase tracking-wider">
                    <Wallet className="w-3.5 h-3.5" /> Direct Exchange Payouts
                  </span>
                  <h3 className="text-xl sm:text-2xl font-black text-dark-900 font-display">
                    Receive USDC Directly in Your Exchange Account
                  </h3>
                  <p className="text-sm text-dark-600 max-w-2xl leading-relaxed">
                    When creating or editing a Gig, Tour Guides can simply paste their own USDC deposit address from supported exchanges—no extra withdrawal steps needed. Your 90% USDC payout settles straight into your exchange wallet.
                  </p>
                </div>
                <Link
                  href="/dashboard/guide/gigs/create"
                  className="btn-primary px-5 py-2.5 text-xs sm:text-sm font-bold inline-flex items-center gap-2 shrink-0 self-start md:self-center"
                >
                  Link Address in Gig <ArrowRight className="w-4 h-4" />
                </Link>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3 pt-1">
                {[
                  {
                    name: "Binance",
                    logo: "https://s2.coinmarketcap.com/static/img/exchanges/64x64/270.png",
                  },
                  {
                    name: "Floq",
                    logo: "https://www.google.com/s2/favicons?domain=floq.id&sz=64",
                  },
                  {
                    name: "MEXC",
                    logo: "https://s2.coinmarketcap.com/static/img/exchanges/64x64/544.png",
                  },
                  {
                    name: "Coinbase",
                    logo: "https://s2.coinmarketcap.com/static/img/exchanges/64x64/89.png",
                  },
                  {
                    name: "Triv",
                    logo: "https://www.google.com/s2/favicons?domain=triv.co.id&sz=64",
                  },
                ].map((ex) => (
                  <div
                    key={ex.name}
                    className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-2xl bg-slate-50 border border-slate-200/80 hover:border-blue-300 transition-colors"
                  >
                    <img
                      src={ex.logo}
                      alt={ex.name}
                      loading="lazy"
                      className="w-6 h-6 rounded-full object-contain bg-white border border-slate-200 shrink-0"
                    />
                    <span className="text-xs font-bold text-slate-800">{ex.name}</span>
                  </div>
                ))}
              </div>

              <p className="text-xs text-dark-500 bg-blue-50/60 border border-blue-100 rounded-xl px-3.5 py-2.5">
                <strong>Tip:</strong> Just copy your USDC deposit address from Binance, Floq, MEXC, Coinbase, or Triv (matching the active network: Avalanche C-Chain on Mainnet or Sepolia on Testnet) and paste it into the Payout Address field in your Gig.
              </p>
            </motion.div>
          )}
        </div>
      </div>

      <Footer />
    </div>
  );
}
