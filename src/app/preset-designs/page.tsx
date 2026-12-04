import type { Metadata } from "next";
import { prisma } from "@/lib/db";
import { PresetDesignsClient } from "@/components/preset/PresetDesignsClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Preset Designs | VYBEX Studio Collections",
  description:
    "Browse VYBEX ready-made logo and graphic collections, preview on Black T-shirts, and launch directly into the 3D Customizer.",
};

export default async function PresetDesignsPage() {
  const [designs, featuredProduct] = await Promise.all([
    prisma.designAsset.findMany({
      where: { active: true },
      orderBy: [{ featured: "desc" }, { sortOrder: "asc" }],
    }),
    prisma.product.findFirst({
      where: { active: true },
      orderBy: [{ featured: "desc" }, { createdAt: "asc" }],
      select: { slug: true },
    }),
  ]);

  return (
    <PresetDesignsClient
      designs={designs}
      featuredProductSlug={featuredProduct?.slug ?? "vybex-core-tee"}
    />
  );
}
