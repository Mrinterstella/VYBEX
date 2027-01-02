"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, CheckCircle2, ShoppingBag } from "lucide-react";
import { RealisticTeeStudio } from "@/components/garment/RealisticTeeStudio";
import { useCart } from "@/components/CartProvider";
import { usePutInBag } from "@/components/cart/PutInBagProvider";
import { sideHasPrintContent } from "@/lib/pricing";
import { hasAnyUploadedArtwork } from "@/lib/studio-layers";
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
  const [activeSide, setActiveSide] = useState<
    "front" | "back" | "leftSleeve" | "rightSleeve"
  >("front");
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
      <div className="min-h-[60vh] vx-bg-gallery flex items-center justify-center px-4 py-20 text-center font-mono text-xs uppercase tracking-[0.18em] text-vx-muted">
        Loading VYBEX Order Studio…
      </div>
    );
  }

  if (!draft) {
    return (
      <div className="min-h-[65vh] vx-bg-gallery flex items-center justify-center px-4 py-20">
        <div className="max-w-3xl mx-auto text-center space-y-5 bg-vx-surface border border-vx-border rounded-[var(--vx-radius)] p-10 shadow-editorial">
          <div className="font-mono text-xs uppercase tracking-[0.22em] text-vx-muted">
            VYBEX Order Studio
          </div>
          <h1 className="font-display text-3xl font-bold text-vx-heading">
            No Saved Custom Design Yet
          </h1>
          <p className="text-sm text-vx-muted">
            Start in the 3D Hologram Studio to place your artwork across front and back.
          </p>
          <Link
            href="/customizer"
            className="inline-block px-6 py-3.5 bg-vx-accent text-vx-accent-ink font-mono text-xs font-bold uppercase tracking-wider rounded-[var(--vx-radius)] hover:opacity-90"
          >
            Open Design Studio
          </Link>
        </div>
      </div>
    );
  }

  const hasAnyUpload = hasAnyUploadedArtwork(draft.customConfig);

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
          await refreshCart(true);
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

  const surfaces = [
    {
      side: "front" as const,
      label: "Front Surface",
      cfg: draft.customConfig.front,
      thumb: draft.frontPreviewDataUrl ?? null,
    },
    {
      side: "back" as const,
      label: "Back Surface",
      cfg: draft.customConfig.back,
      thumb: draft.backPreviewDataUrl ?? null,
    },
    {
      side: "leftSleeve" as const,
      label: "Left Sleeve",
      cfg: draft.customConfig.leftSleeve,
      thumb: null,
    },
    {
      side: "rightSleeve" as const,
      label: "Right Sleeve",
      cfg: draft.customConfig.rightSleeve,
      thumb: null,
    },
  ];

  const activeSurface =
    surfaces.find((s) => s.side === activeSide) ?? surfaces[0];

  return (
    <div className="vx-bg-gallery min-h-screen py-10 text-vx-ink">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-vx-border pb-6">
          <div>
            <Link
              href="/customizer?resume=1"
              className="inline-flex items-center gap-1.5 font-mono text-xs uppercase tracking-wider text-vx-muted hover:text-vx-heading mb-2"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Back to Edit Design
            </Link>
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-vx-heading">
              VYBEX Order Studio — Review &amp; Confirm
            </h1>
          </div>

          <div className="font-mono text-xs bg-vx-surface border border-vx-border px-3.5 py-2 rounded-[var(--vx-radius-sm)]">
            SKU: <span className="font-bold text-vx-heading">{draft.sku}</span>
          </div>
        </div>

        {/* Single Focused Interactive Preview + Compact 4-Surface Tabs */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 bg-vx-surface border border-vx-border rounded-[var(--vx-radius)] p-4 sm:p-5 space-y-4 shadow-editorial">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Garment surfaces">
                {surfaces.map((s) => {
                  const isActive = activeSide === s.side;
                  return (
                    <button
                      key={s.side}
                      type="button"
                      role="tab"
                      data-no-star-border="true"
                      aria-selected={isActive}
                      onClick={() => setActiveSide(s.side)}
                      className={`px-3 py-1.5 font-mono text-[11px] uppercase border transition-colors ${
                        isActive
                          ? "bg-vx-heading text-vx-bg border-vx-heading font-bold"
                          : "bg-vx-surface-2 text-vx-ink border-vx-border hover:border-vx-border-strong"
                      }`}
                    >
                      {s.label.replace(" Surface", "")}
                    </button>
                  );
                })}
              </div>
              <span className="font-mono text-[11px] uppercase text-vx-muted">
                {activeSurface.cfg && sideHasPrintContent(activeSurface.cfg)
                  ? "Printed"
                  : "Blank"}
              </span>
            </div>

            <div
              ref={stageRef}
              className={`h-[340px] sm:h-[400px] w-full rounded-xl border transition-colors duration-200 ${
                draft.isDark
                  ? "vx-stage-black border-[#E4E4C7]"
                  : "vx-stage-white border-[#1E3A6D]"
              }`}
            >
              <RealisticTeeStudio
                isDark={draft.isDark}
                fitCode={draft.fitCode}
                activeSide={activeSide}
                visualMode="realistic"
                frontConfig={draft.customConfig.front}
                backConfig={draft.customConfig.back}
                leftSleeveConfig={draft.customConfig.leftSleeve}
                rightSleeveConfig={draft.customConfig.rightSleeve}
              />
            </div>

            <p
              className="font-mono text-[11px] text-ash truncate"
              title={summarizeSurface(activeSurface.cfg)}
            >
              {activeSurface.label}: {summarizeSurface(activeSurface.cfg)}
            </p>
          </div>

          <div className="lg:col-span-5 grid grid-cols-2 gap-4">
            {surfaces.map((s) => {
              const isPrinted = Boolean(s.cfg && sideHasPrintContent(s.cfg));
              const isSelected = activeSide === s.side;
              return (
                <button
                  key={s.side}
                  type="button"
                  data-no-star-border="true"
                  onClick={() => setActiveSide(s.side)}
                  className={`no-pill text-left rounded-[var(--vx-radius)] bg-vx-surface border p-3.5 space-y-2.5 transition-all ${
                    isSelected
                      ? "border-vx-accent ring-1 ring-vx-accent shadow-editorial"
                      : "border-vx-border hover:border-vx-border-strong"
                  }`}
                >
                  <div className="flex items-center justify-between font-mono text-[10px] uppercase">
                    <span className="text-vx-muted truncate">{s.label.replace(" Surface", "")}</span>
                    <span
                      className={`font-semibold ${
                        isPrinted ? "text-vx-heading" : "text-vx-muted"
                      }`}
                    >
                      {isPrinted ? "Printed" : "Blank"}
                    </span>
                  </div>

                  <div
                    className={`h-24 rounded-lg border flex items-center justify-center overflow-hidden ${
                      draft.isDark
                        ? "vx-stage-black border-[#E4E4C7]"
                        : "vx-stage-white border-[#1E3A6D]"
                    }`}
                  >
                    {s.thumb ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={s.thumb}
                        alt={`${s.label} preview`}
                        className="w-full h-full object-contain"
                      />
                    ) : (
                      <span
                        className={`font-mono text-[10px] uppercase ${
                          draft.isDark ? "text-[#4B3F31]" : "text-zinc-200"
                        }`}
                      >
                        {isPrinted ? "Inspect ↗" : "No print"}
                      </span>
                    )}
                  </div>

                  <p className="font-mono text-[10px] text-vx-muted truncate" title={summarizeSurface(s.cfg)}>
                    {summarizeSurface(s.cfg)}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Specification & Price Breakdown */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-7 bg-vx-surface border border-vx-border rounded-[var(--vx-radius)] p-6 space-y-4 shadow-editorial">
            <h2 className="font-display text-xl font-bold text-vx-heading">
              Garment &amp; Print Configuration
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs font-mono border-y border-vx-border py-4">
              <div>
                <span className="text-vx-muted block uppercase">Garment</span>
                <span className="font-bold text-vx-heading">{draft.productName}</span>
              </div>
              <div>
                <span className="text-vx-muted block uppercase">Colour</span>
                <span className="font-bold text-vx-heading">{draft.colorName}</span>
              </div>
              <div>
                <span className="text-vx-muted block uppercase">Fit &amp; Size</span>
                <span className="font-bold text-vx-heading">
                  {draft.fitName} · {draft.sizeCode}
                </span>
              </div>
              <div>
                <span className="text-vx-muted block uppercase">Quantity</span>
                <span className="font-bold text-vx-heading tabular-nums">{draft.quantity}</span>
              </div>
            </div>

            {draft.customConfig.customerPrintNotes && (
              <div className="text-xs">
                <span className="font-mono uppercase text-vx-muted block mb-1">
                  Production Notes
                </span>
                <p className="text-vx-ink bg-vx-surface-2 border border-vx-border rounded-[var(--vx-radius-sm)] p-3">
                  {draft.customConfig.customerPrintNotes}
                </p>
              </div>
            )}
          </div>

          <div className="lg:col-span-5 bg-vx-surface border border-vx-border rounded-[var(--vx-radius)] p-6 space-y-4 shadow-editorial">
            <h2 className="font-display text-xl font-bold text-vx-heading">
              Ready to Add to Bag
            </h2>
            <div className="space-y-2 font-mono text-xs">
              <div className="flex justify-between text-vx-muted">
                <span>Quantity</span>
                <span className="font-bold text-vx-heading tabular-nums">× {draft.quantity}</span>
              </div>
              <div className="border-t border-vx-border pt-3 text-vx-muted">
                Pricing will be confirmed via WhatsApp before payment.
              </div>
            </div>

            {error && (
              <div className="p-3 border border-red-500/60 bg-red-500/10 text-red-600 dark:text-red-300 text-xs rounded-[var(--vx-radius-sm)]">
                {error}
              </div>
            )}

            {addedSuccess && (
              <div className="p-3 border border-vx-accent bg-vx-accent/15 text-vx-heading text-xs rounded-[var(--vx-radius-sm)] flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-semibold">
                  <CheckCircle2 className="w-4 h-4 text-vx-accent" /> Added to your bag
                </span>
                <button
                  type="button"
                  data-no-star-border="true"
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
                className="w-full py-4 bg-vx-accent text-vx-accent-ink font-mono text-xs font-bold uppercase tracking-[0.16em] flex items-center justify-center gap-2 rounded-[var(--vx-radius)] hover:opacity-90 disabled:opacity-50 transition-opacity"
              >
                <ShoppingBag className="w-4 h-4" />
                {submitting ? "Folding into Bag..." : "PUT IT IN THE BAG"}
              </button>

              <Link
                href="/customizer?resume=1"
                className="block text-center py-3 border border-vx-border-strong font-mono text-xs uppercase tracking-wider text-vx-ink rounded-[var(--vx-radius)] hover:bg-vx-surface-2 transition-colors"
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
