import { Suspense } from "react";
import type { Metadata } from "next";
import { CompareDesignsClient } from "@/components/compare/CompareDesignsClient";

export const metadata: Metadata = {
  title: "Compare 3D Designs | VYBEX Studio",
  description:
    "Inspect two saved VYBEX T-shirt builds or version snapshots side-by-side with synchronized 360° 3D rotation.",
};

export default function ComparePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-[60vh] bg-[#26364B] flex items-center justify-center font-mono text-xs uppercase text-[#101827]">
          Loading 3D Comparison Workspace…
        </div>
      }
    >
      <CompareDesignsClient />
    </Suspense>
  );
}
