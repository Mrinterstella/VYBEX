"use client";

import React, { useMemo, useState } from "react";
import { RotateCw } from "lucide-react";
import type { CartItemView } from "@/components/CartProvider";
import { Continuous3DStudioStage } from "@/components/three/Continuous3DStudioStage";
import type { GarmentAnglePreset } from "@/components/three/Continuous3DStudioGarment";
import { extractLayersFromConfig } from "@/lib/studio-layers";

/**
 * Shared read-only 3D cart preview.
 * Uses the exact same 3D tee component as the editor (editable = false) with
 * ONE single WebGL canvas and EXACTLY two controls: Auto-rotate and Front/Back.
 */
export function Cart3DPreview({
  item,
  compact = false,
}: {
  item: CartItemView;
  compact?: boolean;
}) {
  const [angle, setAngle] = useState<GarmentAnglePreset>("front");
  const [autoRotate, setAutoRotate] = useState(true);

  const layers = useMemo(
    () => extractLayersFromConfig(item.customConfig),
    [item.customConfig]
  );
  const fallbackThumb = item.thumbnailDataUrl || item.frontPreviewDataUrl || null;

  return (
    <div className="overflow-hidden border border-white/10 bg-gradient-to-b from-[#13161C] to-[#1B1F28] shadow-pearl">
      <div
        className={`relative w-full ${
          compact ? "h-[240px]" : "h-[360px] sm:h-[420px]"
        }`}
      >
        <Continuous3DStudioStage
          isDark={item.colorCode === "black"}
          fitCode={item.fitCode === "oversized" ? "oversized" : "regular"}
          visualMode="realistic"
          targetAngle={angle}
          layers={layers}
          editable={false}
          autoRotate={autoRotate}
          fallbackThumbnailUrl={fallbackThumb}
        />
      </div>

      {/* EXACTLY 2 controls: Auto-rotate toggle + Front/Back segmented control */}
      <div className="flex items-center justify-between gap-3 border-t border-white/10 bg-[#181B22] px-4 py-2.5 font-mono text-[11px]">
        <button
          type="button"
          aria-pressed={autoRotate}
          onClick={() => setAutoRotate((on) => !on)}
          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 uppercase tracking-wider transition-colors focus:outline-none focus:ring-2 focus:ring-[#7FD1C2]/60 ${
            autoRotate
              ? "border-[#7FD1C2] bg-[#7FD1C2] text-[#0C0F14] font-bold"
              : "border-white/20 bg-transparent text-zinc-200 hover:border-white/40"
          }`}
        >
          <RotateCw className={`h-3.5 w-3.5 ${autoRotate ? "animate-spin" : ""}`} style={autoRotate ? { animationDuration: "12s" } : undefined} />
          Auto-rotate
        </button>

        <div
          role="group"
          aria-label="Preview side"
          className="inline-flex rounded-full border border-white/20 bg-[#101319] p-0.5"
        >
          {(
            [
              ["front", "Front"],
              ["back", "Back"],
            ] as const
          ).map(([val, label]) => (
            <button
              key={val}
              type="button"
              aria-pressed={angle === val}
              onClick={() => {
                setAutoRotate(false);
                setAngle(val);
              }}
              className={`rounded-full px-3.5 py-1 uppercase tracking-wider transition-colors focus:outline-none focus:ring-2 focus:ring-[#7FD1C2]/60 ${
                angle === val
                  ? "bg-white text-[#0C0F14] font-bold"
                  : "text-zinc-300 hover:text-white"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

export function Cart3DCarousel({
  items,
  selectedItemId,
}: {
  items: CartItemView[];
  selectedItemId?: string | null;
  currencySymbol?: string;
  currencyCode?: string;
}) {
  const activeItem =
    items.find((it) => it.id === selectedItemId) ?? items[0] ?? null;

  if (!activeItem) return null;

  return (
    <section
      aria-label="Interactive 3D garment preview"
      className="mb-8 border border-border-light bg-white p-4 sm:p-5 shadow-chrome"
    >
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <div className="min-w-0">
          <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-steel">
            360° Preview · {activeItem.colorCode === "black" ? "BLACK" : "WHITE"} · {activeItem.fitName} · {activeItem.sizeCode}
          </div>
          <h2 className="truncate font-display text-lg font-bold text-obsidian">
            {activeItem.productName}
          </h2>
        </div>
      </div>

      <Cart3DPreview item={activeItem} />
    </section>
  );
}
