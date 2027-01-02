import type { Metadata, Viewport } from "next";
import {
  Cormorant_Garamond,
  DM_Sans,
  JetBrains_Mono,
  Plus_Jakarta_Sans,
  Syne,
} from "next/font/google";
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
import { StudioAnnouncementBar } from "@/components/studio/StudioAnnouncementBar";
import { buildSafeDesignTokenVars } from "@/lib/website-studio";
import { getPublishedWebsiteConfig } from "@/lib/website-studio-store";

const editorialSerif = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-editorial-serif",
  display: "swap",
});

const editorialSans = DM_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "700"],
  variable: "--font-editorial-sans",
  display: "swap",
});

const cinematicDisplay = Syne({
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  variable: "--font-cinematic-display",
  display: "swap",
});

const cinematicSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-cinematic-sans",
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
  themeColor: "#FAF8F4",
};

function formatSafeVarBlock(selector: string, vars: Record<string, string>): string {
  const decls = Object.entries(vars)
    .filter(([k, v]) => /^--vx-[a-z-]+$/.test(k) && /^#[0-9A-F]{6}$/i.test(v))
    .map(([k, v]) => `${k}: ${v};`)
    .join(" ");
  return decls ? `${selector} { ${decls} }` : "";
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  let publishedStudio: Awaited<ReturnType<typeof getPublishedWebsiteConfig>> | null = null;
  try {
    publishedStudio = await getPublishedWebsiteConfig();
  } catch {
    publishedStudio = null;
  }

  const studioStyleText =
    publishedStudio && publishedStudio.version > 0
      ? [
          formatSafeVarBlock(
            ':root, [data-theme="light"]',
            buildSafeDesignTokenVars(publishedStudio.config.designSystem, "light")
          ),
          formatSafeVarBlock(
            '[data-theme="dark"], .dark',
            buildSafeDesignTokenVars(publishedStudio.config.designSystem, "dark")
          ),
        ]
          .filter(Boolean)
          .join("\n")
      : "";

  return (
    <html
      lang="en"
      data-theme="light"
      className={`${editorialSerif.variable} ${editorialSans.variable} ${cinematicDisplay.variable} ${cinematicSans.variable} ${jetbrainsMono.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try{var m=localStorage.getItem('vybex_theme_mode');if(m!=='light'&&m!=='dark'&&m!=='system'){var l=localStorage.getItem('vybex_theme');m=(l==='dark'||l==='light')?l:'light';}var d=m==='dark'||(m==='system'&&window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches);var r=document.documentElement;r.setAttribute('data-theme',d?'dark':'light');r.setAttribute('data-theme-mode',m);r.classList.toggle('dark',d);}catch(e){}",
          }}
        />
      </head>
      <body className="min-h-screen flex flex-col vx-bg-gallery text-vx-text">
        {studioStyleText ? (
          <style data-vybex-studio-tokens="published">{studioStyleText}</style>
        ) : null}
        <div className="fixed inset-0 z-0 vx-grain" aria-hidden="true" />
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:bg-vx-accent focus:px-4 focus:py-2 focus:font-mono focus:text-xs focus:font-bold focus:text-vx-accent-ink focus:ring-2 focus:ring-vx-heading"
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
                {publishedStudio ? (
                  <StudioAnnouncementBar
                    announcement={publishedStudio.config.chrome.announcement}
                  />
                ) : null}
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
