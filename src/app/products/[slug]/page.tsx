import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@/lib/db";
import { ProductDetailClient } from "@/components/ProductDetailClient";
import { PlaceholderNotice } from "@/components/PlaceholderNotice";
import { ProductReviewsSection } from "@/components/reviews/ProductReviewsSection";
import { getCustomerSession } from "@/lib/customer-auth";
import { getProductReviewsPublic } from "@/lib/customer-experience-store";
import { getSiteUrl } from "@/lib/env";

export async function generateStaticParams() {
  const products = await prisma.product.findMany({ where: { active: true }, select: { slug: true } });
  return products.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const product = await prisma.product.findUnique({ where: { slug }, select: { name: true, subtitle: true } });
  if (!product) return {};
  return {
    title: product.name,
    description: product.subtitle,
    openGraph: { url: `${getSiteUrl()}/products/${slug}`, title: `${product.name} | VYBEX` },
  } satisfies Metadata;
}

export default async function ProductDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [product, business] = await Promise.all([
    prisma.product.findUnique({
      where: { slug, active: true },
      include: {
        variants: {
          include: { color: true, fit: true, size: true },
          orderBy: { sku: "asc" },
        },
      },
    }),
    prisma.businessSetting.findUnique({ where: { id: "default" } }),
  ]);

  if (!product) notFound();

  const [measurements, session] = await Promise.all([
    prisma.sizeMeasurement.findMany({
      where: { fitId: { in: [...new Set(product.variants.map((v) => v.fitId))] } },
      include: { fit: true, size: true },
    }),
    getCustomerSession(),
  ]);

  const reviewData = await getProductReviewsPublic({
    productId: product.id,
    viewerCustomerId: session?.sub ?? null,
  });

  const productSchema: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: product.subtitle,
    brand: { "@type": "Brand", name: "VYBEX" },
  };
  if (reviewData.summary.totalCount > 0 && reviewData.summary.averageRating !== null) {
    productSchema.aggregateRating = {
      "@type": "AggregateRating",
      ratingValue: reviewData.summary.averageRating,
      reviewCount: reviewData.summary.totalCount,
    };
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <Link href="/shop" className="inline-flex items-center gap-1.5 font-mono text-xs uppercase tracking-wider text-ash hover:text-obsidian mb-8">
        <ArrowLeft className="w-3.5 h-3.5" /> Back to Shop
      </Link>

      {product.fabricIsPlaceholder && (
        <div className="mb-6">
          <PlaceholderNotice
            description="Fabric weight (GSM), cotton composition, and garment measurements are placeholder values. Final specs confirmed via WhatsApp."
          />
        </div>
      )}

      <ProductDetailClient
        product={product}
        measurements={measurements.map((m) => ({
          id: m.id,
          fitId: m.fitId,
          sizeId: m.sizeId,
          chestCm: m.chestCm,
          lengthCm: m.lengthCm,
          shoulderCm: m.shoulderCm,
          sleeveCm: m.sleeveCm,
          isPlaceholder: m.isPlaceholder,
        }))}
        currencySymbol={business?.currencySymbol ?? "₹"}
        currencyCode={business?.currencyCode ?? "INR"}
      />

      <ProductReviewsSection
        productSlug={product.slug}
        productName={product.name}
        initialAuthenticated={Boolean(session)}
      />

      {/* JSON-LD Product Schema (AggregateRating included only when genuine reviews exist) */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(productSchema).replace(/</g, "\\u003c"),
        }}
      />
    </div>
  );
}
