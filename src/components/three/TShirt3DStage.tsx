"use client";

import dynamic from "next/dynamic";
import type { ThreeTShirtViewerProps } from "@/components/three/ThreeTShirtViewer";

const ThreeTShirtViewer = dynamic(
  () => import("@/components/three/ThreeTShirtViewer"),
  {
    ssr: false,
    loading: () => (
      <div className="w-full h-full flex flex-col items-center justify-center gap-3">
        <div className="w-9 h-9 border-2 border-obsidian border-t-transparent rounded-full animate-spin" />
        <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-steel">
          Initializing 3D Garment
        </span>
      </div>
    ),
  }
);

export function TShirt3DStage(props: ThreeTShirtViewerProps) {
  return <ThreeTShirtViewer {...props} />;
}
