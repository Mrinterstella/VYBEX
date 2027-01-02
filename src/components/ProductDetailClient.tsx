"use client";

import React, { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, RotateCw, Ruler, ShoppingBag, SlidersHorizontal } from "lucide-react";
import { useCart } from "@/components/CartProvider";
import { usePutInBag } from "@/components/cart/PutInBagProvider";
import { createDefaultCustomConfig, type PrintSide } from "@/lib/types";
import { RealisticTeeStudio } from "@/components/garment/RealisticTeeStudio";

interface VariantRow {
  id: string;
  sku: string;
  priceOverrideMinor: number | null;
  stockQty: number;
  inStock: boolean;
  color: { id: string; code: string; name: string; hex: string; isDark: boolean };
  fit: { id: string; code: string; name: string; description: string; priceDeltaMinor: number };
  size: { id: string; code: string; name: string; priceDeltaMinor: number };
}

interface MeasurementRow {
  id: string;
  fitId: string;
  sizeId: string;
  chestCm: number;
  lengthCm: number;
  shoulderCm: number;
  sleeveCm: number;
  isPlaceholder: boolean;
}

export function ProductDetailClient({
  product,
  measurements,
}: {
  product: {
    id: string;
    slug: string;
    name: string;
    subtitle: string;
    description: string;
    fabricGsmLabel: string;
    cottonCompositionLabel: string;
    fabricIsPlaceholder: boolean;
    basePriceMinor: number;
    priceIsPlaceholder: boolean;
    variants: VariantRow[];
  };
  measurements: MeasurementRow[];
  currencySymbol: string;
  currencyCode: string;
}) {
  const router = useRouter();
  const { addToBag } = useCart();
  const { triggerPutInBag, isAnimating } = usePutInBag();
  const stageContainerRef = useRef<HTMLDivElement>(null);

  const colors = useMemo(() => {
    const map = new Map<string, VariantRow["color"]>();
    product.variants.forEach((v) => map.set(v.color.id, v.color));
    return Array.from(map.values());
  }, [product.variants]);

  const fits = useMemo(() => {
    const map = new Map<string, VariantRow["fit"]>();
    product.variants.forEach((v) => map.set(v.fit.id, v.fit));
    return Array.from(map.values());
  }, [product.variants]);

  const sizes = useMemo(() => {
    const map = new Map<string, VariantRow["size"]>();
    product.variants.forEach((v) => map.set(v.size.id, v.size));
    return Array.from(map.values());
  }, [product.variants]);

  const [colorCode, setColorCode] = useState(colors[0]?.code ?? "black");
  const [fitCode, setFitCode] = useState(fits[0]?.code ?? "regular");
  const [sizeCode, setSizeCode] = useState(sizes[1]?.code ?? sizes[0]?.code ?? "M");
  const [previewSide, setPreviewSide] = useState<PrintSide>("front");
  const [quantity, setQuantity] = useState(1);
  const [adding, setAdding] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const selectedVariant = useMemo(
    () =>
      product.variants.find(
        (v) =>
          v.color.code === colorCode &&
          v.fit.code === fitCode &&
          v.size.code === sizeCode
      ) ?? product.variants[0],
    [product.variants, colorCode, fitCode, sizeCode]
  );

  const activeMeasurement = useMemo(() => {
    if (!selectedVariant) return null;
    return (
      measurements.find(
        (m) =>
          m.fitId === selectedVariant.fit.id && m.sizeId === selectedVariant.size.id
      ) ?? null
    );
  }, [measurements, selectedVariant]);


  async function handleAddBlankToCart() {
    if (!selectedVariant) return;
    setAdding(true);
    setFeedback(null);
    const blankConfig = createDefaultCustomConfig();

    await triggerPutInBag(
      {
        productName: product.name,
        isDark,
        fitCode: fitCode === "oversized" ? "oversized" : "regular",
        customConfig: blankConfig,
        sourceEl: stageContainerRef.current,
      },
      async () => {
        const res = await addToBag({
          productId: product.id,
          productSlug: product.slug,
          productName: product.name,
          variantId: selectedVariant.id,
          sku: selectedVariant.sku,
          colorCode: selectedVariant.color.code,
          colorName: selectedVariant.color.name,
          fitCode: selectedVariant.fit.code,
          fitName: selectedVariant.fit.name,
          sizeCode: selectedVariant.size.code,
          quantity,
          unitPriceMinor: selectedVariant.priceOverrideMinor ?? product.basePriceMinor,
          customConfig: blankConfig,
        });
        if (!res.ok) {
          setFeedback(res.error || "Could not add item to bag.");
          return false;
        }
        setFeedback("Added to your bag.");
        return true;
      }
    );
    setAdding(false);
  }

  const customizerHref = `/customizer?product=${encodeURIComponent(
    product.slug
  )}&color=${encodeURIComponent(colorCode)}&fit=${encodeURIComponent(
    fitCode
  )}&size=${encodeURIComponent(sizeCode)}`;

  const isDark = selectedVariant?.color.isDark ?? colorCode === "black";

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
      <div className="lg:col-span-6 space-y-4">
        <div
          className={`border p-5 sm:p-6 flex flex-col justify-between shadow-pearl transition-colors duration-200 ${
            isDark
              ? "vx-stage-black border-[#E4E4C7] text-[#181512]"
              : "vx-stage-white border-[#1E3A6D] text-[#FAF8F4]"
          }`}
        >
          <div
            className={`flex items-center justify-between font-mono text-[11px] uppercase tracking-widest ${
              isDark ? "text-[#4F4652]" : "text-slate-300"
            }`}
          >
            <span className="flex items-center gap-1.5">
              <RotateCw className={`w-3.5 h-3.5 ${isDark ? "text-[#181512]" : "text-[#FAF8F4]"}`} />
              Drag to Rotate 3D
            </span>
            <span className={`font-semibold ${isDark ? "text-[#181512]" : "text-white"}`}>
              {selectedVariant?.fit.name || fitCode} · {selectedVariant?.color.name || colorCode}
            </span>
          </div>

          <div ref={stageContainerRef} className="h-[380px] sm:h-[460px] w-full my-2">
            <RealisticTeeStudio
              isDark={isDark}
              fitCode={fitCode === "oversized" ? "oversized" : "regular"}
              activeSide={previewSide}
              showPrintGuide
            />
          </div>

          <div
            className={`flex items-center justify-between border-t pt-3 font-mono text-xs ${
              isDark ? "border-[#E4E4C7]" : "border-[#1E3A6D]"
            }`}
          >
            <div className="flex gap-2">
              {(["front", "back"] as PrintSide[]).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setPreviewSide(s)}
                  className={`px-3 py-1 border uppercase text-[11px] ${
                    previewSide === s
                      ? isDark
                        ? "border-[#181512] bg-[#181512] text-[#FAF8F4]"
                        : "border-white bg-white text-[#0F1E3D] font-bold"
                      : isDark
                        ? "border-[#D6D6B8] bg-white/80 text-[#181512]"
                        : "border-white/30 bg-transparent text-slate-200 hover:border-white/60"
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
            <span className={isDark ? "text-[#4F4652]" : "text-slate-300"}>
              SKU: {selectedVariant?.sku}
            </span>
          </div>
        </div>
      </div>

      <div className="lg:col-span-6 space-y-6 text-vx-text">
        <div className="space-y-2 border-b border-vx-divider pb-5">
          <div className="font-mono text-xs uppercase tracking-[0.2em] text-vx-muted">
            VYBEX Garment Architecture
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-vx-heading">
            {product.name}
          </h1>
          <p className="text-base text-vx-muted">{product.subtitle}</p>
        </div>

        <p className="text-sm text-vx-text/90 leading-relaxed">{product.description}</p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-mono bg-vx-surface border border-vx-divider rounded-[var(--vx-radius-card)] p-4">
          <div>
            <span className="text-vx-muted block uppercase">Fabric Weight (GSM)</span>
            <span className="font-semibold text-vx-heading">{product.fabricGsmLabel}</span>
          </div>
          <div>
            <span className="text-vx-muted block uppercase">Composition</span>
            <span className="font-semibold text-vx-heading">{product.cottonCompositionLabel}</span>
          </div>
        </div>

        {/* Color selector */}
        <div className="space-y-2">
          <label className="block text-xs font-mono uppercase tracking-wider text-vx-muted">
            1. Garment Colour: <span className="text-vx-heading font-semibold">{selectedVariant?.color.name}</span>
          </label>
          <div className="flex flex-wrap gap-3">
            {colors.map((c) => {
              const active = c.code === colorCode;
              return (
                <button
                  key={c.id}
                  type="button"
                  data-no-star-border="true"
                  onClick={() => setColorCode(c.code)}
                  className={`flex items-center gap-2.5 px-4 py-2.5 border text-sm font-medium rounded-[var(--vx-radius-control)] transition-colors ${
                    active
                      ? "border-vx-heading bg-vx-heading text-vx-bg font-bold"
                      : "border-vx-divider bg-vx-surface text-vx-text hover:border-vx-input-border"
                  }`}
                >
                  <span
                    className="w-4 h-4 rounded-full border border-vx-input-border"
                    style={{ backgroundColor: c.hex }}
                  />
                  <span>{c.name}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Fit selector */}
        <div className="space-y-2">
          <label className="block text-xs font-mono uppercase tracking-wider text-vx-muted">
            2. Fit Silhouette
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {fits.map((f) => {
              const active = f.code === fitCode;
              return (
                <button
                  key={f.id}
                  type="button"
                  data-no-star-border="true"
                  onClick={() => setFitCode(f.code)}
                  className={`p-3.5 border text-left rounded-[var(--vx-radius-card)] transition-colors ${
                    active
                      ? "border-vx-heading bg-vx-heading text-vx-bg"
                      : "border-vx-divider bg-vx-surface text-vx-text hover:border-vx-input-border"
                  }`}
                >
                  <div className="flex items-center justify-between font-display font-bold text-sm">
                    <span>{f.name}</span>
                  </div>
                  <p className={`text-xs mt-1 ${active ? "opacity-80" : "text-vx-muted"}`}>
                    {f.description}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Size selector */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-xs font-mono uppercase tracking-wider text-vx-muted">
              3. Size (S to XXL)
            </label>
            <Link
              href="/size-guide"
              className="inline-flex items-center gap-1 text-xs font-mono underline text-vx-heading hover:text-vx-accent"
            >
              <Ruler className="w-3.5 h-3.5" /> Full Size Guide
            </Link>
          </div>
          <div className="grid grid-cols-5 gap-2">
            {sizes.map((s) => {
              const active = s.code === sizeCode;
              return (
                <button
                  key={s.id}
                  type="button"
                  data-no-star-border="true"
                  onClick={() => setSizeCode(s.code)}
                  className={`py-2.5 border font-mono text-sm font-bold rounded-[var(--vx-radius-control)] transition-colors ${
                    active
                      ? "border-vx-accent bg-vx-accent text-vx-accent-ink"
                      : "border-vx-divider bg-vx-surface text-vx-text hover:border-vx-input-border"
                  }`}
                >
                  {s.code}
                </button>
              );
            })}
          </div>

          {activeMeasurement && (
            <div className="p-3 bg-vx-surface border border-vx-divider rounded-[var(--vx-radius-control)] text-xs font-mono flex flex-wrap gap-x-5 gap-y-1 tabular-nums">
              <span>Chest: {activeMeasurement.chestCm} cm</span>
              <span>Length: {activeMeasurement.lengthCm} cm</span>
              <span>Shoulder: {activeMeasurement.shoulderCm} cm</span>
              <span>Sleeve: {activeMeasurement.sleeveCm} cm</span>
              {activeMeasurement.isPlaceholder && (
                <span className="text-vx-muted">(Placeholder specs, editable in Admin)</span>
              )}
            </div>
          )}
        </div>

        {/* Qty + CTAs */}
        <div className="pt-2 space-y-3">
          <div className="flex items-center gap-4">
            <label className="text-xs font-mono uppercase tracking-wider text-vx-muted">
              Quantity
            </label>
            <input
              type="number"
              min={1}
              max={200}
              value={quantity}
              onChange={(e) => setQuantity(Math.max(1, Number(e.target.value) || 1))}
              className="w-24 border border-vx-input-border bg-vx-surface-elevated text-vx-text rounded-[var(--vx-radius-control)] px-3 py-2 font-mono text-sm tabular-nums focus:outline-none focus:border-vx-accent"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => router.push(customizerHref)}
              className="inline-flex items-center justify-center gap-2 px-6 py-4 bg-vx-accent text-vx-accent-ink font-mono text-xs font-bold uppercase tracking-widest rounded-[var(--vx-radius-card)] hover:opacity-90 transition-opacity"
            >
              <SlidersHorizontal className="w-4 h-4" />
              Customize Front &amp; Back
            </button>

            <button
              type="button"
              disabled={adding || isAnimating || !selectedVariant?.inStock}
              onClick={handleAddBlankToCart}
              className="inline-flex items-center justify-center gap-2 px-6 py-4 border border-vx-input-border bg-vx-surface text-vx-text font-mono text-xs uppercase tracking-widest rounded-[var(--vx-radius-card)] hover:bg-vx-surface-elevated disabled:opacity-60 transition-colors"
            >
              <ShoppingBag className="w-4 h-4" />
              {adding ? "Putting in Bag..." : "PUT IT IN THE BAG"}
            </button>
          </div>

          {feedback && (
            <div className="p-3 border border-vx-accent bg-vx-accent/15 text-vx-heading text-sm rounded-[var(--vx-radius-control)] flex items-center justify-between gap-2">
              <span className="flex items-center gap-2">
                <Check className="w-4 h-4 text-vx-accent" /> {feedback}
              </span>
              <Link href="/cart" className="font-mono text-xs underline font-bold shrink-0">
                View Bag
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
