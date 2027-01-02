import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { prisma } from "@/lib/db";
import { ProductCard } from "@/components/ProductCard";
import { ScrollReveal } from "@/components/motion/ScrollReveal";
import { VybexCloset } from "@/components/closet/VybexCloset";
import { CUSTOM_BULK_MIN_SHIRTS } from "@/lib/constants";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Shop — Custom Cotton T-Shirts",
  description: "Browse all VYBEX custom T-shirts. Regular and Oversized fits in Obsidian Black and Off-White. Personalise with front & back DTF printing.",
};

export default async function ShopPage() {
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
    <div className="vx-bg-gallery min-h-screen text-vx-ink">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
      <div className="mb-10 border-b border-vx-border pb-8">
        <div className="font-mono text-xs uppercase tracking-[0.2em] text-vx-muted mb-2">VYBEX Studio</div>
        <h1 className="font-display text-5xl font-bold text-vx-heading">Shop All Tees</h1>
        <p className="mt-3 text-vx-muted max-w-2xl">
          Cotton-based streetwear blanks available in Regular and Oversized fits, Obsidian Black and Off-White Bone. All prices are configurable placeholders — confirmed on WhatsApp before payment.
        </p>
      </div>

      {products.length === 0 ? (
        <div className="text-center py-24 space-y-4">
          <p className="text-vx-muted text-lg">No products in catalog yet.</p>
          <p className="text-sm text-vx-muted font-mono">Run <code>npm run db:seed</code> to populate the product catalog.</p>
        </div>
      ) : (
        <div className="space-y-16">
          <ScrollReveal>
            <VybexCloset
              products={products}
              currencySymbol={symbol}
              currencyCode={code}
            />
          </ScrollReveal>

          <div className="space-y-6">
            <div className="font-mono text-xs uppercase tracking-[0.2em] text-vx-muted">
              Full Lineup
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {products.map((p) => (
                <ProductCard
                  key={p.id}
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
              ))}
            </div>
          </div>
        </div>
      )}

      <div className="mt-16 border border-vx-border-strong bg-vx-surface rounded-[var(--vx-radius)] text-vx-ink p-8 flex flex-col sm:flex-row items-center justify-between gap-6 shadow-editorial">
        <div>
          <div className="font-mono text-xs uppercase tracking-[0.2em] text-vx-accent mb-1">Need More Pieces?</div>
          <h2 className="font-display text-2xl font-bold text-vx-heading">Bulk &amp; Team Orders Available</h2>
          <p className="text-sm text-vx-muted mt-1">{CUSTOM_BULK_MIN_SHIRTS}+ shirts total minimum for custom bulk orders across mixed colours and sizes.</p>
        </div>
        <Link href="/bulk-orders" className="inline-flex items-center gap-2 bg-vx-accent text-vx-accent-ink px-6 py-3 font-mono text-xs font-bold uppercase tracking-wider hover:opacity-90 transition-opacity rounded-[var(--vx-radius)] shrink-0">
          Bulk Orders <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>
      </div>
    </div>
  );
}
