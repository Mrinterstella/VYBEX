import type { Metadata } from "next";
import { prisma } from "@/lib/db";
import { VybexCloset } from "@/components/closet/VybexCloset";
import { WoodenWardrobeEntrance } from "@/components/wardrobe/WoodenWardrobeEntrance";
import Shuffle from "@/components/ui/Shuffle";
import { getSiteUrl } from "@/lib/env";
import { StudioSectionRenderer } from "@/components/studio/StudioSectionRenderer";
import { getPublishedWebsiteConfig } from "@/lib/website-studio-store";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const published = await getPublishedWebsiteConfig().catch(() => null);
  const seo = published?.config.pages.home.seo;
  const title = seo?.metaTitle || "VYBEX — Interactive Wardrobe & 3D Custom Streetwear Studio";
  const description =
    seo?.metaDescription ||
    "Browse BLACK and WHITE tees in the VYBEX wardrobe closet, customize across front and back in 3D, and save builds in My Closet.";
  return {
    title,
    description,
    robots: seo?.noIndex ? { index: false, follow: false } : undefined,
    openGraph: {
      url: getSiteUrl(),
      title,
      description,
    },
  };
}

const USAGE_STEPS = [
  { num: "01", text: "Pick colour and size of shirt" },
  { num: "02", text: "Drag and adjust the sticker" },
  { num: "03", text: "Custom sticker if needed" },
  { num: "04", text: "Place order" },
];

export default async function HomePage() {
  const [products, business, publishedStudio] = await Promise.all([
    prisma.product.findMany({
      where: { active: true },
      orderBy: [{ featured: "desc" }, { createdAt: "asc" }],
      include: { variants: { include: { color: true, fit: true, size: true } } },
    }),
    prisma.businessSetting.findUnique({ where: { id: "default" } }),
    getPublishedWebsiteConfig().catch(() => null),
  ]);
  const homeSections = publishedStudio?.config.pages.home.sections ?? [];
  const ds = publishedStudio?.config.designSystem;

  const symbol = business?.currencySymbol ?? "₹";
  const code = business?.currencyCode ?? "INR";

  return (
    <div className="min-h-screen text-vx-text">
      <h1 className="sr-only">
        VYBEX — Interactive Wardrobe &amp; 3D Custom Streetwear Studio
      </h1>
      <WoodenWardrobeEntrance />

      {/* 1. Interactive Closet Section */}
      <section className="pt-8 pb-14 vx-bg-home-top border-b border-vx-divider">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <VybexCloset
            products={products}
            currencySymbol={symbol}
            currencyCode={code}
          />
        </div>
      </section>

      {/* 2. How to Use VYBEX — Stacked Vertical Shuffle Text Only (Left-Aligned) */}
      <section className="py-14 vx-bg-home-steps">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6 text-left">
          <div>
            <Shuffle
              text="How to use VYBEX"
              tag="h2"
              textAlign="left"
              className="font-display text-3xl sm:text-4xl font-bold tracking-tight"
              color="var(--vx-heading)"
              accentColor="var(--vx-accent-secondary, var(--vx-accent))"
              shuffleDirection="right"
              duration={0.4}
              stagger={0.025}
              threshold={0}
              rootMargin="0px"
              triggerOnce={false}
              triggerOnHover
            />
          </div>

          <div className="flex flex-col items-start gap-4">
            {USAGE_STEPS.map((item) => (
              <div key={item.num} className="flex items-center gap-3">
                <span className="font-mono text-xs font-bold text-vx-muted">
                  {item.num}
                </span>
                <Shuffle
                  text={item.text}
                  tag="p"
                  textAlign="left"
                  className="font-display text-lg sm:text-xl font-medium leading-snug"
                  color="var(--vx-text)"
                  accentColor="var(--vx-accent-secondary, var(--vx-accent))"
                  shuffleDirection="up"
                  duration={0.35}
                  stagger={0.02}
                  threshold={0}
                  rootMargin="0px"
                  triggerOnce
                  triggerOnHover
                />
              </div>
            ))}
          </div>
        </div>
      </section>

      {homeSections.length > 0 ? (
        <StudioSectionRenderer
          sections={homeSections}
          buttonVariant={ds?.buttonVariant}
          cardRadiusPx={ds?.cardRadiusPx}
          maxPageWidth={ds?.maxPageWidth}
        />
      ) : null}
    </div>
  );
}
