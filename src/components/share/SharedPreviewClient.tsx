"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Sparkles } from "lucide-react";
import { Continuous3DStudioStage } from "@/components/three/Continuous3DStudioStage";
import type { GarmentAnglePreset } from "@/components/three/Continuous3DStudioGarment";
import { extractLayersFromConfig } from "@/lib/studio-layers";
import type { TShirtCustomConfig } from "@/lib/types";

export function SharedPreviewClient({
  name,
  colorCode,
  fitCode,
  sizeCode,
  activeVersionNum,
  productSlug,
  customConfig,
}: {
  name: string;
  colorCode: string;
  fitCode: string;
  sizeCode: string;
  activeVersionNum: number;
  productSlug: string;
  customConfig: TShirtCustomConfig;
}) {
  const [angle, setAngle] = useState<GarmentAnglePreset>("front");

  const isDark = String(colorCode).toLowerCase().includes("b");
  const normFit = String(fitCode).toLowerCase().includes("over") ? "oversized" : "regular";
  const layers = useMemo(() => extractLayersFromConfig(customConfig), [customConfig]);

  return (
    <div className="min-h-screen vx-bg-gallery text-obsidian py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl mx-auto bg-white border border-border-light rounded-3xl shadow-pearl p-6 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border-light pb-4">
          <div>
            <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-steel">
              Shared VYBEX Studio Design · v{activeVersionNum}
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-obsidian">
              {name}
            </h1>
            <p className="font-mono text-xs text-ash mt-1 uppercase">
              {isDark ? "BLACK" : "WHITE"} · {normFit} Fit · Size {sizeCode}
            </p>
          </div>

          <Link
            href={`/customizer?product=${encodeURIComponent(productSlug)}&color=${isDark ? "black" : "white"}&fit=${normFit}&size=${encodeURIComponent(sizeCode)}`}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-obsidian text-pearl font-mono text-xs uppercase font-bold hover:bg-charcoal"
          >
            <Sparkles className="w-4 h-4 text-acid-lime" />
            Create Your Own in 3D Studio
          </Link>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] uppercase">
          <div className="flex gap-1.5">
            {(
              [
                ["front", "Front"],
                ["back", "Back"],
              ] as const
            ).map(([a, lbl]) => (
              <button
                key={a}
                type="button"
                onClick={() => setAngle(a)}
                className={`px-3 py-1.5 rounded-lg border ${
                  angle === a
                    ? "bg-obsidian text-pearl border-obsidian"
                    : "bg-[#F4F5F7] text-obsidian border-border-light"
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
        </div>

        <div
          className={`h-[440px] rounded-2xl border overflow-hidden ${
            isDark ? "vx-stage-black border-[#E4E4C7]" : "vx-stage-white border-[#1E3A6D]"
          }`}
        >
          <Continuous3DStudioStage
            isDark={isDark}
            fitCode={normFit}
            visualMode="realistic"
            targetAngle={angle}
            zoomScale={1}
            resetSignal={0}
            layers={layers}
            selectedLayerId={null}
          />
        </div>
      </div>
    </div>
  );
}
