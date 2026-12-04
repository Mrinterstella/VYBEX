"use client";

import dynamic from "next/dynamic";
import type { Continuous3DStudioGarmentProps } from "@/components/three/Continuous3DStudioGarment";

const Continuous3DStudioGarment = dynamic(
  () =>
    import("@/components/three/Continuous3DStudioGarment").then(
      (m) => m.Continuous3DStudioGarment
    ),
  {
    ssr: false,
    loading: () => (
      <div className="w-full h-full flex flex-col items-center justify-center gap-3">
        <div className="w-9 h-9 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" />
        <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-steel">
          Loading 3D Garment Studio…
        </span>
      </div>
    ),
  }
);

export function Continuous3DStudioStage(props: Continuous3DStudioGarmentProps) {
  return <Continuous3DStudioGarment {...props} />;
}
