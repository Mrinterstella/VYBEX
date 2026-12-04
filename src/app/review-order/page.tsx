"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, CheckCircle2, ShoppingBag } from "lucide-react";
import { RealisticTeeStudio } from "@/components/garment/RealisticTeeStudio";
import { useCart } from "@/components/CartProvider";
import { usePutInBag } from "@/components/cart/PutInBagProvider";
import { formatMoney, sideHasPrintContent } from "@/lib/pricing";
import type { PrintSideConfig } from "@/lib/types";
import { STUDIO_DRAFT_KEY, type StudioReviewDraft } from "@/lib/studio-draft";

function summarizeSurface(cfg?: PrintSideConfig): string {
  if (!cfg || !sideHasPrintContent(cfg)) return "Unprinted";
  const parts: string[] = [];
  if (cfg.artwork.sourceType === "library" && cfg.artwork.designTitle) {
    parts.push(`${cfg.artwork.designTitle} (${cfg.artwork.widthCm.toFixed(1)}×${cfg.artwork.heightCm.toFixed(1)} cm)`);
  } else if (cfg.artwork.sourceType === "upload") {
    parts.push(`${cfg.artwork.uploadFilename || "Uploaded Artwork"} (${cfg.artwork.widthCm.toFixed(1)}×${cfg.artwork.heightCm.toFixed(1)} cm)`);
  }
  if (cfg.text.enabled && cfg.text.text.trim()) {
    parts.push(`Text: "${cfg.text.text.trim()}"`);
  }
  return parts.join(" + ");
}

