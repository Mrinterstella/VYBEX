import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Shield, Sparkles, Truck, Zap } from "lucide-react";
import { prisma } from "@/lib/db";
import { ProductCard } from "@/components/ProductCard";
import { HomeHero3D } from "@/components/home/HomeHero3D";
import { Showroom3DSection } from "@/components/home/Showroom3DSection";
import { ScrollReveal } from "@/components/motion/ScrollReveal";
import { HorizontalCollectionTrack } from "@/components/motion/HorizontalCollectionTrack";
import { VybexCloset } from "@/components/closet/VybexCloset";
import { WoodenWardrobeEntrance } from "@/components/wardrobe/WoodenWardrobeEntrance";
import { VybexDesignGallery } from "@/components/gallery/VybexDesignGallery";
import { HowItWorksInteractive } from "@/components/home/HowItWorksInteractive";
import { getSiteUrl } from "@/lib/env";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "VYBEX — Interactive Wooden Boutique & 3D Custom Streetwear Studio",
  description:
    "Step inside the wooden VYBEX boutique wardrobe. Browse Pure Black and Pure White tees in 3D, customize across front, back & sleeves, and save builds in My Closet.",
  openGraph: {
    url: getSiteUrl(),
    title: "VYBEX — Wooden Wardrobe Boutique & 3D Custom Streetwear Studio",
    description:
      "Front, back & sleeve DTF printing on Regular Fit Pure Black & Pure White tees with real-time 3D inspection.",
  },
};

export default async function HomePage() {
  const [products, designs, business] = await Promise.all([
    prisma.product.findMany({
      where: { active: true },
      orderBy: [{ featured: "desc" }, { createdAt: "asc" }],
      include: { variants: { include: { color: true, fit: true, size: true } } },
    }),
    prisma.designAsset.findMany({
      where: { active: true },
      orderBy: [{ featured: "desc" }, { sortOrder: "asc" }],
    }),
    prisma.businessSetting.findUnique({ where: { id: "default" } }),
  ]);

  const symbol = business?.currencySymbol ?? "₹";
  const code = business?.currencyCode ?? "INR";
  const featuredProduct = products[0] ?? null;

  return (
    <div className="bg-vybex-wood-cream text-vybex-charcoal">
      <WoodenWardrobeEntrance />

      {/* 1. Immediate Wooden Wardrobe Interior Reveal */}
      <section className="pt-8 pb-16 bg-gradient-to-b from-[#26364B] via-[#26364B] to-[#26364B] border-b border-[#39485B]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <ScrollReveal>
            <VybexCloset
              products={products}
              currencySymbol={symbol}
              currencyCode={code}
            />
          </ScrollReveal>
        </div>
      </section>

      {/* 2. VYBEX Design Gallery — Matching Pure Black & Pure White Centerpiece + Ready Collection */}
      <section id="gallery" className="border-b border-[#39485B] bg-[#26364B]">
        <VybexDesignGallery
          designs={designs}
          featuredProduct={featuredProduct}
          currencySymbol={symbol}
          currencyCode={code}
        />
      </section>

      {/* 3. Interactive How VYBEX Works Demonstration */}
      <HowItWorksInteractive />

      {/* 4. Studio Hero Showcase */}
      <HomeHero3D />

      {/* 5. Horizontal Collection Showcase */}
      <section className="py-16 bg-[#26364B]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <ScrollReveal>
            <HorizontalCollectionTrack
              eyebrow="01 // Streetwear Collection"
              title="Swipe Through Our Blanks"
            >
              {products.map((p) => (
                <div
                  key={p.id}
                  className="snap-start shrink-0 w-[85vw] sm:w-[360px] lg:w-[390px]"
                >
                  <ProductCard
                    slug={p.slug}
                    name={p.name}
                    subtitle={p.subtitle}
                    category={p.category}
                    basePriceMinor={p.basePriceMinor}
                    priceIsPlaceholder={p.priceIsPlaceholder}
                    fabricGsmLabel={p.fabricGsmLabel}
                    fabricIsPlaceholder={p.fabricIsPlaceholder}
                    currencySymbol={symbol}
                    currencyCode={code}
                    featured={p.featured}
                  />
                </div>
              ))}
            </HorizontalCollectionTrack>
          </ScrollReveal>
        </div>
      </section>

      {/* 3. Interactive 3D Product Showroom */}
      <ScrollReveal>
        <Showroom3DSection />
      </ScrollReveal>

      {/* 4. DTF Studio Process Strip */}
      <section className="py-20 bg-pearl border-b border-border-light">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <ScrollReveal>
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-12">
              <div>
                <div className="font-mono text-[11px] uppercase tracking-[0.22em] text-steel mb-2">
                  03 // Roll-Based DTF Engineering
                </div>
                <h2 className="font-display text-3xl sm:text-4xl font-bold text-obsidian">
                  Precision From 3D Preview to Film Roll
                </h2>
              </div>
              <Link
                href="/how-it-works"
                className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-obsidian underline underline-offset-4"
              >
                Full Studio Process <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
              {[
                {
                  icon: Sparkles,
                  step: "01",
                  title: "3D Front & Back Studio",
                  desc: "Upload artwork or pick studio graphics, add text, and inspect placement in real-time 3D.",
                },
                {
                  icon: Shield,
                  step: "02",
                  title: "Live DPI & Alpha QC",
                  desc: "Automatic resolution, transparency, contrast, and configurable roll-width checks.",
                },
                {
                  icon: Zap,
                  step: "03",
                  title: "WhatsApp Confirmation",
                  desc: "Unique order reference & summary sent to our studio to confirm pricing before payment.",
                },
                {
                  icon: Truck,
                  step: "04",
                  title: "Roll Print & Track",
                  desc: "Printed on configurable DTF rolls, quality-checked, and tracked from studio to door.",
                },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.step}
                    className="border border-border-light bg-white p-6 space-y-3 hover:border-obsidian transition-colors shadow-editorial"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs text-steel">{item.step}</span>
                      <Icon className="w-4 h-4 text-obsidian" />
                    </div>
                    <h3 className="font-display text-lg font-bold text-obsidian">
                      {item.title}
                    </h3>
                    <p className="text-xs text-ash leading-relaxed">{item.desc}</p>
                  </div>
                );
              })}
            </div>
          </ScrollReveal>
        </div>
      </section>
    </div>
  );
}
