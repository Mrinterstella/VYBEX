import { Suspense } from "react";
import type { Metadata } from "next";
import CustomizerCanvas from "@/components/CustomizerCanvas";

export const metadata: Metadata = {
  title: "Interactive T-Shirt Customizer",
  description:
    "Design your custom VYBEX T-shirt with front and back artwork, live DTF DPI inspection, custom text, and Regular or Oversized fit selection.",
};

interface PageProps {
  searchParams: Promise<{
    product?: string;
    color?: string;
    fit?: string;
    size?: string;
  }>;
}

export default async function CustomizerPage({ searchParams }: PageProps) {
  const params = await searchParams;

  return (
    <Suspense
      fallback={
        <div className="min-h-[70vh] bg-off-white flex items-center justify-center">
          <div className="w-10 h-10 border-2 border-obsidian border-t-acid-lime rounded-full animate-spin" />
        </div>
      }
    >
      <CustomizerCanvas
        initialProductSlug={params.product}
        initialColorCode={params.color}
        initialFitCode={params.fit}
        initialSizeCode={params.size}
      />
    </Suspense>
  );
}
