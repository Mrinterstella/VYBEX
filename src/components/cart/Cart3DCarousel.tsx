"use client";

import React, { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { RotateCw, X } from "lucide-react";
import type { CartItemView } from "@/components/CartProvider";
import { Continuous3DStudioStage } from "@/components/three/Continuous3DStudioStage";
import type { GarmentAnglePreset } from "@/components/three/Continuous3DStudioGarment";
import CardSwap, { Card } from "@/components/cart/CardSwap";
import { extractLayersFromConfig } from "@/lib/studio-layers";
import { formatMoney } from "@/lib/pricing";

export function Cart3DCarousel({
  items,
  currencySymbol,
  currencyCode,
}: {
  items: CartItemView[];
  currencySymbol: string;
  currencyCode: string;
}) {
  const [inspectIndex, setInspectIndex] = useState<number | null>(null);
  const [inspectAngle, setInspectAngle] = useState<GarmentAnglePreset>("front");
  const [resetSignal, setResetSignal] = useState(0);

  const inspectingItem =
    inspectIndex === null ? null : (items[inspectIndex] ?? null);
  const activeLayers = useMemo(
    () =>
      inspectingItem
        ? extractLayersFromConfig(inspectingItem.customConfig)
        : [],
    [inspectingItem]
  );

  useEffect(() => {
    if (!inspectingItem) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setInspectIndex(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [inspectingItem]);

  if (items.length === 0) return null;

  return (
    <>
      <section
        aria-label="Cart item cards"
        className="relative mb-8 overflow-hidden border border-border-light bg-pearl-studio p-5 shadow-chrome sm:p-8"
      >
        <div className="mb-1 text-center font-mono text-[10px] uppercase tracking-[0.22em] text-steel">
          VYBEX Studio Bag · Your Selected Garments
        </div>
        <h2 className="text-center font-display text-xl font-bold text-obsidian">
          Grab a card to inspect your tee
        </h2>
        <p className="mt-1 text-center font-mono text-[10px] uppercase tracking-wider text-steel">
          Drag to shuffle · Select a garment for interactive 360° inspection
        </p>

        <div className="mx-auto mt-3 max-w-[500px]">
          <CardSwap
            width={300}
            height={320}
            cardDistance={46}
            verticalDistance={32}
            depth={100}
            skewAmount={4}
            visibleCards={3}
            autoplay={false}
            draggable
            intro
            theme="light"
            className="cart-card-swap"
            onCardClick={(index: number) => {
              setInspectIndex(index);
              setInspectAngle("front");
              setResetSignal((current) => current + 1);
            }}
          >
            {items.map((item, index) => {
              const isDark = item.colorCode === "black";
              return (
                <Card
                  key={item.id}
                  customClass="cart-item-swap-card"
                  role="button"
                  tabIndex={0}
                  aria-label={`Inspect ${item.productName} in 3D`}
                  onKeyDown={(event: React.KeyboardEvent<HTMLDivElement>) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      setInspectIndex(index);
                      setInspectAngle("front");
                      setResetSignal((current) => current + 1);
                    }
                  }}
                >
                  <div className="flex h-full flex-col p-5">
                    <div className="flex items-start justify-between gap-3">
                      <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-steel">
                        Garment {String(index + 1).padStart(2, "0")}
                      </span>
                      <span className="border border-border-light px-2 py-1 font-mono text-[9px] uppercase text-obsidian">
                        ×{item.quantity}
                      </span>
                    </div>

                    <div className="relative flex min-h-0 flex-1 items-center justify-center py-2">
                      {item.frontPreviewDataUrl ? (
                        <Image
                          src={item.frontPreviewDataUrl}
                          alt={`${item.productName} front preview`}
                          fill
                          sizes="300px"
                          unoptimized
                          draggable={false}
                          className="h-full max-h-48 w-full object-contain"
                        />
                      ) : (
                        <svg
                          viewBox="0 0 180 220"
                          aria-hidden="true"
                          className="h-full max-h-48 w-full"
                        >
                          <path
                            d="M66 20 C76 30 104 30 114 20 L138 30 C150 36 160 48 170 76 L148 90 L136 75 L136 198 C136 203 132 207 127 207 L53 207 C48 207 44 203 44 198 L44 75 L32 90 L10 76 C20 48 30 36 42 30 Z"
                            fill={isDark ? "#111114" : "#FFFFFF"}
                            stroke={isDark ? "#3B3B42" : "#A7A7AF"}
                            strokeWidth="2"
                          />
                          <path
                            d="M66 20 C74 39 106 39 114 20"
                            fill="none"
                            stroke={isDark ? "#45454C" : "#D1D1D6"}
                            strokeWidth="2"
                          />
                        </svg>
                      )}
                    </div>

                    <div className="border-t border-border-light pt-3">
                      <div className="truncate font-display text-sm font-bold text-obsidian">
                        {item.productName}
                      </div>
                      <div className="mt-1 flex items-center justify-between gap-2 font-mono text-[10px] text-ash">
                        <span className="truncate">
                          {isDark ? "Pure Black" : "Pure White"} · {item.fitName} · {item.sizeCode}
                        </span>
                        <span className="shrink-0 font-bold text-obsidian">
                          {formatMoney(item.lineTotalMinor, currencySymbol, currencyCode)}
                        </span>
                      </div>
                    </div>
                  </div>
                </Card>
              );
            })}
          </CardSwap>
        </div>
      </section>

      {inspectingItem && (
        <div
          className="fixed inset-0 z-[90] flex items-center justify-center bg-obsidian/60 p-4 backdrop-blur-sm"
          onClick={() => setInspectIndex(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`3D inspection: ${inspectingItem.productName}`}
            className="w-full max-w-3xl border border-border-light bg-pearl shadow-elevated"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-4 border-b border-border-light bg-white px-5 py-4">
              <div className="min-w-0">
                <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-steel">
                  Interactive 360° garment inspection
                </div>
                <h2 className="truncate font-display text-lg font-bold text-obsidian">
                  {inspectingItem.productName}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setInspectIndex(null)}
                aria-label="Close 3D garment inspection"
                className="shrink-0 border border-border-light p-2 text-obsidian hover:border-obsidian"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 px-5 pt-4">
              <span className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-steel">
                <RotateCw className="h-3.5 w-3.5" />
                Drag the shirt to rotate
              </span>
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    ["front", "Front"],
                    ["right", "Right sleeve"],
                    ["back", "Back"],
                    ["left", "Left sleeve"],
                  ] as const
                ).map(([angle, label]) => (
                  <button
                    key={angle}
                    type="button"
                    onClick={() => {
                      setInspectAngle(angle);
                      setResetSignal((current) => current + 1);
                    }}
                    className={`border px-2.5 py-1.5 font-mono text-[10px] uppercase ${
                      inspectAngle === angle
                        ? "border-obsidian bg-obsidian text-pearl"
                        : "border-border-light bg-white text-ash hover:text-obsidian"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="mx-auto h-[min(60vh,480px)] w-full max-w-xl">
              <Continuous3DStudioStage
                isDark={inspectingItem.colorCode === "black"}
                fitCode={inspectingItem.fitCode === "oversized" ? "oversized" : "regular"}
                visualMode="realistic"
                targetAngle={inspectAngle}
                zoomScale={1}
                resetSignal={resetSignal}
                layers={activeLayers}
                selectedLayerId={null}
              />
            </div>

            <div className="border-t border-border-light bg-white px-5 py-3 text-center font-mono text-[10px] uppercase tracking-wider text-steel">
              {inspectingItem.colorName} · {inspectingItem.fitName} · Size {inspectingItem.sizeCode}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
