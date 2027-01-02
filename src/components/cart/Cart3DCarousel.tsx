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

  const isDarkGarment = item.colorCode === "black";

  return (
    <div className="overflow-hidden rounded-[var(--vx-radius)] border border-vx-border shadow-editorial">
      <div
        className={`relative w-full ${
          compact ? "h-[240px]" : "h-[360px] sm:h-[420px]"
        } ${isDarkGarment ? "vx-stage-black" : "vx-stage-white"}`}
      >
        <Continuous3DStudioStage
          isDark={isDarkGarment}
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
      <div className="flex items-center justify-between gap-3 border-t border-vx-border bg-vx-surface-2 px-4 py-2.5 font-mono text-[11px]">
        <button
          type="button"
          data-no-star-border="true"
          aria-pressed={autoRotate}
          onClick={() => setAutoRotate((on) => !on)}
          className={`inline-flex items-center gap-1.5 rounded-[var(--vx-radius-sm)] border px-3 py-1.5 uppercase tracking-wider transition-colors focus:outline-none focus:ring-2 focus:ring-vx-accent ${
            autoRotate
              ? "border-vx-accent bg-vx-accent text-vx-accent-ink font-bold"
              : "border-vx-border-strong bg-vx-surface text-vx-ink hover:border-vx-heading"
          }`}
        >
          <RotateCw className={`h-3.5 w-3.5 ${autoRotate ? "animate-spin" : ""}`} style={autoRotate ? { animationDuration: "12s" } : undefined} />
          Auto-rotate
        </button>

        <div
          role="group"
          aria-label="Preview side"
          className="inline-flex rounded-[var(--vx-radius-sm)] border border-vx-border-strong bg-vx-surface p-0.5"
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
              data-no-star-border="true"
              aria-pressed={angle === val}
              onClick={() => {
                setAutoRotate(false);
                setAngle(val);
              }}
              className={`rounded-[var(--vx-radius-sm)] px-3.5 py-1 uppercase tracking-wider transition-colors focus:outline-none focus:ring-2 focus:ring-vx-accent ${
                angle === val
                  ? "bg-vx-heading text-vx-bg font-bold"
                  : "text-vx-muted hover:text-vx-heading"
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
      className="mb-8 border border-vx-border bg-vx-surface rounded-[var(--vx-radius)] p-4 sm:p-5 shadow-editorial"
    >
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <div className="min-w-0">
          <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-vx-muted">
            360° Preview · {activeItem.colorCode === "black" ? "BLACK" : "WHITE"} · {activeItem.fitName} · {activeItem.sizeCode}
          </div>
          <h2 className="truncate font-display text-lg font-bold text-vx-heading">
            {activeItem.productName}
          </h2>
        </div>
      </div>

      <Cart3DPreview item={activeItem} />
    </section>
  );
}
