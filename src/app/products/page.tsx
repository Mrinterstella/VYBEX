import type { Metadata } from "next";
import { prisma } from "@/lib/db";
import { ProductCard } from "@/components/ProductCard";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Product Catalog",
  description: "Full VYBEX product catalog — custom Regular and Oversized cotton tees with front & back DTF roll printing.",
};

export default async function ProductsPage() {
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
    <div className="vx-bg-archive min-h-screen">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="mb-10 border-b border-border-light pb-6">
          <div className="font-mono text-xs uppercase tracking-[0.2em] text-ash mb-2">Full Catalog</div>
          <h1 className="font-display text-5xl font-bold text-obsidian">All Products</h1>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {products.map((p) => (
            <ProductCard key={p.id} slug={p.slug} name={p.name} subtitle={p.subtitle}
              category={p.category} basePriceMinor={p.basePriceMinor}
              priceIsPlaceholder={p.priceIsPlaceholder} fabricGsmLabel={p.fabricGsmLabel}
              fabricIsPlaceholder={p.fabricIsPlaceholder}
              currencySymbol={symbol} currencyCode={code} featured={p.featured} />
          ))}
        </div>
      </div>
    </div>
  );
}
