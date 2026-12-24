import type { Metadata } from "next";
import { prisma } from "@/lib/db";
import { buildPresetCatalog50 } from "@/lib/presetCatalog50";
import { PresetDesignsClient } from "@/components/preset/PresetDesignsClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Preset Designs | VYBEX 50-Tee Studio Collection",
  description:
    "Browse 50 ready-made VYBEX streetwear T-shirts across BLACK and WHITE editions, save to My Wardrobe, share, and launch into Custom.",
};

export default async function PresetDesignsPage({
  searchParams,
}: {
  searchParams?: Promise<{ design?: string }>;
}) {
  const [dbDesigns, featuredProduct, params] = await Promise.all([
    prisma.designAsset.findMany({
      where: { active: true },
      orderBy: [{ featured: "desc" }, { sortOrder: "asc" }],
    }),
    prisma.product.findFirst({
      where: { active: true },
      orderBy: [{ featured: "desc" }, { createdAt: "asc" }],
      select: { slug: true },
    }),
    searchParams ?? Promise.resolve({} as { design?: string }),
  ]);

  const designs = buildPresetCatalog50(dbDesigns, { useApiUrls: true });

  return (
    <PresetDesignsClient
      designs={designs}
      featuredProductSlug={featuredProduct?.slug ?? "vybex-core-tee"}
      initialDesignParam={params.design ?? null}
    />
  );
}
