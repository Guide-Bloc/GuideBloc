import type { Metadata } from "next";
import { Plus_Jakarta_Sans, Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { Toaster } from "sonner";
import AuthProvider from "@/components/providers/AuthProvider";
import NetworkSwitcher from "@/components/layout/NetworkSwitcher";
import DynamicTitle from "@/components/layout/DynamicTitle";

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-display",
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
  variable: "--font-body",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "GuideBloc. | Explore the World, Pay in the Future",
    template: "%s | GuideBloc.",
  },
  description: "Connect with local tour guides worldwide. Book unique experiences and pay with USDT/USDC.",
  icons: {
    icon: "/assets/logo.webp",
    apple: "/apple-touch-icon.png",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${plusJakartaSans.variable} ${inter.variable} ${jetbrainsMono.variable}`}>
      <body className="font-body antialiased">
        <AuthProvider>
          <DynamicTitle />
          {children}
          <NetworkSwitcher />
          <Toaster richColors position="top-right" />
        </AuthProvider>
      </body>
    </html>
  );
}
