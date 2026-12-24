import { Suspense } from "react";
import type { Metadata } from "next";
import {
  CustomizerClientLoader,
  CustomizerStudioSkeleton,
} from "@/components/CustomizerClientLoader";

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
    <Suspense fallback={<CustomizerStudioSkeleton />}>
      <CustomizerClientLoader
        initialProductSlug={params.product}
        initialColorCode={params.color}
        initialFitCode={params.fit}
        initialSizeCode={params.size}
      />
    </Suspense>
  );
}
