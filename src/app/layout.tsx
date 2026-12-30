import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono, Space_Grotesk } from "next/font/google";
import "./globals.css";
import { CartProvider } from "@/components/CartProvider";
import { PutInBagProvider } from "@/components/cart/PutInBagProvider";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { CustomCursor } from "@/components/ui/CustomCursor";
import { GlobalStarBorderEffect } from "@/components/ui/GlobalStarBorderEffect";
import { BackgroundScanner } from "@/components/BackgroundScanner";
import { ThemeProvider } from "@/components/ThemeProvider";
import { getSiteUrl } from "@/lib/env";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-space-grotesk",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(getSiteUrl()),
  title: {
    default: "VYBEX — Custom Streetwear & Roll-Based DTF T-Shirt Studio",
    template: "%s | VYBEX",
  },
  description:
    "Design custom Regular and Oversized streetwear T-shirts with roll-based DTF printing, front and back artwork placement, real-time DPI checks, and direct studio confirmation.",
  openGraph: {
    type: "website",
    siteName: "VYBEX",
    title: "VYBEX — Custom Streetwear & Roll-Based DTF T-Shirt Studio",
    description:
      "Premium custom streetwear blanks, front & back DTF printing, and live quality inspection.",
  },
  twitter: {
    card: "summary_large_image",
    title: "VYBEX — Custom Streetwear & DTF Studio",
    description:
      "Customize Regular & Oversized tees with real-time print quality inspection.",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#DDEBB0",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      data-theme="light"
      className={`${inter.variable} ${spaceGrotesk.variable} ${jetbrainsMono.variable}`}
      suppressHydrationWarning
    >
      <body className="min-h-screen flex flex-col vx-bg-gallery text-vx-text">
        <div className="fixed inset-0 z-0 vx-grain" aria-hidden="true" />
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:rounded-md focus:bg-vx-accent focus:px-4 focus:py-2 focus:font-mono focus:text-xs focus:font-bold focus:text-vx-accent-ink focus:ring-2 focus:ring-vx-heading"
        >
          Skip to main content
        </a>
        <BackgroundScanner />
        <CustomCursor />
        <GlobalStarBorderEffect />
        <ThemeProvider>
          <div className="relative z-[1] min-h-screen flex flex-col">
            <CartProvider>
              <PutInBagProvider>
                <Navbar />
                <main id="main-content" tabIndex={-1} className="flex-1 outline-none">
                  {children}
                </main>
                <Footer />
              </PutInBagProvider>
            </CartProvider>
          </div>
        </ThemeProvider>
      </body>
    </html>
  );
}
