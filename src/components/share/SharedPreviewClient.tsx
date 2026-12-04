"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { RotateCw, Sparkles } from "lucide-react";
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
  const [visualMode, setVisualMode] = useState<"realistic" | "hologram">("realistic");

  const isDark = String(colorCode).toLowerCase().includes("b");
  const normFit = String(fitCode).toLowerCase().includes("over") ? "oversized" : "regular";
  const layers = useMemo(() => extractLayersFromConfig(customConfig), [customConfig]);

  return (
    <div className="min-h-screen bg-[#FAF6F0] text-[#2A190E] py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl mx-auto bg-white border border-[#DFD2C0] rounded-3xl shadow-xl p-6 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#EFE5D5] pb-4">
          <div>
            <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#7D5B3E]">
              Shared VYBEX Studio Design · v{activeVersionNum}
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#2A190E]">
              {name}
            </h1>
            <p className="font-mono text-xs text-[#6B4A33] mt-1 uppercase">
              {isDark ? "Pure Black" : "Pure White"} · {normFit} Fit · Size {sizeCode}
            </p>
          </div>

          <Link
            href={`/customizer?product=${encodeURIComponent(productSlug)}&color=${isDark ? "black" : "white"}&fit=${normFit}&size=${encodeURIComponent(sizeCode)}`}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#2A190E] text-[#FAF6F0] font-mono text-xs uppercase font-bold hover:bg-[#4A2E1B]"
          >
            <Sparkles className="w-4 h-4 text-[#D4B483]" />
            Create Your Own in 3D Studio
          </Link>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] uppercase">
          <div className="flex gap-1.5">
            {(
              [
                ["front", "Front"],
                ["right", "R Sleeve"],
                ["back", "Back"],
                ["left", "L Sleeve"],
              ] as const
            ).map(([a, lbl]) => (
              <button
                key={a}
                type="button"
                onClick={() => setAngle(a)}
                className={`px-3 py-1.5 rounded-lg border ${
                  angle === a
                    ? "bg-[#2A190E] text-[#FAF6F0] border-[#2A190E]"
                    : "bg-[#FAF6F0] text-[#2A190E] border-[#CBB89E]"
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() =>
              setVisualMode((m) => (m === "realistic" ? "hologram" : "realistic"))
            }
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#2A190E]"
          >
            <RotateCw className="w-3 h-3" /> View: {visualMode}
          </button>
        </div>

        <div
          className={`h-[440px] rounded-2xl border ${
            visualMode === "hologram"
              ? "bg-charcoal border-emerald-500/50"
              : "bg-gradient-to-b from-[#FAF5EC] to-[#EADCC7] border-[#D4C2A9]"
          }`}
        >
          <Continuous3DStudioStage
            isDark={isDark}
            fitCode={normFit}
            visualMode={visualMode}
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
