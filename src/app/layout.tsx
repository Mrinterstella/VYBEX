import type { Metadata } from "next";
import { Inter, JetBrains_Mono, Space_Grotesk } from "next/font/google";
import "./globals.css";
import { CartProvider } from "@/components/CartProvider";
import { PutInBagProvider } from "@/components/cart/PutInBagProvider";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { CustomCursor } from "@/components/ui/CustomCursor";
import { BackgroundScanner } from "@/components/BackgroundScanner";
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

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${spaceGrotesk.variable} ${jetbrainsMono.variable}`}
    >
      <body className="min-h-screen flex flex-col bg-[#D8DCE2] text-[#111827]">
        <BackgroundScanner />
        <CustomCursor />
        <div className="relative z-[1] min-h-screen flex flex-col">
          <CartProvider>
            <PutInBagProvider>
              <Navbar />
              <main className="flex-1">{children}</main>
              <Footer />
            </PutInBagProvider>
          </CartProvider>
        </div>
      </body>
    </html>
  );
}