export default function ReviewOrderPage() {
  const router = useRouter();
  const { refreshCart } = useCart();
  const { triggerPutInBag, isAnimating } = usePutInBag();
  const stageRef = useRef<HTMLDivElement>(null);

  const [draft, setDraft] = useState<StudioReviewDraft | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [addedSuccess, setAddedSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    try {
      const raw = window.sessionStorage.getItem(STUDIO_DRAFT_KEY);
      if (raw) {
        setDraft(JSON.parse(raw) as StudioReviewDraft);
      }
    } catch {
      // ignore storage errors
    } finally {
      setLoaded(true);
    }
  }, []);

  if (!loaded) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-20 text-center font-mono text-xs text-steel">
        Loading VYBEX Order Studio…
      </div>
    );
  }

  if (!draft) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center space-y-5">
        <div className="font-mono text-xs uppercase tracking-[0.22em] text-steel">
          VYBEX Order Studio
        </div>
        <h1 className="font-display text-3xl font-bold text-obsidian">
          No Saved Custom Design Yet
        </h1>
        <p className="text-sm text-ash">
          Start in the 3D Hologram Studio to place your artwork across front, back, and sleeves.
        </p>
        <Link
          href="/customizer"
          className="inline-block px-6 py-3.5 bg-obsidian text-pearl font-mono text-xs uppercase tracking-wider"
        >
          Open Design Studio
        </Link>
      </div>
    );
  }

  const hasAnyUpload =
    draft.customConfig.front.artwork.sourceType === "upload" ||
    draft.customConfig.back.artwork.sourceType === "upload" ||
    draft.customConfig.leftSleeve?.artwork.sourceType === "upload" ||
    draft.customConfig.rightSleeve?.artwork.sourceType === "upload";

  async function handlePutInBag() {
    if (!draft) return;
    setError(null);
    if (hasAnyUpload && !draft.customConfig.rightsDeclared) {
      setError(
        "Please return to the studio and confirm commercial artwork rights before adding to your bag."
      );
      return;
    }

    setSubmitting(true);
    await triggerPutInBag(
      {
        productName: draft.productName,
        isDark: draft.isDark,
        fitCode: draft.fitCode,
        customConfig: draft.customConfig,
        sourceEl: stageRef.current,
      },
      async () => {
        try {
          const res = await fetch("/api/cart", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              productId: draft.productId,
              variantId: draft.variantId,
              quantity: draft.quantity,
              customConfig: draft.customConfig,
              frontPreviewDataUrl: draft.frontPreviewDataUrl ?? null,
              backPreviewDataUrl: draft.backPreviewDataUrl ?? null,
            }),
          });
          const json = await res.json();
          if (!res.ok || !json.ok) {
            setError(json.error || "Could not add design to bag.");
            return false;
          }
          await refreshCart();
          setAddedSuccess(true);
          return true;
        } catch {
          setError("Network error while saving to bag.");
          return false;
        }
      }
    );
    setSubmitting(false);
  }

  return (
    <div className="bg-pearl min-h-screen py-10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border-light pb-6">
          <div>
            <Link
              href="/customizer?resume=1"
              className="inline-flex items-center gap-1.5 font-mono text-xs uppercase tracking-wider text-ash hover:text-obsidian mb-2"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Back to Edit Design
            </Link>
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-obsidian">
              VYBEX Order Studio — Review &amp; Confirm
            </h1>
          </div>

          <div className="font-mono text-xs bg-white border border-border-light px-3.5 py-2">
            SKU: <span className="font-bold text-obsidian">{draft.sku}</span>
          </div>
        </div>

        {/* 4-Surface Previews (Front, Back, Left Sleeve, Right Sleeve) */}
        <div ref={stageRef} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {(
            [
              ["front", "Front Surface", draft.customConfig.front],
              ["back", "Back Surface", draft.customConfig.back],
              ["leftSleeve", "Left Sleeve", draft.customConfig.leftSleeve],
              ["rightSleeve", "Right Sleeve", draft.customConfig.rightSleeve],
            ] as const
          ).map(([side, label, cfg]) => (
            <div key={side} className="bg-white border border-border-light p-4 space-y-3">
              <div className="flex items-center justify-between font-mono text-[11px] uppercase text-steel">
                <span>{label}</span>
                <span className="text-obsidian font-semibold">
                  {sideHasPrintContent(cfg ?? draft.customConfig.front) && cfg ? "Printed" : "Blank"}
                </span>
              </div>
              <div className="h-56 bg-pearl-studio border border-border-light">
                <RealisticTeeStudio
                  isDark={draft.isDark}
                  fitCode={draft.fitCode}
                  activeSide={side}
                  visualMode="realistic"
                  frontConfig={draft.customConfig.front}
                  backConfig={draft.customConfig.back}
                  leftSleeveConfig={draft.customConfig.leftSleeve}
                  rightSleeveConfig={draft.customConfig.rightSleeve}
                />
              </div>
              <p className="font-mono text-[11px] text-ash truncate" title={summarizeSurface(cfg)}>
                {summarizeSurface(cfg)}
              </p>
            </div>
          ))}
        </div>

        {/* Specification & Price Breakdown */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-7 bg-white border border-border-light p-6 space-y-4">
            <h2 className="font-display text-xl font-bold text-obsidian">
              Garment &amp; Print Configuration
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs font-mono border-y border-border-light py-4">
              <div>
                <span className="text-steel block uppercase">Garment</span>
                <span className="font-bold text-obsidian">{draft.productName}</span>
              </div>
              <div>
                <span className="text-steel block uppercase">Colour</span>
                <span className="font-bold text-obsidian">{draft.colorName}</span>
              </div>
              <div>
                <span className="text-steel block uppercase">Fit &amp; Size</span>
                <span className="font-bold text-obsidian">
                  {draft.fitName} · {draft.sizeCode}
                </span>
              </div>
              <div>
                <span className="text-steel block uppercase">Quantity</span>
                <span className="font-bold text-obsidian">{draft.quantity}</span>
              </div>
            </div>

            {draft.customConfig.customerPrintNotes && (
              <div className="text-xs">
                <span className="font-mono uppercase text-steel block mb-1">
                  Production Notes
                </span>
                <p className="text-obsidian bg-bone border border-border-light p-3">
                  {draft.customConfig.customerPrintNotes}
                </p>
              </div>
            )}
          </div>

          <div className="lg:col-span-5 bg-white border border-border-light p-6 space-y-4">
            <h2 className="font-display text-xl font-bold text-obsidian">
              Estimated Price Breakdown
            </h2>
            <div className="space-y-2 font-mono text-xs">
              <div className="flex justify-between text-ash">
                <span>Unit Estimate</span>
                <span>
                  {formatMoney(
                    draft.unitPriceMinor,
                    draft.currencySymbol,
                    draft.currencyCode
                  )}
                </span>
              </div>
              <div className="flex justify-between text-ash">
                <span>Quantity</span>
                <span>× {draft.quantity}</span>
              </div>
              <div className="border-t border-border-light pt-3 flex justify-between text-base font-bold text-obsidian">
                <span>Line Total</span>
                <span>
                  {formatMoney(
                    draft.unitPriceMinor * draft.quantity,
                    draft.currencySymbol,
                    draft.currencyCode
                  )}
                </span>
              </div>
            </div>

            {error && (
              <div className="p-3 border border-red-400 bg-red-50 text-red-900 text-xs">
                {error}
              </div>
            )}

            {addedSuccess && (
              <div className="p-3 border border-obsidian bg-acid-lime/30 text-obsidian text-xs flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-semibold">
                  <CheckCircle2 className="w-4 h-4" /> Added to your bag
                </span>
                <button
                  type="button"
                  onClick={() => router.push("/cart")}
                  className="font-mono font-bold underline"
                >
                  Open Bag →
                </button>
              </div>
            )}

            <div className="space-y-2.5 pt-2">
              <button
                type="button"
                disabled={submitting || isAnimating}
                onClick={handlePutInBag}
                className="w-full py-4 bg-obsidian text-pearl font-mono text-xs uppercase tracking-[0.16em] flex items-center justify-center gap-2 hover:bg-charcoal disabled:opacity-50"
              >
                <ShoppingBag className="w-4 h-4 text-acid-lime" />
                {submitting ? "Folding into Bag..." : "PUT IT IN THE BAG"}
              </button>

              <Link
                href="/customizer?resume=1"
                className="block text-center py-3 border border-obsidian font-mono text-xs uppercase tracking-wider text-obsidian hover:bg-off-white"
              >
                Return to Editor
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
