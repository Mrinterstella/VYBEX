import type { Metadata } from "next";
import { prisma } from "@/lib/db";
import { VybexCloset } from "@/components/closet/VybexCloset";
import { WoodenWardrobeEntrance } from "@/components/wardrobe/WoodenWardrobeEntrance";
import Shuffle from "@/components/ui/Shuffle";
import { getSiteUrl } from "@/lib/env";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "VYBEX — Interactive Wardrobe & 3D Custom Streetwear Studio",
  description:
    "Browse BLACK and WHITE tees in the VYBEX wardrobe closet, customize across front and back in 3D, and save builds in My Closet.",
  openGraph: {
    url: getSiteUrl(),
    title: "VYBEX — Wardrobe Boutique & 3D Custom Streetwear Studio",
    description:
      "Front and back DTF printing on Regular and Oversized BLACK & WHITE tees with real-time 3D inspection.",
  },
};

const USAGE_STEPS = [
  { num: "01", text: "Pick colour and size of shirt" },
  { num: "02", text: "Drag and adjust the sticker" },
  { num: "03", text: "Custom sticker if needed" },
  { num: "04", text: "Place order" },
];

export default async function HomePage() {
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
    <div className="min-h-screen text-[#111318]">
      <h1 className="sr-only">
        VYBEX — Interactive Wardrobe &amp; 3D Custom Streetwear Studio
      </h1>
      <WoodenWardrobeEntrance />

      {/* 1. Interactive Closet Section */}
      <section className="pt-8 pb-14 vx-bg-home-top border-b border-[#E1E3E6]">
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
              color="#12343B"
              accentColor="#2E7278"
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
                <span className="font-mono text-xs font-bold text-[#1F2937]">
                  {item.num}
                </span>
                <Shuffle
                  text={item.text}
                  tag="p"
                  textAlign="left"
                  className="font-display text-lg sm:text-xl font-medium leading-snug"
                  color="#111827"
                  accentColor="#2E7278"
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
    </div>
  );
}
