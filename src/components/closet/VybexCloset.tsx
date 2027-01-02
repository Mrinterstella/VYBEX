"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { RotateCw, SlidersHorizontal, X } from "lucide-react";
import { Continuous3DStudioStage } from "@/components/three/Continuous3DStudioStage";
import type { GarmentAnglePreset } from "@/components/three/Continuous3DStudioGarment";
import TechText from "@/components/ui/TechText";

export interface ClosetVariantSummary {
  id: string;
  priceOverrideMinor: number | null;
  inStock: boolean;
  color: { code: string; name: string; hex: string; isDark: boolean };
  fit: { code: string; name: string; priceDeltaMinor: number };
  size: { code: string; name: string };
}

export interface ClosetProductItem {
  id: string;
  slug: string;
  name: string;
  subtitle: string;
  category: string;
  basePriceMinor: number;
  priceIsPlaceholder: boolean;
  fabricGsmLabel: string;
  featured: boolean;
  variants: ClosetVariantSummary[];
}

interface HangingGarmentSlot {
  key: string;
  product: ClosetProductItem;
  colorCode: "black" | "white";
  colorName: string;
  fitCode: "regular" | "oversized";
  fitName: string;
  sizesAvailable: string[];
}

/**
 * Interactive Wooden Wardrobe.
 * Arranges WHITE & BLACK T-shirts in strict alternating order:
 * 1. WHITE -> 2. BLACK -> 3. WHITE -> 4. BLACK.
 * Supports horizontal mouse-wheel browsing (up = right, down = left),
 * mouse dragging, touch swiping, hover lift + parting neighbours, and 3D pop-out inspection.
 */
