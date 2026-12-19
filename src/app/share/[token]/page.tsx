import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/lib/db";
import { SharedPreviewClient } from "@/components/share/SharedPreviewClient";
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
      <div className="min-h-[65vh] bg-[#26364B] flex flex-col items-center justify-center px-4 text-center space-y-4">
        <h1 className="font-display text-3xl font-bold text-[#101827]">
          Shared Preview Unavailable
        </h1>
        <p className="text-sm text-[#101827] max-w-md">
          This design link is either private or no longer shared by its creator.
        </p>
        <Link
          href="/"
          className="px-6 py-3 rounded-xl bg-[#101827] text-[#26364B] font-mono text-xs uppercase font-bold"
        >
          Enter VYBEX Wardrobe
        </Link>
      </div>
    );
  }

  return (
    <SharedPreviewClient
      name={design.name}
      colorCode={design.colorCode}
      sizeCode={design.sizeCode}
      activeVersionNum={design.activeVersionNum}
      productSlug={design.productSlug}
      customConfig={JSON.parse(design.customConfigJson) as TShirtCustomConfig}
    />
  );
}
