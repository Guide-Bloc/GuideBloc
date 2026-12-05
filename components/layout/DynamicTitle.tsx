"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

const EXACT_TITLES: Record<string, string> = {
  "/": "GuideBloc. | Explore the World, Pay in the Future",
  "/explore": "Explore Local Tours & Guides | GuideBloc.",
  "/freelancer": "Freelance Tour Guides | GuideBloc.",
  "/how-it-works": "How It Works | GuideBloc.",
  "/about": "About Us | GuideBloc.",
  "/milestones": "Milestones & Roadmap | GuideBloc.",
  "/team": "Our Team | GuideBloc.",
  "/safety": "Safety & Escrow Protection | GuideBloc.",
  "/verify": "Public On-Chain Proof Verifier | GuideBloc.",
  "/help-center": "Help Center | GuideBloc.",
  "/privacy-policy": "Privacy Policy | GuideBloc.",
  "/terms-of-service": "Terms of Service | GuideBloc.",
  "/cookie-policy": "Cookie Policy | GuideBloc.",
  "/maintenance": "Scheduled Maintenance | GuideBloc.",
  "/auth/login": "Sign In | GuideBloc.",
  "/auth/register": "Create Account | GuideBloc.",
  "/auth/forgot-password": "Forgot Password | GuideBloc.",
  "/auth/reset-password": "Reset Password | GuideBloc.",
  "/auth/verify-guide": "Guide Verification | GuideBloc.",
  "/auth/callback": "Signing In... | GuideBloc.",
  "/dashboard/tourist/bookings": "My Bookings | GuideBloc.",
  "/dashboard/tourist/messages": "Messages | GuideBloc.",
  "/dashboard/tourist/wallet": "My Wallet | GuideBloc.",
  "/dashboard/tourist/profile": "Tourist Profile | GuideBloc.",
  "/dashboard/tourist/subscription": "Membership | GuideBloc.",
  "/dashboard/guide/overview": "Guide Dashboard | GuideBloc.",
  "/dashboard/guide/bookings": "Guide Bookings | GuideBloc.",
  "/dashboard/guide/gigs": "My Tour Gigs | GuideBloc.",
  "/dashboard/guide/gigs/create": "Create New Tour | GuideBloc.",
  "/dashboard/guide/earnings": "Earnings & Payouts | GuideBloc.",
  "/dashboard/guide/wallet": "Guide Wallet | GuideBloc.",
  "/dashboard/guide/messages": "Guide Messages | GuideBloc.",
  "/dashboard/guide/profile": "Guide Profile | GuideBloc.",
  "/dashboard/guide/subscription": "Guide Plans | GuideBloc.",
  "/admin/dashboard": "Admin Dashboard | GuideBloc.",
  "/admin/users": "User Management | GuideBloc.",
  "/admin/revenue": "Platform Revenue | GuideBloc.",
  "/admin/wallet": "Treasury Wallet | GuideBloc.",
};

const PREFIX_TITLES: Array<[string, string]> = [
  ["/dashboard/meeting-point/", "Live Meeting Point | GuideBloc."],
  ["/gigs/", "Tour Experience | GuideBloc."],
  ["/guides/", "Local Guide Profile | GuideBloc."],
  ["/dashboard/guide", "Guide Portal | GuideBloc."],
  ["/dashboard/tourist", "Traveler Portal | GuideBloc."],
  ["/admin", "Admin Console | GuideBloc."],
];

export default function DynamicTitle() {
  const pathname = usePathname();

  useEffect(() => {
    if (!pathname) return;

    if (EXACT_TITLES[pathname]) {
      document.title = EXACT_TITLES[pathname];
      return;
    }

    const prefixMatch = PREFIX_TITLES.find(([prefix]) => pathname.startsWith(prefix));
    if (prefixMatch) {
      document.title = prefixMatch[1];
      return;
    }

    document.title = "GuideBloc. | Explore the World, Pay in the Future";
  }, [pathname]);

  return null;
}