export function VybexCloset({
  products,
}: {
  products: ClosetProductItem[];
  currencySymbol: string;
  currencyCode: string;
}) {
  const router = useRouter();

  const [colorFilter, setColorFilter] = useState<"all" | "black" | "white">("all");
  const [fitFilter, setFitFilter] = useState<"all" | "regular" | "oversized">("all");
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  // Pop-out 3D product modal state (Black T-Shirts Only)
  const [activeSlot, setActiveSlot] = useState<HangingGarmentSlot | null>(null);
  const [modalColor, setModalColor] = useState<"black" | "white">("black");
  const [modalFit, setModalFit] = useState<"regular" | "oversized">("regular");
  const [modalSize, setModalSize] = useState("M");
  const [modalAngle, setModalAngle] = useState<GarmentAnglePreset>("front");

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setActiveSlot(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Build closet slots strictly matching the selected colourway and fit filters.
  const rackSlots = useMemo(() => {
    const slots: HangingGarmentSlot[] = [];
    const colors: ReadonlyArray<"white" | "black"> =
      colorFilter === "all" ? ["white", "black"] : [colorFilter];
    const colorCounts = { white: 0, black: 0 };

    for (const p of products) {
      for (const fitCode of ["regular", "oversized"] as const) {
        if (fitFilter !== "all" && fitCode !== fitFilter) continue;
        const fitVariants = p.variants.filter((v) => v.fit.code === fitCode);
        if (fitVariants.length === 0) continue;

        for (const colorCode of colors) {
          if (colorFilter !== "all" && colorCode !== colorFilter) continue;
          if (colorCounts[colorCode] >= 4) continue;
          const matching = fitVariants.filter((v) => {
            const code = v.color.code.toLowerCase();
            return colorCode === "white"
              ? code === "white" && !v.color.isDark
              : code === "black" && v.color.isDark;
          });
          if (matching.length === 0) continue;

          const sample = matching[0];
          const sizesAvailable = Array.from(new Set(matching.map((m) => m.size.code)));
          slots.push({
            key: `${p.slug}-${colorCode}-${fitCode}`,
            product: p,
            colorCode,
            colorName: colorCode === "white" ? "WHITE" : "BLACK",
            fitCode,
            fitName: sample.fit.name,
            sizesAvailable,
          });
          colorCounts[colorCode] += 1;
        }
      }
    }

    return slots;
  }, [products, colorFilter, fitFilter]);

  function openGarmentPopup(slot: HangingGarmentSlot) {
    setActiveSlot(slot);
    setModalColor(slot.colorCode);
    setModalFit(slot.fitCode);
    setModalSize(slot.sizesAvailable.includes("M") ? "M" : slot.sizesAvailable[0] ?? "M");
    setModalAngle("front");
  }

  function handleCustomize() {
    if (!activeSlot) return;
    router.push(
      `/customizer?product=${encodeURIComponent(activeSlot.product.slug)}&color=${encodeURIComponent(modalColor)}&fit=${encodeURIComponent(modalFit)}&size=${encodeURIComponent(modalSize)}`
    );
  }

  return (
    <section aria-label="VYBEX Interactive Wooden Wardrobe" className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
        <div>
          <h2
            aria-label="The Wooden Closet"
            className="font-display text-3xl sm:text-4xl font-bold text-[#FF0000]"
          >
            <span className="sr-only">The Wooden Closet</span>
            <span className="block h-14 sm:h-16 w-[min(88vw,420px)]" aria-hidden="true">
              <TechText
                text="The Wooden Closet"
                fontSize={120}
                color="#FF0000"
                accentColor="#3B82F6"
                labels={false}
                guides={false}
                intro="fade"
              />
            </span>
          </h2>
        </div>

        <div className="flex flex-wrap items-end gap-4 overflow-visible">
          <div
            role="radiogroup"
            aria-label="Filter by colour"
            className="flex items-end gap-1 border-b border-vx-divider"
          >
            {(
              [
                { value: "all", label: "All" },
                { value: "white", label: "WHITE" },
                { value: "black", label: "BLACK" },
              ] as const
            ).map((item) => {
              const active = colorFilter === item.value;
              return (
                <button
                  key={item.value}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  data-no-star-border="true"
                  onClick={() => setColorFilter(item.value)}
                  className={`vx-btn vx-shape-tab !min-h-[38px] !px-4 transition-transform ${
                    active
                      ? "!bg-vx-accent !text-vx-accent-ink !border-vx-accent -translate-y-0.5"
                      : "!bg-vx-surface-elevated !text-vx-muted !border-vx-divider hover:!text-vx-heading"
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          <div
            role="radiogroup"
            aria-label="Filter by fit"
            className="flex items-end gap-1 border-b border-vx-divider"
          >
            {(
              [
                { value: "all", label: "All Fits" },
                { value: "regular", label: "Regular" },
                { value: "oversized", label: "Oversized" },
              ] as const
            ).map((item) => {
              const active = fitFilter === item.value;
              return (
                <button
                  key={item.value}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  data-no-star-border="true"
                  onClick={() => setFitFilter(item.value)}
                  className={`vx-btn vx-shape-tab !min-h-[38px] !px-4 transition-transform ${
                    active
                      ? "!bg-vx-accent !text-vx-accent-ink !border-vx-accent -translate-y-0.5"
                      : "!bg-vx-surface-elevated !text-vx-muted !border-vx-divider hover:!text-vx-heading"
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Theme-aware Wardrobe Structure (wood-toned in light, smoked charcoal with gold hairlines in dark) */}
      <div
        className={`relative border-[8px] border-[#593B25] dark:border-[#2C2C3A] bg-[linear-gradient(180deg,#E8DEC9_0%,#F2EBDC_28%,#F8F3E8_76%,#DFD1B8_100%)] dark:bg-[linear-gradient(180deg,#15151C_0%,#1A1A23_40%,#121218_100%)] shadow-[0_24px_50px_rgba(24,21,18,0.18),inset_0_24px_48px_rgba(89,59,37,0.14)] dark:shadow-[0_24px_50px_rgba(0,0,0,0.5),inset_0_24px_48px_rgba(212,180,117,0.06)] transition-opacity duration-150 ${
          activeSlot ? "opacity-45" : "opacity-100"
        }`}
      >
        {/* Top Shelf & Sconce Light */}
        <div className="px-6 pt-3 pb-2 border-b-[4px] border-[#3F2A1A] dark:border-[#D4B475]/40 bg-[linear-gradient(180deg,#4A311F,#362315)] dark:bg-[linear-gradient(180deg,#1E1E28,#14141B)] flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.22em] text-[#F4EFE6] dark:text-[#EFE3C8]">
          <span>VYBEX BOUTIQUE CLOSET</span>
          <span>BLACK · WHITE</span>
        </div>
        <div
          aria-hidden="true"
          className="h-1 w-full bg-gradient-to-r from-[#D4B483]/30 via-[#F4EFE6] to-[#D4B483]/30 dark:from-[#D4B475]/10 dark:via-[#D4B475]/55 dark:to-[#D4B475]/10"
        />

        {/* Chrome Clothing Rail + Responsive Garment Grid */}
        <div
          onMouseLeave={() => setHoveredIdx(null)}
          className="relative px-4 sm:px-10 pt-8 pb-8 overflow-hidden"
        >
          {/* Hanging Rail Bar */}
          <div
            aria-hidden="true"
            className="w-full h-2.5 rounded-full bg-gradient-to-b from-[#FAF8F4] via-[#C9B99B] to-[#7A6247] dark:from-[#EFE3C8] dark:via-[#B89352] dark:to-[#5C4928] border border-[#593B25]/40 dark:border-[#D4B475]/35 shadow-[0_5px_12px_rgba(24,21,18,0.22)]"
          />

          {rackSlots.length === 0 ? (
            <div className="py-16 text-center font-mono text-xs text-vx-text">
              No garments match your filter.
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-4 items-start gap-x-2 gap-y-4 sm:gap-x-4 pt-0">
              {rackSlots.map((slot, idx) => {
                const isDark = slot.colorCode === "black";
                const isOversized = slot.fitCode === "oversized";
                const isHovered = hoveredIdx === idx;
                const isActive = activeSlot?.key === slot.key;

                let shiftX = 0;
                if (hoveredIdx !== null && hoveredIdx !== idx) {
                  shiftX = idx < hoveredIdx ? -12 : 12;
                }

                const shirtFill = isDark ? "#1E1E22" : "#F3F3EE";
                const shirtStroke = isDark ? "#33333A" : "rgba(18,52,59,0.22)";

                return (
                  <button
                    key={slot.key}
                    type="button"
                    data-no-star-border="true"
                    onMouseEnter={() => setHoveredIdx(idx)}
                    onClick={() => openGarmentPopup(slot)}
                    aria-label={`Inspect ${slot.product.name} in ${slot.colorName} ${slot.fitName}`}
                    className="no-pill group relative w-full flex flex-col items-center focus:outline-none transition-transform duration-150 ease-out"
                    style={{
                      zIndex: isHovered || isActive ? 30 : 10 + (idx % 2),
                      transform: isHovered
                        ? "translate3d(0, -14px, 0) scale(1.08)"
                        : isActive
                          ? "translate3d(0, -18px, 0) scale(1.1)"
                          : `translate3d(${shiftX}px, 0, 0) scale(1)`,
                    }}
                  >
                    <svg
                      viewBox="0 0 180 280"
                      className={`w-full max-w-44 sm:max-w-48 h-64 sm:h-72 transition-[filter] duration-150 ${
                        isActive
                          ? "drop-shadow-[0_0_12px_rgba(59,130,246,0.75)]"
                          : isHovered
                            ? "drop-shadow-[0_0_10px_rgba(59,130,246,0.6)] drop-shadow-[0_20px_22px_rgba(18,10,4,0.38)]"
                            : "drop-shadow-[0_10px_14px_rgba(18,10,4,0.24)]"
                      }`}
                    >
                      {/* Chrome Hook + Wood/Gold Hanger */}
                      <path
                        d="M90 0 C90 -4 97 -4 97 3 C97 8 90 10 90 15"
                        fill="none"
                        stroke="#D4D7DF"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                      />
                      <path
                        d="M90 14 L42 38 L138 38 Z"
                        fill="#4A311F"
                        stroke="#2A190E"
                        strokeWidth="2"
                        strokeLinejoin="round"
                      />

                      {/* Hanging T-Shirt Body (solid matte fill, zero gradient ID collisions) */}
                      {isOversized ? (
                        <path
                          d="M64 34 C76 42 104 42 116 34 L142 44 C154 50 164 62 172 90 L148 104 L138 86 L138 250 C138 254 134 257 129 257 L51 257 C46 257 42 254 42 250 L42 86 L32 104 L8 90 C16 62 26 50 38 44 Z"
                          fill={shirtFill}
                          stroke={shirtStroke}
                          strokeWidth="1.2"
                        />
                      ) : (
                        <path
                          d="M66 35 C76 43 104 43 114 35 L136 44 C148 50 156 60 164 84 L142 97 L134 82 L132 248 C132 252 128 255 123 255 L57 255 C52 255 48 252 48 248 L46 82 L38 97 L16 84 C24 60 32 50 44 44 Z"
                          fill={shirtFill}
                          stroke={shirtStroke}
                          strokeWidth="1.2"
                        />
                      )}

                      {/* Neck collar inside */}
                      <path
                        d="M64 34 C74 52 106 52 116 34"
                        fill={isDark ? "#111114" : "#E1E2E0"}
                        stroke={isDark ? "#2C2C33" : "#C9CBC8"}
                        strokeWidth="1.5"
                      />
                    </svg>

                    <div className="bg-vx-surface-elevated/95 text-vx-heading px-3 py-1.5 text-center border border-vx-divider">
                      <div className="font-mono text-[10px] uppercase tracking-wider">
                        {slot.colorName} · {slot.fitCode === "oversized" ? "Oversized" : "Regular"}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Pop-Out 3D Product Modal */}
      {activeSlot && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-xs"
          onClick={() => setActiveSlot(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={activeSlot.product.name}
            className="bg-vx-surface border border-vx-input-border shadow-elevated rounded-[var(--vx-radius-card)] max-w-4xl w-full max-h-[92vh] overflow-y-auto grid grid-cols-1 md:grid-cols-2"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Interactive 3D Front & Back Preview inside Popup */}
            <div
              className={`p-5 flex flex-col justify-between border-b md:border-b-0 md:border-r transition-colors duration-200 ${
                modalColor === "black"
                  ? "vx-stage-black border-[#E4E4C7]"
                  : "vx-stage-white border-[#1E3A6D]"
              }`}
            >
              <div
                className={`flex items-center justify-between font-mono text-[10px] uppercase ${
                  modalColor === "black" ? "text-[#374151]" : "text-slate-300"
                }`}
              >
                <span className="flex items-center gap-1">
                  <RotateCw className="w-3 h-3" /> Drag 360° Preview
                </span>
                <div className="flex gap-1">
                  {(
                    [
                      ["front", "Front"],
                      ["back", "Back"],
                    ] as const
                  ).map(([ang, lbl]) => (
                    <button
                      key={ang}
                      type="button"
                      data-no-star-border="true"
                      onClick={() => setModalAngle(ang)}
                      className={`px-2.5 py-0.5 border transition-colors ${
                        modalAngle === ang
                          ? "border-vx-accent bg-vx-accent text-vx-accent-ink font-bold"
                          : modalColor === "black"
                            ? "border-[#D6D6B8] bg-white/85 text-[#181512] hover:border-[#181512]"
                            : "border-white/30 bg-white/10 text-slate-100 hover:border-white/60"
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>

              <div className="h-72 sm:h-80 w-full my-2">
                <Continuous3DStudioStage
                  key={`${modalColor}-${modalFit}`}
                  isDark={modalColor === "black"}
                  fitCode={modalFit}
                  visualMode="realistic"
                  targetAngle={modalAngle}
                  zoomScale={1}
                  resetSignal={0}
                  layers={[]}
                  selectedLayerId={null}
                />
              </div>

              <div
                className={`font-mono text-[10px] text-center uppercase ${
                  modalColor === "black" ? "text-[#374151]" : "text-slate-300"
                }`}
              >
                {modalColor === "black" ? "BLACK" : "WHITE"} ·{" "}
                {modalFit === "oversized" ? "Oversized" : "Regular"}
              </div>
            </div>

            {/* Product Details */}
            <div className="p-6 sm:p-8 flex flex-col justify-between space-y-5 bg-vx-surface text-vx-text">
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-vx-accent">
                      {activeSlot.product.category}
                    </div>
                    <h3 className="font-display text-2xl font-bold text-vx-heading mt-0.5">
                      {activeSlot.product.name}
                    </h3>
                  </div>
                  <button
                    type="button"
                    data-no-star-border="true"
                    onClick={() => setActiveSlot(null)}
                    aria-label="Close popup"
                    className="no-pill p-2 border border-vx-divider hover:border-vx-heading text-vx-text transition-colors"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <p className="text-xs text-vx-muted leading-relaxed">{activeSlot.product.subtitle}</p>

                <div>
                  <div className="font-mono text-[10px] uppercase text-vx-muted mb-1.5">
                    Colour
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {(["white", "black"] as const).map((c) => (
                      <button
                        key={c}
                        type="button"
                        data-no-star-border="true"
                        onClick={() => setModalColor(c)}
                        className={`py-2 border font-mono text-xs uppercase transition-colors ${
                          modalColor === c
                            ? "border-vx-heading bg-vx-heading text-vx-bg font-bold"
                            : "border-vx-divider bg-vx-surface-elevated text-vx-text hover:border-vx-input-border"
                        }`}
                      >
                        {c === "white" ? "WHITE" : "BLACK"}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="font-mono text-[10px] uppercase text-vx-muted mb-1.5">Fit</div>
                  <div className="grid grid-cols-2 gap-2">
                    {(["regular", "oversized"] as const).map((f) => (
                      <button
                        key={f}
                        type="button"
                        data-no-star-border="true"
                        onClick={() => setModalFit(f)}
                        className={`py-2 border font-mono text-xs uppercase transition-colors ${
                          modalFit === f
                            ? "border-vx-accent bg-vx-accent text-vx-accent-ink font-bold"
                            : "border-vx-divider bg-vx-surface-elevated text-vx-text hover:border-vx-input-border"
                        }`}
                      >
                        {f === "regular" ? "Regular" : "Oversized"}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="font-mono text-[10px] uppercase text-vx-muted mb-1.5">
                    Available Sizes
                  </div>
                  <div className="grid grid-cols-5 gap-1.5">
                    {activeSlot.sizesAvailable.map((s) => (
                      <button
                        key={s}
                        type="button"
                        data-no-star-border="true"
                        onClick={() => setModalSize(s)}
                        className={`py-2 border font-mono text-xs font-bold transition-colors ${
                          modalSize === s
                            ? "border-vx-heading bg-vx-heading text-vx-bg"
                            : "border-vx-divider bg-vx-surface-elevated text-vx-text hover:border-vx-input-border"
                        }`}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setActiveSlot(null)}
                  className="py-3.5 border border-vx-input-border font-mono text-xs uppercase tracking-wider text-vx-text hover:bg-vx-surface-elevated transition-colors"
                >
                  CLOSE
                </button>
                <button
                  type="button"
                  onClick={handleCustomize}
                  className="py-3.5 bg-vx-accent text-vx-accent-ink font-mono text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 hover:opacity-90 transition-opacity"
                >
                  <SlidersHorizontal className="w-4 h-4" />
                  CUSTOMIZE
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
