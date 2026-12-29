"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Mail, User, Droplet, Sparkles, Coins } from "lucide-react";
import TestnetFaucetModal from "@/components/faucet/TestnetFaucetModal";

export default function Footer() {
  const [isFaucetOpen, setIsFaucetOpen] = useState(false);

  return (
    <>
      <footer className="bg-dark-900 text-dark-300">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-10">
            {/* Brand */}
            <div className="space-y-4">
              <Link href="/" className="flex items-center">
                <Image 
                  src="/assets/assemble.webp" 
                  alt="GuideBloc. Logo" 
                  width={140}
                  height={40}
                  loading="lazy"
                  className="h-9 md:h-11 w-auto object-contain" 
                />
              </Link>
              <p className="text-sm text-dark-400 leading-relaxed">
                Explore the world with local guides. Book securely with protected escrow.
              </p>

              <div className="pt-2 flex flex-wrap items-center gap-4">
                <a 
                  href="https://www.instagram.com/guidebloc" 
                  target="_blank" 
                  rel="noopener noreferrer" 
                  className="inline-flex items-center gap-2 text-sm text-dark-400 hover:text-primary transition-colors"
                >
                  <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                    <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.051.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 100 12.324 6.162 6.162 0 000-12.324zM12 16a4 4 0 110-8 4 4 0 010 8zm6.406-11.845a1.44 1.44 0 100 2.881 1.44 1.44 0 000-2.881z" />
                  </svg>
                  <span>@guidebloc</span>
                </a>
                <a 
                  href="https://x.com/GuideBloc" 
                  target="_blank" 
                  rel="noopener noreferrer" 
                  className="inline-flex items-center gap-2 text-sm text-dark-400 hover:text-primary transition-colors"
                >
                  <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                  </svg>
                  <span>@GuideBloc</span>
                </a>
                <a 
                  href="https://www.linkedin.com/company/guidebloc" 
                  target="_blank" 
                  rel="noopener noreferrer" 
                  className="inline-flex items-center gap-2 text-sm text-dark-400 hover:text-primary transition-colors"
                >
                  <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                    <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 01-2.063-2.065 2.064 2.064 0 112.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />
                  </svg>
                  <span>GuideBloc</span>
                </a>
              </div>
            </div>

            {/* Explore */}
            <div>
              <h4 className="font-display font-semibold text-white mb-4">Explore</h4>
              <ul className="space-y-2.5">
                <li><Link href="/explore" className="text-sm hover:text-primary transition-colors">All Tours</Link></li>
                <li><Link href="/explore?category=adventure" className="text-sm hover:text-primary transition-colors">Adventure</Link></li>
                <li><Link href="/explore?category=cultural" className="text-sm hover:text-primary transition-colors">Cultural</Link></li>
                <li><Link href="/explore?category=food" className="text-sm hover:text-primary transition-colors">Food & Drink</Link></li>
                <li><Link href="/explore?category=nature" className="text-sm hover:text-primary transition-colors">Nature</Link></li>
              </ul>
            </div>

            {/* Company */}
            <div>
              <h4 className="font-display font-semibold text-white mb-4">Company</h4>
              <ul className="space-y-2.5">
                <li><Link href="/about" className="text-sm hover:text-primary transition-colors">About Us</Link></li>
                <li><Link href="/how-it-works" className="text-sm hover:text-primary transition-colors">Tutorial</Link></li>
                <li><Link href="/milestones" className="text-sm hover:text-primary transition-colors">Milestones</Link></li>
                <li><Link href="/team" className="text-sm hover:text-primary transition-colors">Our Team</Link></li>
              </ul>
            </div>

            {/* Support & Emergency */}
            <div>
              <h4 className="font-display font-semibold text-white mb-4">Support & Emergency</h4>
              <ul className="space-y-2.5">
                <li><Link href="/help-center" className="text-sm hover:text-primary transition-colors">Help Center</Link></li>
                <li><a href="mailto:admin@guidebloc.com" className="text-sm hover:text-primary transition-colors text-cyan-400 font-medium flex items-center gap-1.5"><Mail className="w-3.5 h-3.5 text-cyan-400 inline-block" /> admin@guidebloc.com</a></li>
                <li><a href="mailto:rayhan@guidebloc.com" className="text-sm hover:text-primary transition-colors text-cyan-400 font-medium flex items-center gap-1.5"><User className="w-3.5 h-3.5 text-cyan-400 inline-block" /> rayhan@guidebloc.com</a></li>
                <li><Link href="/safety" className="text-sm hover:text-primary transition-colors">Safety &amp; Escrow</Link></li>
                <li><Link href="/verify" className="text-sm hover:text-primary transition-colors">Verify Booking Receipt</Link></li>
                <li><Link href="/terms-of-service" className="text-sm hover:text-primary transition-colors">Terms of Service</Link></li>
                <li><Link href="/privacy-policy" className="text-sm hover:text-primary transition-colors">Privacy Policy</Link></li>
                <li>
                  <button 
                    type="button"
                    onClick={() => setIsFaucetOpen(true)} 
                    className="text-sm hover:text-primary transition-colors text-emerald-400 font-medium flex items-center gap-1.5"
                  >
                    <Droplet className="w-3.5 h-3.5 inline-block text-emerald-400" />
                    Testnet Demo Balance
                  </button>
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-12 pt-8 border-t border-dark-700 flex flex-col md:flex-row items-center justify-between gap-4">
            <p className="text-sm text-dark-500">
              &copy; {new Date().getFullYear()} GuideBloc. All rights reserved.
            </p>
            <p className="text-sm text-dark-500">
              Built by GuideBloc Team
            </p>
          </div>
        </div>
      </footer>

      {/* Testnet Faucet Modal */}
      <TestnetFaucetModal 
        isOpen={isFaucetOpen} 
        onClose={() => setIsFaucetOpen(false)} 
      />
    </>
  );
}
