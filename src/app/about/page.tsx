import type { Metadata } from "next";
import { StudioSectionRenderer } from "@/components/studio/StudioSectionRenderer";
import { getPublishedWebsiteConfig } from "@/lib/website-studio-store";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const published = await getPublishedWebsiteConfig().catch(() => null);
  const seo = published?.config.pages.about.seo;
  return {
    title: seo?.metaTitle || "About VYBEX — Premium Custom Streetwear Studio",
    description:
      seo?.metaDescription ||
      "VYBEX is a custom streetwear and roll-based DTF T-shirt printing studio. Learn about our brand, production process, and values.",
    robots: seo?.noIndex ? { index: false, follow: false } : undefined,
  };
}

export default async function AboutPage() {
  const published = await getPublishedWebsiteConfig().catch(() => null);
  const sections = published?.config.pages.about.sections ?? [];
  const ds = published?.config.designSystem;

  if (sections.length > 0) {
    return (
      <div className="min-h-[60vh]">
        <StudioSectionRenderer
          sections={sections}
          buttonVariant={ds?.buttonVariant}
          cardRadiusPx={ds?.cardRadiusPx}
          maxPageWidth={ds?.maxPageWidth}
        />
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-6">
      <h1 className="font-display text-4xl font-bold text-vx-heading">About VYBEX</h1>
      <p className="text-vx-muted leading-relaxed">
        Premium custom streetwear and roll-based DTF T-shirt printing studio.
      </p>
    </div>
  );
}
