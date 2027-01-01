import type { Metadata } from "next";
import Link from "next/link";
import { CUSTOM_BULK_MIN_SHIRTS } from "@/lib/constants";
import { StudioSectionRenderer } from "@/components/studio/StudioSectionRenderer";
import { getPublishedWebsiteConfig } from "@/lib/website-studio-store";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const published = await getPublishedWebsiteConfig().catch(() => null);
  const seo = published?.config.pages.faq.seo;
  return {
    title: seo?.metaTitle || "FAQ — Custom DTF Printing Questions",
    description:
      seo?.metaDescription ||
      "Common questions about VYBEX DTF roll printing, artwork requirements, sizing, ordering, and delivery.",
    robots: seo?.noIndex ? { index: false, follow: false } : undefined,
  };
}

export default async function FaqPage() {
  const published = await getPublishedWebsiteConfig().catch(() => null);
  const sections = published?.config.pages.faq.sections ?? [];
  const ds = published?.config.designSystem;

  return (
    <div className="py-10 space-y-10">
      <StudioSectionRenderer
        sections={sections}
        buttonVariant={ds?.buttonVariant}
        cardRadiusPx={ds?.cardRadiusPx}
        maxPageWidth={ds?.maxPageWidth}
      />

      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="border border-vx-divider p-6 bg-vx-surface-elevated text-vx-text space-y-3">
          <h2 className="font-display text-xl font-bold text-vx-heading">
            Still have questions?
          </h2>
          <p className="text-sm text-vx-muted">
            Open a tracked support request in our Support Centre or send a direct studio enquiry.
            Custom bulk orders require a minimum of {CUSTOM_BULK_MIN_SHIRTS} shirts total across mixed colours and sizes.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/support"
              className="inline-flex items-center gap-2 bg-vx-accent text-vx-accent-ink px-4 py-2 font-mono text-xs font-bold uppercase tracking-wider hover:opacity-90 transition-opacity"
            >
              Open Support Centre
            </Link>
            <Link
              href="/contact"
              className="inline-flex items-center gap-2 border border-vx-input-border px-4 py-2 font-mono text-xs uppercase tracking-wider text-vx-text hover:bg-vx-surface transition-colors"
            >
              Contact the Studio
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
