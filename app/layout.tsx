import type { Metadata } from "next";
import "./globals.css";
import { Toaster } from "sonner";
import CustomToaster from "@/components/providers/CustomToaster";
import AuthProvider from "@/components/providers/AuthProvider";
import NetworkSwitcher from "@/components/layout/NetworkSwitcher";
import DynamicTitle from "@/components/layout/DynamicTitle";

export const metadata: Metadata = {
  metadataBase: new URL("https://guidebloc.com"),
  title: {
    default: "GuideBloc. | Escrow-Protected Local Tour Guide Marketplace",
    template: "%s | GuideBloc.",
  },
  description:
    "Book verified local tour guides worldwide for private, single-day, and multi-day experiences. Every payment is 100% protected by smart escrow with gasless Passkey checkout in USD (USDC/USDT).",
  keywords: [
    "GuideBloc",
    "local tour guide marketplace",
    "escrow protected tours",
    "private tour guide",
    "multi-day local tours",
    "verified local guides",
    "safe travel booking",
    "stablecoin travel booking",
    "Avalanche travel escrow",
  ],
  alternates: {
    canonical: "https://guidebloc.com",
  },
  openGraph: {
    type: "website",
    url: "https://guidebloc.com",
    siteName: "GuideBloc.",
    title: "GuideBloc. | Escrow-Protected Local Tour Guide Marketplace",
    description:
      "Connect with verified local tour guides worldwide. Book private and multi-day experiences protected by smart escrow with instant completion payouts.",
    images: [
      {
        url: "/assets/receipt-banner.jpg",
        width: 1200,
        height: 630,
        alt: "GuideBloc. - Escrow-Protected Local Tour Guide Marketplace",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    site: "@GuideBloc",
    creator: "@GuideBloc",
    title: "GuideBloc. | Escrow-Protected Local Tour Guide Marketplace",
    description:
      "Book verified local tour guides worldwide with 100% escrow protection and gasless Passkey checkout.",
    images: ["/assets/receipt-banner.jpg"],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  icons: {
    icon: "/assets/logo.webp",
    apple: "/apple-touch-icon.png",
  },
};

const structuredData = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": "https://guidebloc.com/#organization",
      name: "GuideBloc.",
      url: "https://guidebloc.com",
      logo: "https://guidebloc.com/assets/logo.png",
      description:
        "A global marketplace connecting travelers with verified local tour guides for private, single-day, and multi-day experiences protected by on-chain smart escrow.",
      email: "support@guidebloc.com",
      sameAs: [
        "https://x.com/GuideBloc",
        "https://www.linkedin.com/company/guidebloc",
      ],
    },
    {
      "@type": "WebSite",
      "@id": "https://guidebloc.com/#website",
      url: "https://guidebloc.com",
      name: "GuideBloc.",
      publisher: { "@id": "https://guidebloc.com/#organization" },
      potentialAction: {
        "@type": "SearchAction",
        target: "https://guidebloc.com/explore?search={search_term_string}",
        "query-input": "required name=search_term_string",
      },
    },
    {
      "@type": "TravelAgency",
      name: "GuideBloc.",
      url: "https://guidebloc.com",
      description:
        "Escrow-protected marketplace for booking verified local tour guides worldwide with private tours, multi-day trips, and instant completion payouts.",
      priceRange: "$$",
    },
  ],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&family=JetBrains+Mono:wght@400;500&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap"
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
        />
      </head>
      <body className="font-body antialiased">
        <AuthProvider>
          <DynamicTitle />
          {children}
          <NetworkSwitcher />
          <Toaster
            richColors
            position="top-right"
            offset={76}
            toastOptions={{
              style: {
                background: "rgba(15, 23, 42, 0.95)",
                color: "#f8fafc",
                border: "1px solid rgba(255, 255, 255, 0.15)",
                borderRadius: "16px",
                backdropFilter: "blur(16px)",
              },
            }}
          />
          <CustomToaster />
        </AuthProvider>
      </body>
    </html>
  );
}
