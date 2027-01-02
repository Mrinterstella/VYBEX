"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  Calculator,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  MessageCircle,
  RotateCcw,
  Ruler,
  Send,
  TrendingUp,
} from "lucide-react";
import {
  BULK_COLORS,
  BULK_FITS,
  BULK_METHOD_PER_UNIT_DELTA_MINOR,
  BULK_PRINT_SIDES,
  BULK_SIZES,
  DEFAULT_BULK_VOLUME_TIERS,
  calculateBulkQuote,
  type BulkColor,
  type BulkFit,
  type BulkPrintSides,
  type BulkQuoteBreakdown,
  type BulkQuoteLineInput,
  type BulkSize,
  type BulkVolumeTier,
} from "@/lib/bulk-quote";
import {
  CUSTOM_BULK_MIN_SHIRTS,
  PRODUCTION_METHOD_LABELS,
  type ProductionMethod,
} from "@/lib/constants";
import { formatMoney } from "@/lib/pricing";

interface PublicBulkConfig {
  brandName: string;
  minShirts: number;
  baseBlankPriceMinor: number;
  oversizedDeltaMinor: number;
  dualSidePrintFeeMinor: number;
  shippingFlatMinor: number;
  freeShippingThresholdMinor: number;
  currencyCode: string;
  currencySymbol: string;
  rollWidthConfigured: boolean;
  tiers: BulkVolumeTier[];
  pricingIsPlaceholder: boolean;
  whatsappConfigured: boolean;
  productionMethods: Array<{
    code: ProductionMethod;
    label: string;
    unitDeltaMinor: number;
  }>;
}

const FALLBACK_CONFIG: PublicBulkConfig = {
  brandName: "VYBEX",
  minShirts: CUSTOM_BULK_MIN_SHIRTS,
  baseBlankPriceMinor: 99900,
  oversizedDeltaMinor: 15000,
  dualSidePrintFeeMinor: 25000,
  shippingFlatMinor: 9900,
  freeShippingThresholdMinor: 249900,
  currencyCode: "INR",
  currencySymbol: "₹",
  rollWidthConfigured: false,
  tiers: DEFAULT_BULK_VOLUME_TIERS,
  pricingIsPlaceholder: true,
  whatsappConfigured: false,
  productionMethods: (
    ["DTF_ROLL", "DTF_SHEET", "SCREEN_PRINT", "EMBROIDERY"] as ProductionMethod[]
  ).map((code) => ({
    code,
    label: PRODUCTION_METHOD_LABELS[code],
    unitDeltaMinor: BULK_METHOD_PER_UNIT_DELTA_MINOR[code] ?? 0,
  })),
};

const ROW_COMBOS: Array<{ color: BulkColor; fit: BulkFit; label: string; swatch: string }> = [
  { color: "black", fit: "regular", label: "Black · Regular", swatch: "bg-[#151519] border-[#151519]" },
  { color: "black", fit: "oversized", label: "Black · Oversized", swatch: "bg-[#151519] border-[#151519]" },
  { color: "white", fit: "regular", label: "White · Regular", swatch: "bg-[#FAF8F4] border-vx-input-border" },
  { color: "white", fit: "oversized", label: "White · Oversized", swatch: "bg-[#FAF8F4] border-vx-input-border" },
];

const PRINT_SIDE_LABELS: Record<BulkPrintSides, string> = {
  FRONT_ONLY: "Front Only",
  BACK_ONLY: "Back Only",
  BOTH_SIDES: "Front + Back",
};

function makeCellKey(color: BulkColor, fit: BulkFit, size: BulkSize): string {
  return `${color}:${fit}:${size}`;
}

function buildStarterMatrix(): Record<string, number> {
  return {
    [makeCellKey("black", "oversized", "M")]: 2,
    [makeCellKey("black", "oversized", "L")]: 2,
    [makeCellKey("black", "regular", "M")]: 1,
    [makeCellKey("black", "regular", "L")]: 1,
    [makeCellKey("white", "oversized", "M")]: 2,
    [makeCellKey("white", "regular", "L")]: 2,
  };
}

function buildCrew25Matrix(): Record<string, number> {
  return {
    [makeCellKey("black", "oversized", "M")]: 5,
    [makeCellKey("black", "oversized", "L")]: 5,
    [makeCellKey("black", "oversized", "XL")]: 3,
    [makeCellKey("white", "regular", "M")]: 4,
    [makeCellKey("white", "regular", "L")]: 5,
    [makeCellKey("white", "regular", "XL")]: 3,
  };
}

