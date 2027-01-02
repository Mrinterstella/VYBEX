import type { Metadata } from "next";
import { Shield, SlidersHorizontal, Truck, Zap } from "lucide-react";
import { prisma } from "@/lib/db";
import { ProductCard } from "@/components/ProductCard";
import { ScrollReveal } from "@/components/motion/ScrollReveal";
import { HorizontalCollectionTrack } from "@/components/motion/HorizontalCollectionTrack";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Collections & Process — VYBEX Studio",
  description:
    "Swipe through VYBEX streetwear blanks and explore our roll-based DTF printing process.",
};

export default async function CollectionsPage() {
  const [products, business] = await Promise.all([
    prisma.product.findMany({
      where: { active: true },
      orderBy: [{ featured: "desc" }, { createdAt: "asc" }],
      include: { variants: { include: { color: true, fit: true, size: true } } },
    }),
    prisma.businessSetting.findUnique({ where: { id: "default" } }),
  ]);

  const symbol = business?.currencySymbol ?? "₹";
  const code = business?.currencyCode ?? "INR";

  return (
    <div className="text-vx-ink min-h-screen">
      <h1 className="sr-only">
        VYBEX Streetwear Collections &amp; DTF Printing Process
      </h1>
      {/* Horizontal Collection Showcase */}
      <section className="py-16 vx-bg-home-top border-b border-vx-border">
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

      {/* DTF Studio Process Strip */}
      <section className="py-20 vx-bg-home-steps border-b border-vx-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <ScrollReveal>
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-12">
              <div>
                <div className="font-mono text-[11px] uppercase tracking-[0.22em] text-vx-muted mb-2">
                  02. Roll-Based DTF Engineering
                </div>
                <h2 className="font-display text-3xl sm:text-4xl font-bold text-vx-heading">
                  Precision From 3D Preview to Film Roll
                </h2>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
              {[
                {
                  icon: SlidersHorizontal,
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
                    className="border border-vx-border bg-vx-surface rounded-[var(--vx-radius)] p-6 space-y-3 hover:border-vx-border-strong transition-colors shadow-editorial"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs text-vx-muted">{item.step}</span>
                      <Icon className="w-4 h-4 text-vx-accent" />
                    </div>
                    <h3 className="font-display text-lg font-bold text-vx-heading">
                      {item.title}
                    </h3>
                    <p className="text-xs text-vx-muted leading-relaxed">{item.desc}</p>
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
