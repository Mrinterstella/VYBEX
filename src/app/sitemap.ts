import type { MetadataRoute } from "next";
import { prisma } from "@/lib/db";
import { getSiteUrl } from "@/lib/env";

const STATIC_ROUTES = [
  "",
  "/shop",
  "/products",
  "/customizer",
  "/size-guide",
  "/showroom",
  "/collections",
  "/faq",
  "/bulk-orders",
  "/about",
  "/contact",
  "/track-order",
  "/privacy-policy",
  "/terms",
  "/refund-policy",
  "/shipping-policy",
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = getSiteUrl();
  const now = new Date();

  const entries: MetadataRoute.Sitemap = STATIC_ROUTES.map((route) => ({
    url: `${baseUrl}${route}`,
    lastModified: now,
    changeFrequency: route === "" || route === "/shop" ? "weekly" : "monthly",
    priority: route === "" ? 1 : route === "/shop" || route === "/customizer" ? 0.9 : 0.7,
  }));

  try {
    const products = await prisma.product.findMany({
      where: { active: true },
      select: { slug: true, updatedAt: true },
    });
    for (const p of products) {
      entries.push({
        url: `${baseUrl}/products/${p.slug}`,
        lastModified: p.updatedAt,
        changeFrequency: "weekly",
        priority: 0.85,
      });
    }
  } catch {
    // Database may not be migrated yet during static build; static routes still emit cleanly.
  }

  return entries;
}
