"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { RotateCw, Sparkles, X } from "lucide-react";
import { formatMoney } from "@/lib/pricing";
import { Continuous3DStudioStage } from "@/components/three/Continuous3DStudioStage";
import type { GarmentAnglePreset } from "@/components/three/Continuous3DStudioGarment";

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
  displayPriceMinor: number;
  sizesAvailable: string[];
}

/**
 * Interactive Wooden Wardrobe.
 * Arranges Pure White & Pure Black T-shirts in strict alternating order:
 * 1. Pure White -> 2. Pure Black -> 3. Pure White -> 4. Pure Black.
 * Supports horizontal mouse-wheel browsing (up = right, down = left),
 * mouse dragging, touch swiping, hover lift + parting neighbours, and 3D pop-out inspection.
 */
export function VybexCloset({
  products,
  currencySymbol,
  currencyCode,
}: {
  products: ClosetProductItem[];
  currencySymbol: string;
  currencyCode: string;
}) {
  const router = useRouter();
  const railScrollRef = useRef<HTMLDivElement>(null);
  const draggingRailRef = useRef(false);
  const railDragStartRef = useRef({ x: 0, scrollLeft: 0, moved: false });

  const [colorFilter, setColorFilter] = useState<"all" | "black" | "white">("black");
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

  // Strict horizontal mouse-wheel binding:
  // Wheel UP (deltaY < 0) -> moves horizontally RIGHT
  // Wheel DOWN (deltaY > 0) -> moves horizontally LEFT
  useEffect(() => {
    const el = railScrollRef.current;
    if (!el) return;

    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) < 1 && Math.abs(e.deltaX) < 1) return;
      e.preventDefault();
      if (e.deltaY !== 0) {
        // Up (< 0) scrolls right (+), Down (> 0) scrolls left (-)
        el.scrollLeft += e.deltaY < 0 ? Math.abs(e.deltaY) * 1.2 : -Math.abs(e.deltaY) * 1.2;
      } else {
        el.scrollLeft += e.deltaX;
      }
    };

    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  // Build Black T-shirt collection slots with distinct matte/carbon/onyx finishes
  const rackSlots = useMemo(() => {
    const blackSlots: HangingGarmentSlot[] = [];

    for (const p of products) {
      for (const fitCode of ["regular", "oversized"] as const) {
        const fitVariants = p.variants.filter((v) => v.fit.code === fitCode);
        if (fitVariants.length === 0) continue;

        const matching = fitVariants.filter((v) => v.color.code === "black");
        if (matching.length === 0) continue;

        const sample = matching[0];
        const sizesAvailable = Array.from(new Set(matching.map((m) => m.size.code)));
        const finishNames = ["Matte Obsidian", "Carbon Black", "Deep Onyx", "Studio Noir"];
        const finishLabel = finishNames[blackSlots.length % finishNames.length];
        blackSlots.push({
          key: `${p.slug}-black-${fitCode}`,
          product: p,
          colorCode: "black",
          colorName: finishLabel,
          fitCode,
          fitName: sample.fit.name,
          displayPriceMinor: p.basePriceMinor + (sample.fit.priceDeltaMinor ?? 0),
          sizesAvailable,
        });
      }
    }

    return blackSlots.filter((slot) => {
      if (fitFilter !== "all" && slot.fitCode !== fitFilter) return false;
      return true;
    });
  }, [products, fitFilter]);

  function openGarmentPopup(slot: HangingGarmentSlot) {
    if (railDragStartRef.current.moved) return;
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
          <div className="font-mono text-[11px] uppercase tracking-[0.22em] text-[#7D5B3E] mb-1.5">
            01 // Walnut Wardrobe Rail
          </div>
          <h2 className="font-display text-3xl sm:text-4xl font-bold text-obsidian">
            The Wooden Closet
          </h2>
          <p className="text-sm text-ash mt-1.5 max-w-2xl">
            Scroll mouse wheel over the rail (up → right, down → left), drag, or swipe to
            browse alternating Pure White and Pure Black garments.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
          <div className="flex border border-border-light bg-white">
            {(
              [
                ["all", "All"],
                ["white", "Pure White"],
                ["black", "Pure Black"],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setColorFilter(val)}
                className={`px-3 py-2 uppercase transition-colors ${
                  colorFilter === val
                    ? "bg-obsidian text-pearl font-bold"
                    : "text-ash hover:text-obsidian"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex border border-border-light bg-white">
            {(
              [
                ["all", "All Fits"],
                ["regular", "Regular"],
                ["oversized", "Oversized"],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setFitFilter(val)}
                className={`px-3 py-2 uppercase transition-colors ${
                  fitFilter === val
                    ? "bg-obsidian text-acid-lime font-bold"
                    : "text-ash hover:text-obsidian"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Real Walnut & Oak Wardrobe Structure */}
      <div
        className={`relative border-[10px] border-[#3E2718] bg-[linear-gradient(180deg,#593B25_0%,#8A6444_14%,#D8C1A5_22%,#C3A682_80%,#8E6848_100%)] shadow-[0_24px_50px_rgba(32,18,8,0.25),inset_0_32px_60px_rgba(24,14,7,0.45)] transition-all duration-300 ${
          activeSlot ? "opacity-45 blur-[2px]" : "opacity-100"
        }`}
      >
        {/* Top Wooden Shelf & Warm Integrated Sconce Light */}
        <div className="px-6 pt-3 pb-2 border-b-[5px] border-[#4A2E1B] bg-[linear-gradient(180deg,#6E4B32,#523622)] flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.22em] text-[#EAD9BE]">
          <span>VYBEX BOUTIQUE CLOSET</span>
          <span>WHEEL UP → RIGHT · WHEEL DOWN → LEFT</span>
        </div>
        <div
          aria-hidden="true"
          className="h-1.5 w-full bg-gradient-to-r from-amber-200/40 via-amber-100 to-amber-200/40"
        />

        {/* Horizontal Chrome Clothing Rail + Scrollable Garment Row */}
        <div
          ref={railScrollRef}
          onMouseLeave={() => {
            setHoveredIdx(null);
            draggingRailRef.current = false;
          }}
          onPointerDown={(e) => {
            draggingRailRef.current = true;
            railDragStartRef.current = {
              x: e.clientX,
              scrollLeft: railScrollRef.current?.scrollLeft ?? 0,
              moved: false,
            };
          }}
          onPointerMove={(e) => {
            if (!draggingRailRef.current || !railScrollRef.current) return;
            const dx = e.clientX - railDragStartRef.current.x;
            if (Math.abs(dx) > 6) railDragStartRef.current.moved = true;
            railScrollRef.current.scrollLeft = railDragStartRef.current.scrollLeft - dx;
          }}
          onPointerUp={() => {
            draggingRailRef.current = false;
            setTimeout(() => {
              railDragStartRef.current.moved = false;
            }, 60);
          }}
          className="relative px-6 sm:px-10 pt-8 pb-8 overflow-x-auto no-scrollbar cursor-grab active:cursor-grabbing"
        >
          {/* Chrome Hanging Rail Bar */}
          <div
            aria-hidden="true"
            className="min-w-[820px] h-2.5 rounded-full bg-gradient-to-b from-white via-[#D2D5DF] to-[#7A7E8A] border border-[#5B5F6A]/40 shadow-[0_5px_12px_rgba(20,12,6,0.28)]"
          />

          {rackSlots.length === 0 ? (
            <div className="py-16 text-center font-mono text-xs text-[#3B2618]">
              No garments match your filter.
            </div>
          ) : (
            <div className="min-w-[820px] flex items-start gap-2 sm:gap-4 pt-0">
              {rackSlots.map((slot, idx) => {
                const isDark = slot.colorCode === "black";
                const isOversized = slot.fitCode === "oversized";
                const isHovered = hoveredIdx === idx;
                const isActive = activeSlot?.key === slot.key;

                let shiftX = 0;
                if (hoveredIdx !== null && hoveredIdx !== idx) {
                  shiftX = idx < hoveredIdx ? -12 : 12;
                }

                return (
                  <button
                    key={slot.key}
                    type="button"
                    onMouseEnter={() => setHoveredIdx(idx)}
                    onClick={() => openGarmentPopup(slot)}
                    aria-label={`Inspect ${slot.product.name} in ${slot.colorName} ${slot.fitName}`}
                    className="group relative shrink-0 flex flex-col items-center focus:outline-none transition-transform duration-300 ease-out"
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
                      className={`w-44 sm:w-48 h-64 sm:h-72 transition-all duration-300 ${
                        isHovered
                          ? "drop-shadow-[0_24px_26px_rgba(18,10,4,0.42)]"
                          : "drop-shadow-[0_10px_14px_rgba(18,10,4,0.24)]"
                      }`}
                    >
                      <defs>
                        <linearGradient id={`w-dark-${idx}`} x1="0" y1="0" x2="1" y2="1">
                          <stop offset="0%" stopColor="#191919" />
                          <stop offset="50%" stopColor="#0A0A0A" />
                          <stop offset="100%" stopColor="#030303" />
                        </linearGradient>
                        <linearGradient id={`w-light-${idx}`} x1="0" y1="0" x2="1" y2="1">
                          <stop offset="0%" stopColor="#FFFFFF" />
                          <stop offset="70%" stopColor="#FFFFFF" />
                          <stop offset="100%" stopColor="#E6E7EB" />
                        </linearGradient>
                      </defs>

                      {/* Chrome Hook + Walnut Wooden Hanger */}
                      <path
                        d="M90 0 C90 -4 97 -4 97 3 C97 8 90 10 90 15"
                        fill="none"
                        stroke="#D4D7DF"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                      />
                      <path
                        d="M90 14 L42 38 L138 38 Z"
                        fill="#5C3A22"
                        stroke="#3B2212"
                        strokeWidth="2"
                        strokeLinejoin="round"
                      />

                      {/* Hanging T-Shirt Body */}
                      {isOversized ? (
                        <path
                          d="M64 34 C76 42 104 42 116 34 L142 44 C154 50 164 62 172 90 L148 104 L138 86 L138 250 C138 254 134 257 129 257 L51 257 C46 257 42 254 42 250 L42 86 L32 104 L8 90 C16 62 26 50 38 44 Z"
                          fill={isDark ? `url(#w-dark-${idx})` : `url(#w-light-${idx})`}
                          stroke={isDark ? "#222222" : "rgba(10,10,12,0.16)"}
                          strokeWidth="1"
                        />
                      ) : (
                        <path
                          d="M66 35 C76 43 104 43 114 35 L136 44 C148 50 156 60 164 84 L142 97 L134 82 L132 248 C132 252 128 255 123 255 L57 255 C52 255 48 252 48 248 L46 82 L38 97 L16 84 C24 60 32 50 44 44 Z"
                          fill={isDark ? `url(#w-dark-${idx})` : `url(#w-light-${idx})`}
                          stroke={isDark ? "#222222" : "rgba(10,10,12,0.16)"}
                          strokeWidth="1"
                        />
                      )}

                      <path
                        d="M64 34 C74 52 106 52 116 34"
                        fill={isDark ? "#050505" : "#E5E7EB"}
                        stroke={isDark ? "#242424" : "#D4D5DD"}
                        strokeWidth="1.5"
                      />
                      <path
                        d="M62 242 Q68 190 64 140"
                        fill="none"
                        stroke={isDark ? "rgba(255,255,255,0.07)" : "rgba(10,10,12,0.06)"}
                        strokeWidth="2"
                      />
                      <path
                        d="M118 244 Q112 192 116 144"
                        fill="none"
                        stroke={isDark ? "rgba(255,255,255,0.07)" : "rgba(10,10,12,0.06)"}
                        strokeWidth="2"
                      />
                    </svg>

                    <div className="bg-[#2B1B10]/90 text-[#F7EFE4] px-3 py-1.5 text-center border border-[#7D5B3E]/40">
                      <div className="font-mono text-[10px] uppercase tracking-wider">
                        {slot.colorName} · {slot.fitCode === "oversized" ? "Oversized" : "Regular"}
                      </div>
                      <div className="font-mono text-[11px] font-bold text-[#EAD9BE]">
                        {formatMoney(slot.displayPriceMinor, currencySymbol, currencyCode)}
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
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-obsidian/55 backdrop-blur-[2px]"
          onClick={() => setActiveSlot(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={activeSlot.product.name}
            className="bg-pearl border border-[#3E2718] shadow-elevated max-w-4xl w-full max-h-[92vh] overflow-y-auto grid grid-cols-1 md:grid-cols-2"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Interactive 3D Front & Back Preview inside Popup */}
            <div className="bg-[linear-gradient(180deg,#FAF5EE_0%,#ECE2D3_100%)] p-5 flex flex-col justify-between border-b md:border-b-0 md:border-r border-border-light">
              <div className="flex items-center justify-between font-mono text-[10px] uppercase text-[#5A3D28]">
                <span className="flex items-center gap-1">
                  <RotateCw className="w-3 h-3" /> Drag 360° Preview
                </span>
                <div className="flex gap-1">
                  {(
                    [
                      ["front", "Front"],
                      ["back", "Back"],
                      ["left", "L"],
                      ["right", "R"],
                    ] as const
                  ).map(([ang, lbl]) => (
                    <button
                      key={ang}
                      type="button"
                      onClick={() => setModalAngle(ang)}
                      className={`px-2 py-0.5 border ${
                        modalAngle === ang
                          ? "border-obsidian bg-obsidian text-pearl font-bold"
                          : "border-[#C4B199] bg-white text-obsidian"
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>

              <div className="h-72 sm:h-80 w-full my-2">
                <Continuous3DStudioStage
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

              <div className="font-mono text-[10px] text-center text-[#5A3D28] uppercase">
                {modalColor === "black" ? "Pure Black (#0A0A0A)" : "Pure White (#FFFFFF)"} ·{" "}
                {modalFit === "oversized" ? "Oversized" : "Regular"}
              </div>
            </div>

            {/* Product Details */}
            <div className="p-6 sm:p-8 flex flex-col justify-between space-y-5 bg-white">
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#7D5B3E]">
                      {activeSlot.product.category}
                    </div>
                    <h3 className="font-display text-2xl font-bold text-obsidian mt-0.5">
                      {activeSlot.product.name}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveSlot(null)}
                    aria-label="Close popup"
                    className="p-2 border border-border-light hover:border-obsidian text-obsidian"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="font-mono text-xl font-bold text-obsidian">
                  {formatMoney(
                    activeSlot.product.basePriceMinor +
                      (modalFit === "oversized" ? 15000 : 0),
                    currencySymbol,
                    currencyCode
                  )}
                </div>

                <p className="text-xs text-ash leading-relaxed">{activeSlot.product.subtitle}</p>

                <div>
                  <div className="font-mono text-[10px] uppercase text-steel mb-1.5">
                    Colour
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {(["white", "black"] as const).map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setModalColor(c)}
                        className={`py-2 border font-mono text-xs uppercase ${
                          modalColor === c
                            ? "border-obsidian bg-obsidian text-pearl font-bold"
                            : "border-border-light bg-bone text-obsidian"
                        }`}
                      >
                        {c === "white" ? "Pure White" : "Pure Black"}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="font-mono text-[10px] uppercase text-steel mb-1.5">Fit</div>
                  <div className="grid grid-cols-2 gap-2">
                    {(["regular", "oversized"] as const).map((f) => (
                      <button
                        key={f}
                        type="button"
                        onClick={() => setModalFit(f)}
                        className={`py-2 border font-mono text-xs uppercase ${
                          modalFit === f
                            ? "border-obsidian bg-acid-lime text-obsidian font-bold"
                            : "border-border-light bg-bone text-obsidian"
                        }`}
                      >
                        {f === "regular" ? "Regular" : "Oversized"}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="font-mono text-[10px] uppercase text-steel mb-1.5">
                    Available Sizes
                  </div>
                  <div className="grid grid-cols-5 gap-1.5">
                    {activeSlot.sizesAvailable.map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => setModalSize(s)}
                        className={`py-2 border font-mono text-xs font-bold ${
                          modalSize === s
                            ? "border-obsidian bg-obsidian text-pearl"
                            : "border-border-light bg-bone text-obsidian"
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
                  className="py-3.5 border border-obsidian font-mono text-xs uppercase tracking-wider text-obsidian hover:bg-off-white"
                >
                  CLOSE
                </button>
                <button
                  type="button"
                  onClick={handleCustomize}
                  className="py-3.5 bg-obsidian text-pearl font-mono text-xs uppercase tracking-wider flex items-center justify-center gap-2 hover:bg-charcoal"
                >
                  <Sparkles className="w-4 h-4 text-acid-lime" />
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
