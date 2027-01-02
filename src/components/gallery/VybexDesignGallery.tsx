"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, Pause, Play, ShoppingBag, SlidersHorizontal } from "lucide-react";
import { useCart } from "@/components/CartProvider";
import { usePutInBag } from "@/components/cart/PutInBagProvider";
import { createDefaultCustomConfig } from "@/lib/types";

export interface GalleryDesignAsset {
  id: string;
  slug: string;
  title: string;
  category: string;
  description: string;
  filePath: string;
  defaultWidthCm: number;
  defaultHeightCm: number;
  recommendedOn: string;
  tags: string;
}

export interface GalleryProductTarget {
  id: string;
  slug: string;
  name: string;
  basePriceMinor: number;
  variants: Array<{
    id: string;
    color: { code: string };
    fit: { code: string };
    size: { code: string };
  }>;
}

/**
 * Interactive VYBEX Design Gallery.
 * Features a prominent Central Matched Pair (Left: BLACK + White Typography,
 * Right: WHITE + Black Typography with identical design, layout, and scale)
 * plus a 3D perspective carousel of ready-made studio collections.
 */
export function VybexDesignGallery({
  designs,
  featuredProduct,
}: {
  designs: GalleryDesignAsset[];
  featuredProduct: GalleryProductTarget | null;
  currencySymbol: string;
  currencyCode: string;
}) {
  const router = useRouter();
  const { addToBag } = useCart();
  const { triggerPutInBag, isAnimating } = usePutInBag();
  const carouselRef = useRef<HTMLDivElement>(null);

  const [activeIndex, setActiveIndex] = useState(0);
  const [autoPlay, setAutoPlay] = useState(true);
  const [sideView, setSideView] = useState<"front" | "back">("front");
  const [pairColorSelected, setPairColorSelected] = useState<"black" | "white">("black");

  // Subtle auto-advance with user pause control & reduced-motion support
  useEffect(() => {
    if (!autoPlay || designs.length <= 1) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = setInterval(() => {
      setActiveIndex((i) => (i + 1) % designs.length);
    }, 4500);
    return () => clearInterval(id);
  }, [autoPlay, designs.length]);

  // Horizontal mouse-wheel browsing over the carousel
  useEffect(() => {
    const el = carouselRef.current;
    if (!el || designs.length === 0) return;

    let wheelCooldown = 0;
    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) < 4) return;
      e.preventDefault();
      const now = Date.now();
      if (now - wheelCooldown < 220) return;
      wheelCooldown = now;
      setAutoPlay(false);
      if (e.deltaY < 0) {
        setActiveIndex((i) => (i + 1) % designs.length);
      } else {
        setActiveIndex((i) => (i - 1 + designs.length) % designs.length);
      }
    };

    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [designs.length]);

  async function handleAddGalleryDesignToBag(
    colorCode: "black" | "white",
    design?: GalleryDesignAsset
  ) {
    if (!featuredProduct) return;
    const variant =
      featuredProduct.variants.find(
        (v) => v.color.code === colorCode && v.fit.code === "regular" && v.size.code === "M"
      ) ?? featuredProduct.variants.find((v) => v.color.code === colorCode) ?? featuredProduct.variants[0];
    if (!variant) return;

    const cfg = createDefaultCustomConfig();
    if (design) {
      cfg.front.artwork = {
        ...cfg.front.artwork,
        sourceType: "library",
        designSlug: design.slug,
        designTitle: design.title,
        designPath: design.filePath,
        widthCm: design.defaultWidthCm,
        heightCm: design.defaultHeightCm,
      };
    } else {
      cfg.front.text = {
        enabled: true,
        text: "VYBEX // FORM 01",
        fontFamily: "DM Sans",
        fontWeight: 700,
        colorHex: colorCode === "black" ? "#FFFFFF" : "#0A0A0A",
        fontSizeCm: 3.4,
        letterSpacingEm: 0.08,
        xPercent: 0.5,
        yPercent: 0.36,
        rotationDeg: 0,
      };
    }

    await triggerPutInBag(
      {
        productName: design ? `${featuredProduct.name} — ${design.title}` : `${featuredProduct.name} — Duo Series`,
        isDark: colorCode === "black",
        fitCode: "regular",
        customConfig: cfg,
      },
      async () => {
        const res = await addToBag({
          productId: featuredProduct.id,
          productSlug: featuredProduct.slug,
          productName: design ? `${featuredProduct.name} — ${design.title}` : `${featuredProduct.name} — Duo Series`,
          variantId: variant.id,
          colorCode: variant.color.code,
          colorName: variant.color.code === "black" ? "BLACK" : "WHITE",
          fitCode: variant.fit.code,
          fitName: variant.fit.code === "oversized" ? "Oversized" : "Regular",
          sizeCode: variant.size.code,
          quantity: 1,
          unitPriceMinor: featuredProduct.basePriceMinor,
          customConfig: cfg,
        });
        return res.ok;
      }
    );
  }

  return (
    <section
      aria-label="VYBEX Design Gallery"
      className="py-16 vx-bg-lookbook border-y border-vx-divider"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        {/* Section Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <div className="font-mono text-[11px] uppercase tracking-[0.24em] text-vx-muted mb-1.5">
              02. Curated Twin Colourways &amp; Ready-Made Graphics
            </div>
            <h2 className="font-display text-3xl sm:text-5xl font-bold text-vx-heading">
              VYBEX DESIGN GALLERY
            </h2>
            <p className="text-sm text-vx-muted mt-2 max-w-2xl">
              Explore our signature dual-colourway release — identical editorial typography
              and proportions on BLACK and WHITE garments — plus ready-made collections.
            </p>
          </div>

          <div className="flex items-center gap-2 font-mono text-[11px]">
            {(["front", "back"] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setSideView(s)}
                className={`px-3 py-1.5 border uppercase transition-colors ${
                  sideView === s
                    ? "border-vx-accent bg-vx-accent text-vx-accent-ink font-bold"
                    : "border-vx-divider bg-vx-surface text-vx-text hover:border-vx-accent"
                }`}
              >
                {s} View
              </button>
            ))}
          </div>
        </div>

        {/* CENTRAL FEATURED DISPLAY: IDENTICAL MATCHING PAIR (BLACK + White Text | WHITE + Black Text) */}
        <div className="bg-vx-surface border border-vx-divider shadow-pearl p-6 sm:p-10 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-vx-divider pb-4">
            <div>
              <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-vx-muted">
                Featured Matching Pair
              </span>
              <h3 className="font-display text-2xl font-bold text-vx-heading">
                VYBEX STUDIO // FORM 01 — Twin Colour Edition
              </h3>
            </div>
          </div>

          {/* Side-by-side Matching Pair — Strictly Identical Artwork, Typography, Proportions & Placement */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
            {(
              [
                {
                  code: "black" as const,
                  label: "BLACK · White Typography",
                  fill: "#0A0A0A",
                  ink: "#FFFFFF",
                  stroke: "#242424",
                },
                {
                  code: "white" as const,
                  label: "WHITE · Black Typography",
                  fill: "#FFFFFF",
                  ink: "#0A0A0A",
                  stroke: "rgba(10,10,12,0.18)",
                },
              ] as const
            ).map((edition) => (
              <div
                key={edition.code}
                onClick={() => setPairColorSelected(edition.code)}
                className={`p-5 border transition-all cursor-pointer flex flex-col items-center ${
                  edition.code === "black" ? "vx-stage-black" : "vx-stage-white"
                } ${
                  pairColorSelected === edition.code
                    ? "border-vx-accent shadow-editorial"
                    : edition.code === "black"
                      ? "border-[#E4E4C7] hover:border-vx-accent/70"
                      : "border-[#1E3A6D] hover:border-vx-accent/70"
                }`}
              >
                <div className="w-64 h-72 relative flex items-center justify-center">
                  <svg viewBox="0 0 260 280" className="w-full h-full drop-shadow-md">
                    <path
                      d="M92 26 C106 36 154 36 168 26 L202 36 C218 44 232 58 246 90 L214 110 L198 92 L198 256 C198 260 194 264 188 264 L72 264 C66 264 62 260 62 256 L62 92 L46 110 L14 90 C28 58 42 44 58 36 Z"
                      fill={edition.fill}
                      stroke={edition.stroke}
                      strokeWidth="1.5"
                    />
                    <path
                      d="M92 26 C104 48 156 48 168 26"
                      fill={edition.code === "black" ? "#040404" : "#E5E7EB"}
                      stroke={edition.stroke}
                      strokeWidth="1.5"
                    />

                    {/* IDENTICAL INTEGRATED TYPOGRAPHY & PROPORTIONS ON BOTH SHIRTS */}
                    <g opacity="0.92">
                      {sideView === "front" ? (
                        <>
                          <rect
                            x="92"
                            y="86"
                            width="76"
                            height="28"
                            fill="none"
                            stroke={edition.ink}
                            strokeWidth="1.4"
                          />
                          <text
                            x="130"
                            y="102"
                            textAnchor="middle"
                            fill={edition.ink}
                            fontFamily="sans-serif"
                            fontWeight="800"
                            fontSize="12"
                            letterSpacing="2"
                          >
                            VYBEX
                          </text>
                          <text
                            x="130"
                            y="130"
                            textAnchor="middle"
                            fill={edition.ink}
                            fontFamily="monospace"
                            fontWeight="600"
                            fontSize="7.5"
                            letterSpacing="1.8"
                          >
                            STUDIO // FORM 01
                          </text>
                        </>
                      ) : (
                        <>
                          <text
                            x="130"
                            y="96"
                            textAnchor="middle"
                            fill={edition.ink}
                            fontFamily="sans-serif"
                            fontWeight="800"
                            fontSize="14"
                            letterSpacing="2.4"
                          >
                            VYBEX
                          </text>
                          <text
                            x="130"
                            y="116"
                            textAnchor="middle"
                            fill={edition.ink}
                            fontFamily="monospace"
                            fontSize="7"
                            letterSpacing="1.5"
                          >
                            ARCHITECTURAL GARMENT
                          </text>
                        </>
                      )}
                    </g>
                  </svg>
                </div>

                <div className="mt-3 text-center space-y-2 w-full">
                  <div
                    className={`font-mono text-xs font-bold uppercase ${
                      edition.code === "black" ? "text-[#181512]" : "text-[#F4F5F7]"
                    }`}
                  >
                    {edition.label}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        router.push(
                          `/customizer?product=${encodeURIComponent(
                            featuredProduct?.slug || ""
                          )}&color=${edition.code}&fit=regular`
                        );
                      }}
                      className="py-2 border border-vx-input-border bg-vx-surface text-vx-heading font-mono text-[10px] uppercase hover:border-vx-accent"
                    >
                      CUSTOMIZE
                    </button>
                    <button
                      type="button"
                      disabled={isAnimating}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleAddGalleryDesignToBag(edition.code);
                      }}
                      className="py-2 bg-vx-accent text-vx-accent-ink font-mono text-[10px] uppercase font-bold hover:opacity-95 disabled:opacity-50"
                    >
                      PUT IN BAG
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Ready-Made Collection 3D Perspective Carousel */}
        {designs.length > 0 && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="font-mono text-xs uppercase tracking-[0.2em] text-vx-heading font-bold">
                Ready-Made Collection Carousel ({designs.length} Graphics)
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setAutoPlay((a) => !a)}
                  className="px-3 py-1.5 border border-vx-divider bg-vx-surface text-vx-text font-mono text-[10px] uppercase inline-flex items-center gap-1 hover:border-vx-accent"
                >
                  {autoPlay ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                  {autoPlay ? "Pause" : "Auto"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAutoPlay(false);
                    setActiveIndex((i) => (i - 1 + designs.length) % designs.length);
                  }}
                  aria-label="Previous design"
                  className="p-2 border border-vx-divider bg-vx-surface text-vx-text hover:border-vx-accent"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAutoPlay(false);
                    setActiveIndex((i) => (i + 1) % designs.length);
                  }}
                  aria-label="Next design"
                  className="p-2 border border-vx-divider bg-vx-surface text-vx-text hover:border-vx-accent"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div
              ref={carouselRef}
              className="relative h-80 flex items-center justify-center overflow-hidden bg-vx-surface border border-vx-divider"
              style={{ perspective: "1200px" }}
            >
              {designs.map((d, idx) => {
                const len = designs.length;
                let offset = idx - activeIndex;
                if (offset > len / 2) offset -= len;
                if (offset < -len / 2) offset += len;
                if (Math.abs(offset) > 2) return null;

                const isCenter = offset === 0;
                const translateX = offset * 230;
                const translateZ = isCenter ? 0 : -130 - Math.abs(offset) * 35;
                const rotateY = offset === 0 ? 0 : offset < 0 ? 24 : -24;
                const scale = isCenter ? 1 : 0.82;
                const opacity = isCenter ? 1 : 0.65;

                return (
                  <div
                    key={d.id}
                    onClick={() => {
                      if (!isCenter) {
                        setAutoPlay(false);
                        setActiveIndex(idx);
                      }
                    }}
                    className={`absolute w-60 bg-vx-surface-elevated border p-4 transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                      isCenter ? "border-vx-accent shadow-pearl" : "border-vx-divider cursor-pointer"
                    }`}
                    style={{
                      zIndex: isCenter ? 30 : 20 - Math.abs(offset),
                      opacity,
                      transform: `translate3d(${translateX}px, 0, ${translateZ}px) rotateY(${rotateY}deg) scale(${scale})`,
                    }}
                  >
                    <div className="h-36 bg-[#181512] flex items-center justify-center p-3 mb-3">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={d.filePath} alt={d.title} className="max-w-full max-h-full object-contain" />
                    </div>
                    <div className="font-mono text-[10px] uppercase text-vx-muted">{d.category}</div>
                    <div className="font-display font-bold text-sm text-vx-heading truncate mb-3">
                      {d.title}
                    </div>
                    {isCenter && (
                      <div className="grid grid-cols-2 gap-1.5 font-mono text-[10px]">
                        <button
                          type="button"
                          onClick={() =>
                            router.push(
                              `/customizer?product=${encodeURIComponent(
                                featuredProduct?.slug || ""
                              )}&design=${encodeURIComponent(d.slug)}`
                            )
                          }
                          className="py-1.5 border border-vx-input-border bg-vx-surface text-vx-heading uppercase inline-flex items-center justify-center gap-1 hover:border-vx-accent"
                        >
                          <SlidersHorizontal className="w-3 h-3" /> Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleAddGalleryDesignToBag("black", d)}
                          className="py-1.5 bg-vx-accent text-vx-accent-ink uppercase font-bold inline-flex items-center justify-center gap-1 hover:opacity-95"
                        >
                          <ShoppingBag className="w-3 h-3" /> Bag
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
