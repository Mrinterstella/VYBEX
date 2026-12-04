"use client";

import React, { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, RotateCw, Ruler, ShoppingBag, Sparkles } from "lucide-react";
import { useCart } from "@/components/CartProvider";
import { usePutInBag } from "@/components/cart/PutInBagProvider";
import { formatMoney } from "@/lib/pricing";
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
  currencySymbol,
  currencyCode,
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
  const { refreshCart } = useCart();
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

  const unitPriceMinor = selectedVariant
    ? selectedVariant.priceOverrideMinor ??
      product.basePriceMinor +
        selectedVariant.fit.priceDeltaMinor +
        selectedVariant.size.priceDeltaMinor
    : product.basePriceMinor;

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
        try {
          const res = await fetch("/api/cart", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              productId: product.id,
              variantId: selectedVariant.id,
              quantity,
              customConfig: blankConfig,
            }),
          });
          const json = await res.json();
          if (!json.ok) {
            setFeedback(json.error || "Could not add item to cart.");
            return false;
          }
          await refreshCart();
          setFeedback("Added to your bag.");
          return true;
        } catch {
          setFeedback("Network error adding item to cart.");
          return false;
        }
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
        <div className="border border-border-light bg-pearl-studio p-5 sm:p-6 flex flex-col justify-between shadow-pearl">
          <div className="flex items-center justify-between font-mono text-[11px] uppercase tracking-widest text-steel">
            <span className="flex items-center gap-1.5">
              <RotateCw className="w-3.5 h-3.5 text-obsidian" />
              Drag to Rotate 3D
            </span>
            <span className="text-obsidian font-semibold">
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

          <div className="flex items-center justify-between border-t border-border-light pt-3 font-mono text-xs">
            <div className="flex gap-2">
              {(["front", "back"] as PrintSide[]).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setPreviewSide(s)}
                  className={`px-3 py-1 border uppercase text-[11px] ${
                    previewSide === s
                      ? "border-obsidian bg-obsidian text-pearl"
                      : "border-border-light bg-white text-obsidian"
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
            <span className="text-ash">SKU: {selectedVariant?.sku}</span>
          </div>
        </div>
      </div>

      <div className="lg:col-span-6 space-y-6">
        <div className="space-y-2 border-b border-border-light pb-5">
          <div className="font-mono text-xs uppercase tracking-[0.2em] text-ash">
            VYBEX Garment Architecture
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-obsidian">
            {product.name}
          </h1>
          <p className="text-base text-ash">{product.subtitle}</p>
          <div className="pt-2 flex items-baseline gap-3">
            <span className="font-mono text-2xl font-bold text-obsidian">
              {formatMoney(unitPriceMinor, currencySymbol, currencyCode)}
            </span>
            {product.priceIsPlaceholder && (
              <span className="text-xs font-mono bg-acid-lime text-obsidian px-2 py-0.5 uppercase font-semibold">
                Placeholder Base Price — Confirmed on WhatsApp
              </span>
            )}
          </div>
        </div>

        <p className="text-sm text-obsidian/80 leading-relaxed">{product.description}</p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-mono bg-white border border-border-light p-4">
          <div>
            <span className="text-ash block uppercase">Fabric Weight (GSM)</span>
            <span className="font-semibold text-obsidian">{product.fabricGsmLabel}</span>
          </div>
          <div>
            <span className="text-ash block uppercase">Composition</span>
            <span className="font-semibold text-obsidian">{product.cottonCompositionLabel}</span>
          </div>
        </div>

        {/* Color selector */}
        <div className="space-y-2">
          <label className="block text-xs font-mono uppercase tracking-wider text-ash">
            1. Garment Colour — <span className="text-obsidian font-semibold">{selectedVariant?.color.name}</span>
          </label>
          <div className="flex flex-wrap gap-3">
            {colors.map((c) => {
              const active = c.code === colorCode;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setColorCode(c.code)}
                  className={`flex items-center gap-2.5 px-4 py-2.5 border text-sm font-medium transition-all ${
                    active
                      ? "border-obsidian bg-obsidian text-off-white"
                      : "border-border-light bg-white text-obsidian hover:border-obsidian"
                  }`}
                >
                  <span
                    className="w-4 h-4 rounded-full border border-zinc-400"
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
          <label className="block text-xs font-mono uppercase tracking-wider text-ash">
            2. Fit Silhouette
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {fits.map((f) => {
              const active = f.code === fitCode;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFitCode(f.code)}
                  className={`p-3.5 border text-left transition-all ${
                    active
                      ? "border-obsidian bg-obsidian text-off-white"
                      : "border-border-light bg-white text-obsidian hover:border-obsidian"
                  }`}
                >
                  <div className="flex items-center justify-between font-display font-bold text-sm">
                    <span>{f.name}</span>
                    {f.priceDeltaMinor > 0 && (
                      <span className="font-mono text-xs text-acid-lime">
                        +{formatMoney(f.priceDeltaMinor, currencySymbol, currencyCode)}
                      </span>
                    )}
                  </div>
                  <p className={`text-xs mt-1 ${active ? "text-zinc-300" : "text-ash"}`}>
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
            <label className="text-xs font-mono uppercase tracking-wider text-ash">
              3. Size (S – XXL)
            </label>
            <Link
              href="/size-guide"
              className="inline-flex items-center gap-1 text-xs font-mono underline text-obsidian hover:text-ash"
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
                  onClick={() => setSizeCode(s.code)}
                  className={`py-2.5 border font-mono text-sm font-bold transition-colors ${
                    active
                      ? "border-obsidian bg-acid-lime text-obsidian"
                      : "border-border-light bg-white text-obsidian hover:border-obsidian"
                  }`}
                >
                  {s.code}
                </button>
              );
            })}
          </div>

          {activeMeasurement && (
            <div className="p-3 bg-white border border-border-light text-xs font-mono flex flex-wrap gap-x-5 gap-y-1">
              <span>Chest: {activeMeasurement.chestCm} cm</span>
              <span>Length: {activeMeasurement.lengthCm} cm</span>
              <span>Shoulder: {activeMeasurement.shoulderCm} cm</span>
              <span>Sleeve: {activeMeasurement.sleeveCm} cm</span>
              {activeMeasurement.isPlaceholder && (
                <span className="text-ash">(Placeholder specs — editable in Admin)</span>
              )}
            </div>
          )}
        </div>

        {/* Qty + CTAs */}
        <div className="pt-2 space-y-3">
          <div className="flex items-center gap-4">
            <label className="text-xs font-mono uppercase tracking-wider text-ash">
              Quantity
            </label>
            <input
              type="number"
              min={1}
              max={200}
              value={quantity}
              onChange={(e) => setQuantity(Math.max(1, Number(e.target.value) || 1))}
              className="w-24 border border-obsidian bg-white px-3 py-2 font-mono text-sm"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => router.push(customizerHref)}
              className="inline-flex items-center justify-center gap-2 px-6 py-4 bg-obsidian text-acid-lime font-mono text-xs uppercase tracking-widest hover:bg-charcoal"
            >
              <Sparkles className="w-4 h-4" />
              Customize Front & Back
            </button>

            <button
              type="button"
              disabled={adding || isAnimating || !selectedVariant?.inStock}
              onClick={handleAddBlankToCart}
              className="inline-flex items-center justify-center gap-2 px-6 py-4 border border-obsidian bg-white text-obsidian font-mono text-xs uppercase tracking-widest hover:bg-off-white disabled:opacity-60"
            >
              <ShoppingBag className="w-4 h-4" />
              {adding ? "Putting in Bag..." : "PUT IT IN THE BAG"}
            </button>
          </div>

          {feedback && (
            <div className="p-3 border border-obsidian bg-acid-lime/30 text-sm flex items-center justify-between gap-2">
              <span className="flex items-center gap-2">
                <Check className="w-4 h-4" /> {feedback}
              </span>
              <Link href="/cart" className="font-mono text-xs underline font-bold shrink-0">
                View Cart
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