interface SubmissionSuccess {
  id: string;
  reference: string;
  whatsappUrl: string | null;
  whatsappConfigured: boolean;
  breakdown: BulkQuoteBreakdown;
}

export function BulkQuoteCalculator() {
  const [config, setConfig] = useState<PublicBulkConfig>(FALLBACK_CONFIG);
  const [loadingConfig, setLoadingConfig] = useState(true);
  const [matrix, setMatrix] = useState<Record<string, number>>(() => buildStarterMatrix());
  const [printSides, setPrintSides] = useState<BulkPrintSides>("FRONT_ONLY");
  const [productionMethod, setProductionMethod] = useState<ProductionMethod>("DTF_ROLL");
  const [frontWidthCm, setFrontWidthCm] = useState("24");
  const [frontHeightCm, setFrontHeightCm] = useState("30");
  const [backWidthCm, setBackWidthCm] = useState("26");
  const [backHeightCm, setBackHeightCm] = useState("34");
  const [customerNotes, setCustomerNotes] = useState("");

  // Contact submission state
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState<SubmissionSuccess | null>(null);
  const [copied, setCopied] = useState(false);
  const [availability, setAvailability] = useState<{
    overallStatus: string;
    note: string;
    lines: Array<{
      color: string;
      fit: string;
      size: string;
      requestedQty: number;
      status: string;
    }>;
  } | null>(null);
  const [checkingStock, setCheckingStock] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const res = await fetch("/api/bulk-quotes/config", { cache: "no-store" });
        const json = await res.json();
        if (!cancelled && json?.ok && json.data) {
          setConfig(json.data as PublicBulkConfig);
        }
      } catch {
        // Keep safe defaults for live preview
      } finally {
        if (!cancelled) setLoadingConfig(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  const lines = useMemo<BulkQuoteLineInput[]>(() => {
    const out: BulkQuoteLineInput[] = [];
    for (const color of BULK_COLORS) {
      for (const fit of BULK_FITS) {
        for (const size of BULK_SIZES) {
          const qty = Math.max(0, Math.round(matrix[makeCellKey(color, fit, size)] ?? 0));
          if (qty > 0) {
            out.push({ color, fit, size, quantity: qty });
          }
        }
      }
    }
    return out;
  }, [matrix]);

  const breakdown = useMemo<BulkQuoteBreakdown>(() => {
    const parseDim = (v: string, fallback: number) => {
      const n = Number(v);
      return Number.isFinite(n) && n >= 2 ? n : fallback;
    };
    return calculateBulkQuote(
      {
        lines,
        printSides,
        productionMethod,
        frontWidthCm: parseDim(frontWidthCm, 24),
        frontHeightCm: parseDim(frontHeightCm, 30),
        backWidthCm: parseDim(backWidthCm, 26),
        backHeightCm: parseDim(backHeightCm, 34),
        customerNotes,
      },
      {
        baseBlankPriceMinor: config.baseBlankPriceMinor,
        oversizedDeltaMinor: config.oversizedDeltaMinor,
        dualSidePrintFeeMinor: config.dualSidePrintFeeMinor,
        shippingFlatMinor: config.shippingFlatMinor,
        freeShippingThresholdMinor: config.freeShippingThresholdMinor,
        currencyCode: config.currencyCode,
        currencySymbol: config.currencySymbol,
        // Public calculator never exposes internal roll width cm directly when unconfigured
        rollWidthCm: null,
        rollSafeMarginCm: 1.5,
        tiers: config.tiers,
        pricingIsPlaceholder: config.pricingIsPlaceholder,
      }
    );
  }, [
    lines,
    printSides,
    productionMethod,
    frontWidthCm,
    frontHeightCm,
    backWidthCm,
    backHeightCm,
    customerNotes,
    config,
  ]);

  const money = (minor: number) =>
    formatMoney(minor, config.currencySymbol, config.currencyCode);

  function setCell(color: BulkColor, fit: BulkFit, size: BulkSize, raw: string) {
    const value = raw === "" ? 0 : Math.max(0, Math.min(5000, Math.round(Number(raw) || 0)));
    setMatrix((prev) => ({
      ...prev,
      [makeCellKey(color, fit, size)]: value,
    }));
  }

  async function handleCopySummary() {
    try {
      await navigator.clipboard.writeText(breakdown.summaryText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  async function handleCheckAvailability() {
    if (!breakdown.valid) return;
    setCheckingStock(true);
    try {
      const res = await fetch("/api/bulk-quotes/availability", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lines }),
      });
      const json = await res.json();
      if (json?.ok && json.data) {
        setAvailability({
          overallStatus: json.data.overallStatus,
          note: json.data.note,
          lines: json.data.lines ?? [],
        });
      }
    } catch {
      // Ignore transient check failure
    } finally {
      setCheckingStock(false);
    }
  }

  async function handleSubmitQuote(e: React.FormEvent) {
    e.preventDefault();
    if (!breakdown.valid) {
      setSubmitError(
        `Please add at least ${CUSTOM_BULK_MIN_SHIRTS} shirts total across any mix of colours, fits, and sizes.`
      );
      return;
    }

    setSubmitting(true);
    setSubmitError(null);
    try {
      const res = await fetch("/api/bulk-quotes/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          phone,
          email,
          companyName,
          lines,
          printSides,
          productionMethod,
          frontWidthCm: Number(frontWidthCm) || 24,
          frontHeightCm: Number(frontHeightCm) || 30,
          backWidthCm: Number(backWidthCm) || 26,
          backHeightCm: Number(backHeightCm) || 34,
          customerNotes,
        }),
      });
      const json = await res.json();
      if (!json?.ok) {
        setSubmitError(json?.error || "Could not submit your bulk quote request.");
      } else {
        setSubmitted(json.data as SubmissionSuccess);
      }
    } catch {
      setSubmitError("Network error while submitting quote. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  const minProgressPct = Math.min(
    100,
    Math.round((breakdown.totalShirts / CUSTOM_BULK_MIN_SHIRTS) * 100)
  );

  return (
    <section
      aria-label="Smart Bulk Quote Calculator"
      className="border border-vx-divider bg-vx-surface"
    >
      {/* Header strip */}
      <div className="bg-vx-surface-elevated text-vx-heading px-6 py-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-vx-divider">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.22em] text-vx-accent">
            <Calculator className="w-3.5 h-3.5" />
            Smart Bulk Quote Calculator
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-vx-heading">
            Instant Estimate — Mix Colours, Fits &amp; Sizes
          </h2>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              setMatrix(buildStarterMatrix());
              setSubmitted(null);
            }}
            className="px-3 py-1.5 border border-vx-input-border bg-vx-surface font-mono text-[10px] uppercase tracking-wider text-vx-heading hover:border-vx-accent hover:text-vx-accent transition-colors"
          >
            Starter Mix (10)
          </button>
          <button
            type="button"
            onClick={() => {
              setMatrix(buildCrew25Matrix());
              setSubmitted(null);
            }}
            className="px-3 py-1.5 border border-vx-input-border bg-vx-surface font-mono text-[10px] uppercase tracking-wider text-vx-heading hover:border-vx-accent hover:text-vx-accent transition-colors"
          >
            Crew Run (25)
          </button>
          <button
            type="button"
            onClick={() => {
              setMatrix({});
              setSubmitted(null);
            }}
            className="inline-flex items-center gap-1 px-3 py-1.5 border border-vx-divider bg-vx-surface font-mono text-[10px] uppercase tracking-wider text-vx-muted hover:text-vx-heading hover:border-vx-input-border transition-colors"
          >
            <RotateCcw className="w-3 h-3" /> Clear
          </button>
        </div>
      </div>

      {/* Volume tiers banner */}
      <div className="border-b border-vx-divider bg-vx-surface-elevated/60 px-6 py-3 overflow-x-auto">
        <div className="flex items-center gap-3 min-w-max">
          <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-vx-muted shrink-0">
            Volume Tiers
          </span>
          {config.tiers.map((tier) => {
            const isActive =
              breakdown.valid &&
              breakdown.activeTier?.minQty === tier.minQty &&
              breakdown.activeTier?.discountPercent === tier.discountPercent;
            return (
              <div
                key={`${tier.minQty}-${tier.maxQty ?? "plus"}`}
                className={`px-2.5 py-1 border font-mono text-[10px] uppercase tracking-wider whitespace-nowrap transition-colors tabular-nums ${
                  isActive
                    ? "bg-vx-accent text-vx-accent-ink border-vx-accent font-bold"
                    : "bg-vx-surface text-vx-muted border-vx-divider"
                }`}
              >
                {tier.minQty}
                {tier.maxQty === null ? "+" : `–${tier.maxQty}`}: {tier.discountPercent}% off
              </div>
            );
          })}
          {loadingConfig && (
            <span className="font-mono text-[10px] text-vx-muted">Syncing live studio rates…</span>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12">
        {/* Left: Matrix & Options */}
        <div className="xl:col-span-7 p-6 space-y-8 border-b xl:border-b-0 xl:border-r border-vx-divider">
          {/* Quantity Matrix */}
          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2">
              <div>
                <h3 className="font-display text-lg font-bold text-vx-heading">
                  1. Garment Quantity Matrix
                </h3>
                <p className="text-xs text-vx-muted">
                  Minimum <span className="font-semibold text-vx-heading">{CUSTOM_BULK_MIN_SHIRTS} shirts total</span> combined across any colours, fits, and sizes.
                </p>
              </div>
              <div className="font-mono text-xs uppercase tracking-wider text-vx-heading tabular-nums">
                Total:{" "}
                <span className={breakdown.valid ? "font-bold text-emerald-700" : "font-bold text-red-700"}>
                  {breakdown.totalShirts}
                </span>{" "}
                / {CUSTOM_BULK_MIN_SHIRTS} min
              </div>
            </div>

            {/* Minimum progress bar */}
            <div className="space-y-1.5">
              <div className="h-2 w-full bg-vx-surface-elevated border border-vx-divider overflow-hidden">
                <div
                  className={`h-full transition-all duration-300 ${
                    breakdown.valid ? "bg-vx-accent" : "bg-amber-500"
                  }`}
                  style={{ width: `${minProgressPct}%` }}
                />
              </div>
              {!breakdown.valid ? (
                <div className="flex items-start gap-2 text-xs text-red-800 bg-red-50 border border-red-200 px-3 py-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>
                    Add{" "}
                    <strong>
                      {CUSTOM_BULK_MIN_SHIRTS - breakdown.totalShirts} more shirt
                      {CUSTOM_BULK_MIN_SHIRTS - breakdown.totalShirts === 1 ? "" : "s"}
                    </strong>{" "}
                    in any colour, fit, or size to unlock bulk pricing (minimum{" "}
                    {CUSTOM_BULK_MIN_SHIRTS} total).
                  </span>
                </div>
              ) : (
                breakdown.nextTier &&
                breakdown.shirtsToNextTier !== null && (
                  <div className="flex items-center gap-2 text-xs text-vx-heading bg-vx-surface-elevated border border-vx-divider px-3 py-2">
                    <TrendingUp className="w-3.5 h-3.5 shrink-0 text-vx-accent" />
                    <span>
                      Add <strong>{breakdown.shirtsToNextTier} more shirt{breakdown.shirtsToNextTier === 1 ? "" : "s"}</strong>{" "}
                      to unlock <strong>{breakdown.nextTier.label} ({breakdown.nextTier.discountPercent}% off)</strong>.
                    </span>
                  </div>
                )
              )}
            </div>

            <div className="overflow-x-auto border border-vx-divider">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-vx-surface-elevated border-b border-vx-divider">
                    <th className="px-3 py-2.5 font-mono text-[10px] uppercase tracking-wider text-vx-muted">
                      Colour · Fit
                    </th>
                    {BULK_SIZES.map((size) => (
                      <th
                        key={size}
                        className="px-2 py-2.5 font-mono text-[10px] uppercase tracking-wider text-vx-muted text-center"
                      >
                        {size}
                      </th>
                    ))}
                    <th className="px-3 py-2.5 font-mono text-[10px] uppercase tracking-wider text-vx-muted text-right">
                      Row
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-vx-divider">
                  {ROW_COMBOS.map((row) => {
                    const rowSum = BULK_SIZES.reduce(
                      (sum, size) => sum + (matrix[makeCellKey(row.color, row.fit, size)] ?? 0),
                      0
                    );
                    return (
                      <tr key={`${row.color}-${row.fit}`} className="hover:bg-vx-surface-elevated/40">
                        <td className="px-3 py-2.5 whitespace-nowrap">
                          <div className="flex items-center gap-2">
                            <span
                              className={`w-3.5 h-3.5 border shrink-0 ${row.swatch}`}
                              aria-hidden="true"
                            />
                            <span className="text-xs font-medium text-vx-heading">
                              {row.label}
                            </span>
                            {row.fit === "oversized" && config.oversizedDeltaMinor > 0 && (
                              <span className="font-mono text-[9px] text-vx-muted tabular-nums">
                                (+{money(config.oversizedDeltaMinor)})
                              </span>
                            )}
                          </div>
                        </td>
                        {BULK_SIZES.map((size) => {
                          const key = makeCellKey(row.color, row.fit, size);
                          const val = matrix[key] ?? 0;
                          return (
                            <td key={size} className="px-1.5 py-2 text-center">
                              <input
                                type="number"
                                min={0}
                                max={5000}
                                aria-label={`${row.label} size ${size} quantity`}
                                value={val === 0 ? "" : val}
                                placeholder="0"
                                onChange={(e) => setCell(row.color, row.fit, size, e.target.value)}
                                className="w-14 border border-vx-input-border bg-vx-surface px-2 py-1.5 text-center font-mono text-xs text-vx-text tabular-nums focus:outline-none focus:border-vx-accent"
                              />
                            </td>
                          );
                        })}
                        <td className="px-3 py-2.5 text-right font-mono text-xs font-semibold text-vx-heading tabular-nums">
                          {rowSum}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Print Sides & Production Method */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2.5">
              <h3 className="font-display text-base font-bold text-vx-heading">
                2. Print Placement
              </h3>
              <div className="grid grid-cols-1 gap-2">
                {BULK_PRINT_SIDES.map((side) => {
                  const active = printSides === side;
                  return (
                    <button
                      key={side}
                      type="button"
                      onClick={() => setPrintSides(side)}
                      className={`flex items-center justify-between px-3.5 py-2.5 border text-left text-xs transition-colors ${
                        active
                          ? "bg-vx-accent text-vx-accent-ink border-vx-accent font-bold"
                          : "bg-vx-surface text-vx-text border-vx-divider hover:border-vx-accent"
                      }`}
                    >
                      <span className="font-medium">{PRINT_SIDE_LABELS[side]}</span>
                      {side === "BOTH_SIDES" && (
                        <span
                          className={`font-mono text-[10px] tabular-nums ${
                            active ? "text-vx-accent-ink/90" : "text-vx-muted"
                          }`}
                        >
                          +{money(config.dualSidePrintFeeMinor)}/pc
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2.5">
              <h3 className="font-display text-base font-bold text-vx-heading">
                3. Production Method
              </h3>
              <div className="grid grid-cols-1 gap-2">
                {config.productionMethods.map((m) => {
                  const active = productionMethod === m.code;
                  const deltaLabel =
                    m.unitDeltaMinor === 0
                      ? "Included"
                      : m.unitDeltaMinor > 0
                        ? `+${money(m.unitDeltaMinor)}/pc`
                        : `${money(m.unitDeltaMinor)}/pc`;
                  return (
                    <button
                      key={m.code}
                      type="button"
                      onClick={() => setProductionMethod(m.code)}
                      className={`flex items-center justify-between px-3.5 py-2.5 border text-left text-xs transition-colors ${
                        active
                          ? "bg-vx-accent text-vx-accent-ink border-vx-accent font-bold"
                          : "bg-vx-surface text-vx-text border-vx-divider hover:border-vx-accent"
                      }`}
                    >
                      <span className="font-medium">{m.label}</span>
                      <span
                        className={`font-mono text-[10px] tabular-nums ${
                          active ? "text-vx-accent-ink/90" : "text-vx-muted"
                        }`}
                      >
                        {deltaLabel}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Optional Print Dimensions & Notes */}
          <div className="space-y-4 pt-2 border-t border-vx-divider">
            <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-wider text-vx-muted">
              <Ruler className="w-3.5 h-3.5" /> Optional Artwork Dimensions (cm)
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {(printSides === "FRONT_ONLY" || printSides === "BOTH_SIDES") && (
                <>
                  <label className="space-y-1">
                    <span className="block font-mono text-[10px] uppercase text-vx-muted">Front W</span>
                    <input
                      type="number"
                      min={2}
                      max={60}
                      value={frontWidthCm}
                      onChange={(e) => setFrontWidthCm(e.target.value)}
                      className="w-full border border-vx-input-border bg-vx-surface-elevated px-2.5 py-1.5 font-mono text-xs text-vx-text tabular-nums focus:outline-none focus:border-vx-accent"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="block font-mono text-[10px] uppercase text-vx-muted">Front H</span>
                    <input
                      type="number"
                      min={2}
                      max={80}
                      value={frontHeightCm}
                      onChange={(e) => setFrontHeightCm(e.target.value)}
                      className="w-full border border-vx-input-border bg-vx-surface-elevated px-2.5 py-1.5 font-mono text-xs text-vx-text tabular-nums focus:outline-none focus:border-vx-accent"
                    />
                  </label>
                </>
              )}
              {(printSides === "BACK_ONLY" || printSides === "BOTH_SIDES") && (
                <>
                  <label className="space-y-1">
                    <span className="block font-mono text-[10px] uppercase text-vx-muted">Back W</span>
                    <input
                      type="number"
                      min={2}
                      max={60}
                      value={backWidthCm}
                      onChange={(e) => setBackWidthCm(e.target.value)}
                      className="w-full border border-vx-input-border bg-vx-surface-elevated px-2.5 py-1.5 font-mono text-xs text-vx-text tabular-nums focus:outline-none focus:border-vx-accent"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="block font-mono text-[10px] uppercase text-vx-muted">Back H</span>
                    <input
                      type="number"
                      min={2}
                      max={80}
                      value={backHeightCm}
                      onChange={(e) => setBackHeightCm(e.target.value)}
                      className="w-full border border-vx-input-border bg-vx-surface-elevated px-2.5 py-1.5 font-mono text-xs text-vx-text tabular-nums focus:outline-none focus:border-vx-accent"
                    />
                  </label>
                </>
              )}
            </div>
            <div>
              <label
                htmlFor="bulk-quote-notes"
                className="block font-mono text-[10px] uppercase tracking-wider text-vx-muted mb-1"
              >
                Artwork / Deadline Notes (Optional)
              </label>
              <textarea
                id="bulk-quote-notes"
                rows={2}
                value={customerNotes}
                onChange={(e) => setCustomerNotes(e.target.value)}
                placeholder="Target event date, Pantone references, individual name numbering, etc."
                className="w-full border border-vx-input-border bg-vx-surface-elevated px-3 py-2 text-xs text-vx-text focus:outline-none focus:border-vx-accent"
              />
            </div>
          </div>
        </div>

        {/* Right: Live Quote Breakdown + Submit */}
        <div className="xl:col-span-5 bg-vx-surface-elevated/50 p-6 flex flex-col justify-between gap-6">
          <div className="space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-vx-muted">
                  Live Estimate
                </div>
                <div className="font-display text-3xl font-bold text-vx-heading mt-0.5 tabular-nums">
                  {money(breakdown.estimatedTotalMinor)}
                </div>
                <div className="font-mono text-[11px] text-vx-muted mt-0.5 tabular-nums">
                  {breakdown.totalShirts > 0
                    ? `${money(breakdown.averageUnitPriceMinor)} avg / shirt · ${breakdown.totalShirts} pcs`
                    : "Enter quantities to calculate"}
                </div>
              </div>
              <button
                type="button"
                onClick={handleCopySummary}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-vx-input-border bg-vx-surface font-mono text-[10px] uppercase tracking-wider text-vx-heading hover:bg-vx-accent hover:text-vx-accent-ink hover:border-vx-accent transition-colors shrink-0"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? "Copied" : "Copy Quote"}
              </button>
            </div>

            {config.pricingIsPlaceholder && (
              <div className="text-[11px] font-mono bg-vx-surface border border-vx-divider px-3 py-2 text-vx-muted">
                Studio rate card is currently indicative. Final pricing is confirmed personally on WhatsApp after artwork review.
              </div>
            )}

            {/* Split chips */}
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="bg-vx-surface border border-vx-divider p-3">
                <div className="font-mono text-[10px] uppercase text-vx-muted">Colour Split</div>
                <div className="font-mono font-semibold text-vx-heading mt-1 tabular-nums">
                  Blk {breakdown.colorSplit.black} · Wht {breakdown.colorSplit.white}
                </div>
              </div>
              <div className="bg-vx-surface border border-vx-divider p-3">
                <div className="font-mono text-[10px] uppercase text-vx-muted">Fit Split</div>
                <div className="font-mono font-semibold text-vx-heading mt-1 tabular-nums">
                  Reg {breakdown.fitSplit.regular} · Ovs {breakdown.fitSplit.oversized}
                </div>
              </div>
            </div>

            {/* Itemized ledger */}
            <dl className="bg-vx-surface border border-vx-divider divide-y divide-vx-divider text-xs">
              <div className="flex justify-between px-3.5 py-2">
                <dt className="text-vx-muted">Blanks ({breakdown.totalShirts} × {money(config.baseBlankPriceMinor)})</dt>
                <dd className="font-mono text-vx-heading tabular-nums">{money(breakdown.blanksSubtotalMinor)}</dd>
              </div>
              {breakdown.fitSurchargeMinor > 0 && (
                <div className="flex justify-between px-3.5 py-2">
                  <dt className="text-vx-muted">Oversized fit surcharge ({breakdown.fitSplit.oversized} pcs)</dt>
                  <dd className="font-mono text-vx-heading tabular-nums">{money(breakdown.fitSurchargeMinor)}</dd>
                </div>
              )}
              {breakdown.printFeeSubtotalMinor > 0 && (
                <div className="flex justify-between px-3.5 py-2">
                  <dt className="text-vx-muted">Second-side print ({breakdown.totalShirts} pcs)</dt>
                  <dd className="font-mono text-vx-heading tabular-nums">{money(breakdown.printFeeSubtotalMinor)}</dd>
                </div>
              )}
              {breakdown.methodAdjustmentMinor !== 0 && (
                <div className="flex justify-between px-3.5 py-2">
                  <dt className="text-vx-muted">{PRODUCTION_METHOD_LABELS[productionMethod]} adjustment</dt>
                  <dd className="font-mono text-vx-heading tabular-nums">
                    {breakdown.methodAdjustmentMinor > 0 ? "+" : ""}
                    {money(breakdown.methodAdjustmentMinor)}
                  </dd>
                </div>
              )}
              {breakdown.discountMinor > 0 && (
                <div className="flex justify-between px-3.5 py-2 bg-vx-accent/15">
                  <dt className="font-medium text-vx-heading">
                    Volume discount ({breakdown.discountPercent}% · {breakdown.activeTier?.label})
                  </dt>
                  <dd className="font-mono font-bold text-vx-heading tabular-nums">
                    −{money(breakdown.discountMinor)}
                  </dd>
                </div>
              )}
              <div className="flex justify-between px-3.5 py-2">
                <dt className="text-vx-muted">Estimated shipping</dt>
                <dd className="font-mono text-vx-heading tabular-nums">
                  {breakdown.totalShirts === 0
                    ? money(0)
                    : breakdown.estimatedShippingMinor === 0
                      ? "FREE"
                      : money(breakdown.estimatedShippingMinor)}
                </dd>
              </div>
              <div className="flex justify-between px-3.5 py-2.5 bg-vx-accent text-vx-accent-ink font-semibold">
                <dt>Estimated Total</dt>
                <dd className="font-mono tabular-nums">{money(breakdown.estimatedTotalMinor)}</dd>
              </div>
            </dl>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[11px] font-mono text-vx-muted">
              <span className="inline-flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5" />
                Est. {breakdown.estimatedTurnaroundDays.min}–{breakdown.estimatedTurnaroundDays.max} business days
              </span>
              {productionMethod === "DTF_ROLL" && (
                <span className="inline-flex items-center gap-1.5">
                  <Ruler className="w-3.5 h-3.5" />
                  {config.rollWidthConfigured
                    ? "DTF roll length calculated on submission"
                    : "Roll width confirmed in studio"}
                </span>
              )}
            </div>

            {/* Live Stock Readiness Check (does NOT reserve stock) */}
            <div className="bg-vx-surface border border-vx-divider p-3.5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-[10px] uppercase tracking-wider text-vx-heading font-semibold">
                  Stock Readiness
                </span>
                <button
                  type="button"
                  disabled={!breakdown.valid || checkingStock}
                  onClick={handleCheckAvailability}
                  className="px-2.5 py-1 border border-vx-input-border font-mono text-[10px] uppercase tracking-wider text-vx-heading hover:bg-vx-accent hover:text-vx-accent-ink hover:border-vx-accent disabled:opacity-40 transition-colors"
                >
                  {checkingStock ? "Checking…" : "Check Availability"}
                </button>
              </div>
              {availability ? (
                <div className="space-y-1 text-[11px]">
                  <div className="font-mono font-bold text-vx-heading">
                    Status:{" "}
                    {availability.overallStatus === "READY"
                      ? "READY — Mixed run appears available"
                      : availability.overallStatus === "PARTIAL"
                        ? "LOW STOCK — Confirm soon"
                        : "STUDIO CHECK REQUIRED"}
                  </div>
                  <p className="text-vx-muted">{availability.note}</p>
                </div>
              ) : (
                <p className="text-[11px] text-vx-muted">
                  Quotes do not reserve stock. Check readiness before submitting, and stock is allocated upon WhatsApp confirmation.
                </p>
              )}
            </div>
          </div>

          {/* Submit Quote Box */}
          {submitted ? (
            <div className="border border-vx-accent bg-vx-surface p-5 space-y-3">
              <div className="inline-flex items-center gap-2 bg-vx-accent text-vx-accent-ink px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-wider">
                <CheckCircle2 className="w-3.5 h-3.5" /> Quote Logged
              </div>
              <div className="font-display text-lg font-bold text-vx-heading">
                Reference: <span className="font-mono">{submitted.reference}</span>
              </div>
              <p className="text-xs text-vx-muted">
                Your itemized estimate for{" "}
                <strong className="text-vx-heading">{submitted.breakdown.totalShirts} shirts</strong> (
                {money(submitted.breakdown.estimatedTotalMinor)}) is saved for our studio team.
                {submitted.breakdown.estimatedRollMeters !== null && (
                  <> Estimated DTF roll: {submitted.breakdown.estimatedRollMeters.toFixed(2)} m.</>
                )}
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                {submitted.whatsappUrl && (
                  <a
                    href={submitted.whatsappUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2 bg-vx-accent text-vx-accent-ink font-mono text-[10px] uppercase tracking-wider font-bold hover:opacity-95"
                  >
                    <MessageCircle className="w-3.5 h-3.5" /> Send on WhatsApp
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => setSubmitted(null)}
                  className="px-4 py-2 border border-vx-input-border font-mono text-[10px] uppercase tracking-wider text-vx-heading hover:bg-vx-surface-elevated"
                >
                  Create Another Quote
                </button>
              </div>
            </div>
          ) : (
            <form
              onSubmit={handleSubmitQuote}
              className="border border-vx-divider bg-vx-surface p-4 space-y-3"
            >
              <div className="font-display text-base font-bold text-vx-heading">
                Save Quote &amp; Confirm on WhatsApp
              </div>
              {submitError && (
                <div className="p-2.5 border border-red-500 bg-red-50 text-red-800 text-xs">
                  {submitError}
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Full name *"
                  aria-label="Full name"
                  className="border border-vx-input-border bg-vx-surface-elevated px-3 py-2 text-xs text-vx-text focus:outline-none focus:border-vx-accent"
                />
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="Phone / WhatsApp *"
                  aria-label="Phone or WhatsApp"
                  className="border border-vx-input-border bg-vx-surface-elevated px-3 py-2 text-xs text-vx-text focus:outline-none focus:border-vx-accent"
                />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Email address *"
                  aria-label="Email address"
                  className="border border-vx-input-border bg-vx-surface-elevated px-3 py-2 text-xs text-vx-text focus:outline-none focus:border-vx-accent"
                />
                <input
                  type="text"
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder="Brand / Team (optional)"
                  aria-label="Brand or team name"
                  className="border border-vx-input-border bg-vx-surface-elevated px-3 py-2 text-xs text-vx-text focus:outline-none focus:border-vx-accent"
                />
              </div>
              <button
                type="submit"
                disabled={submitting || !breakdown.valid}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 bg-vx-accent text-vx-accent-ink font-mono text-xs uppercase tracking-widest font-bold hover:opacity-95 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                <Send className="w-3.5 h-3.5" />
                {submitting
                  ? "Saving Quote…"
                  : breakdown.valid
                    ? `Request Official Quote (${breakdown.totalShirts} pcs)`
                    : `Minimum ${CUSTOM_BULK_MIN_SHIRTS} Shirts Required`}
              </button>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}
