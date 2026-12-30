import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/lib/db";
import { SharedPreviewClient } from "@/components/share/SharedPreviewClient";
import { getPublicCreatorProfileByCustomerId } from "@/lib/customer-experience-store";
import type { TShirtCustomConfig } from "@/lib/types";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Shared 3D Design | VYBEX Studio",
  description: "Inspect a shared VYBEX custom streetwear creation in interactive 360° 3D.",
};

export default async function ShareDesignPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;

  const design = await prisma.savedDesign.findUnique({
    where: { shareToken: token },
    select: {
      name: true,
      customerId: true,
      shareEnabled: true,
      productSlug: true,
      colorCode: true,
      fitCode: true,
      sizeCode: true,
      customConfigJson: true,
      activeVersionNum: true,
    },
  });

  if (!design || !design.shareEnabled) {
    return (
      <div className="min-h-[65vh] bg-[#FAF6F0] flex flex-col items-center justify-center px-4 text-center space-y-4">
        <h1 className="font-display text-3xl font-bold text-[#2A190E]">
          Shared Preview Unavailable
        </h1>
        <p className="text-sm text-[#5E4534] max-w-md">
          This design link is either private or no longer shared by its creator.
        </p>
        <Link
          href="/"
          className="px-6 py-3 rounded-xl bg-[#2A190E] text-[#FAF6F0] font-mono text-xs uppercase font-bold"
        >
          Enter VYBEX Wardrobe
        </Link>
      </div>
    );
  }

  const creator = await getPublicCreatorProfileByCustomerId(design.customerId);

  return (
    <SharedPreviewClient
      name={design.name}
      colorCode={design.colorCode}
      fitCode={design.fitCode}
      sizeCode={design.sizeCode}
      activeVersionNum={design.activeVersionNum}
      productSlug={design.productSlug}
      customConfig={JSON.parse(design.customConfigJson) as TShirtCustomConfig}
      creator={creator}
    />
  );
}
