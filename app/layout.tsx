import type { Metadata } from "next";
import "./globals.css";
import { Toaster } from "sonner";
import CustomToaster from "@/components/providers/CustomToaster";
import AuthProvider from "@/components/providers/AuthProvider";
import NetworkSwitcher from "@/components/layout/NetworkSwitcher";
import DynamicTitle from "@/components/layout/DynamicTitle";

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
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&family=JetBrains+Mono:wght@400;500&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap"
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
