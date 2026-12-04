"use client";

import React, { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, RotateCw } from "lucide-react";
import type { CartItemView } from "@/components/CartProvider";
import { RealisticTeeStudio } from "@/components/garment/RealisticTeeStudio";
import { Continuous3DStudioStage } from "@/components/three/Continuous3DStudioStage";
import type { GarmentAnglePreset } from "@/components/three/Continuous3DStudioGarment";
import { extractLayersFromConfig } from "@/lib/studio-layers";
import { formatMoney } from "@/lib/pricing";

/**
 * Horizontal 3D Perspective Shopping Bag Carousel with full 360° interactive inspection
 * on the active centered item so customers can double-check front, back, and sleeves.
 */
export function Cart3DCarousel({
  items,
  currencySymbol,
  currencyCode,
}: {
  items: CartItemView[];
  currencySymbol: string;
  currencyCode: string;
}) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [inspectAngle, setInspectAngle] = useState<GarmentAnglePreset>("front");
  const [resetSignal, setResetSignal] = useState(0);

  const safeIdx = Math.min(activeIndex, Math.max(0, items.length - 1));
  const activeItem = items[safeIdx] ?? null;

  const activeLayers = useMemo(
    () => (activeItem ? extractLayersFromConfig(activeItem.customConfig) : []),
    [activeItem]
  );

  if (items.length === 0 || !activeItem) return null;

  return (
    <section
      aria-label="3D Shopping Bag Carousel"
      className="relative bg-pearl-studio border border-border-light p-6 sm:p-8 overflow-hidden mb-8 shadow-chrome"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <div className="font-mono text-[10px] uppercase tracking-[0.22em] text-steel flex items-center gap-1.5">
            <RotateCw className="w-3 h-3 text-obsidian" />
            VYBEX 3D Shopping Bag · 360° Double-Check
          </div>
          <h2 className="font-display text-xl font-bold text-obsidian">
            Inspect Garment ({safeIdx + 1} / {items.length})
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* 360° Quick View Angle Pills for the active bag item */}
          <div className="flex border border-border-light bg-white font-mono text-[10px]">
            {(
              [
                ["front", "Front 0°"],
                ["right", "R Sleeve 90°"],
                ["back", "Back 180°"],
                ["left", "L Sleeve -90°"],
              ] as const
            ).map(([angle, label]) => (
              <button
                key={angle}
                type="button"
                onClick={() => {
                  setInspectAngle(angle);
                  setResetSignal((n) => n + 1);
                }}
                className={`px-2.5 py-1.5 uppercase transition-colors ${
                  inspectAngle === angle
                    ? "bg-obsidian text-pearl font-bold"
                    : "text-ash hover:text-obsidian"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {items.length > 1 && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() =>
                  setActiveIndex((i) => (i - 1 + items.length) % items.length)
                }
                aria-label="Previous bag item"
                className="p-2 border border-border-light bg-white hover:border-obsidian text-obsidian"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setActiveIndex((i) => (i + 1) % items.length)}
                aria-label="Next bag item"
                className="p-2 border border-border-light bg-white hover:border-obsidian text-obsidian"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* 3D Perspective Carousel Stage */}
      <div
        className="relative h-80 sm:h-96 flex items-center justify-center"
        style={{ perspective: "1200px" }}
      >
        {items.map((item, idx) => {
          const offset = idx - safeIdx;
          const isCenter = offset === 0;
          const isDark = item.colorCode === "black";

          if (Math.abs(offset) > 2) return null;

          const translateX = offset * 240;
          const translateZ = isCenter ? 0 : -150 - Math.abs(offset) * 40;
          const rotateY = offset === 0 ? 0 : offset < 0 ? 28 : -28;
          const scale = isCenter ? 1 : 0.78;
          const opacity = isCenter ? 1 : 0.55;

          return (
            <div
              key={item.id}
              onClick={() => {
                if (!isCenter) setActiveIndex(idx);
              }}
              className={`absolute w-64 sm:w-72 transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                isCenter ? "" : "cursor-pointer"
              }`}
              style={{
                zIndex: isCenter ? 30 : 20 - Math.abs(offset),
                opacity,
                transform: `translate3d(${translateX}px, 0, ${translateZ}px) rotateY(${rotateY}deg) scale(${scale})`,
              }}
            >
              <div className="bg-white border border-border-light p-3 shadow-pearl">
                <div className="h-56 bg-pearl-studio border border-border-light relative">
                  {isCenter ? (
                    <Continuous3DStudioStage
                      isDark={isDark}
                      fitCode={item.fitCode === "oversized" ? "oversized" : "regular"}
                      visualMode="realistic"
                      targetAngle={inspectAngle}
                      zoomScale={1}
                      resetSignal={resetSignal}
                      layers={activeLayers}
                      selectedLayerId={null}
                    />
                  ) : (
                    <RealisticTeeStudio
                      isDark={isDark}
                      fitCode={item.fitCode === "oversized" ? "oversized" : "regular"}
                      activeSide="front"
                      visualMode="realistic"
                      frontConfig={item.customConfig.front}
                      backConfig={item.customConfig.back}
                      leftSleeveConfig={item.customConfig.leftSleeve}
                      rightSleeveConfig={item.customConfig.rightSleeve}
                    />
                  )}
                </div>
                <div className="pt-2.5 text-center space-y-0.5">
                  <div className="font-display font-bold text-xs text-obsidian truncate">
                    {item.productName}
                  </div>
                  <div className="font-mono text-[10px] text-ash">
                    {isDark ? "Pure Black" : "Pure White"} · {item.fitName} · {item.sizeCode} · ×
                    {item.quantity}
                  </div>
                  <div className="font-mono text-xs font-bold text-obsidian">
                    {formatMoney(item.lineTotalMinor, currencySymbol, currencyCode)}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <p className="text-center font-mono text-[10px] uppercase tracking-wider text-steel mt-2">
        Drag or swipe the centered garment 360° to double-check front, back &amp; sleeves before checkout
      </p>
    </section>
  );
}
