import {
  CUSTOM_BULK_MIN_SHIRTS,
  PRODUCTION_METHOD_LABELS,
  type ProductionMethod,
} from "@/lib/constants";
import { formatMoney } from "@/lib/pricing";

export const BULK_COLORS = ["black", "white"] as const;
export type BulkColor = (typeof BULK_COLORS)[number];

export const BULK_FITS = ["regular", "oversized"] as const;
export type BulkFit = (typeof BULK_FITS)[number];

export const BULK_SIZES = ["S", "M", "L", "XL", "XXL"] as const;
export type BulkSize = (typeof BULK_SIZES)[number];

export const BULK_PRINT_SIDES = [
  "FRONT_ONLY",
  "BACK_ONLY",
  "BOTH_SIDES",
] as const;
export type BulkPrintSides = (typeof BULK_PRINT_SIDES)[number];

export interface BulkVolumeTier {
  minQty: number;
  maxQty: number | null;
  discountPercent: number;
  label: string;
}

export interface BulkQuoteLineInput {
  color: BulkColor;
  fit: BulkFit;
  size: BulkSize;
  quantity: number;
}

export interface BulkQuoteCalculationInput {
  lines: BulkQuoteLineInput[];
  printSides: BulkPrintSides;
  productionMethod: ProductionMethod;
  frontWidthCm?: number;
  frontHeightCm?: number;
  backWidthCm?: number;
  backHeightCm?: number;
  customerNotes?: string;
}

export interface BulkQuotePricingParams {
  baseBlankPriceMinor: number;
  oversizedDeltaMinor: number;
  dualSidePrintFeeMinor: number;
  shippingFlatMinor: number;
  freeShippingThresholdMinor: number;
  currencyCode: string;
  currencySymbol: string;
  rollWidthCm: number | null;
  rollSafeMarginCm: number;
  tiers: BulkVolumeTier[];
  pricingIsPlaceholder: boolean;
}

export interface BulkQuoteBreakdown {
  valid: boolean;
  validationError: string | null;
  minRequiredShirts: number;
  totalShirts: number;
  activeTier: BulkVolumeTier | null;
  nextTier: BulkVolumeTier | null;
  shirtsToNextTier: number | null;
  colorSplit: Record<BulkColor, number>;
  fitSplit: Record<BulkFit, number>;
  sizeSplit: Record<BulkSize, number>;
  printSides: BulkPrintSides;
  productionMethod: ProductionMethod;
  blanksSubtotalMinor: number;
  fitSurchargeMinor: number;
  printFeeSubtotalMinor: number;
  methodAdjustmentMinor: number;
  grossSubtotalMinor: number;
  discountPercent: number;
  discountMinor: number;
  discountedSubtotalMinor: number;
  estimatedShippingMinor: number;
  estimatedTotalMinor: number;
  averageUnitPriceMinor: number;
  estimatedRollMeters: number | null;
  rollWidthConfigured: boolean;
  rollWidthCm: number | null;
  estimatedTurnaroundDays: { min: number; max: number };
  currencyCode: string;
  currencySymbol: string;
  pricingIsPlaceholder: boolean;
  summaryText: string;
}

export const DEFAULT_BULK_VOLUME_TIERS: BulkVolumeTier[] = [
  { minQty: 10, maxQty: 24, discountPercent: 5, label: "Starter Team (10–24)" },
  { minQty: 25, maxQty: 49, discountPercent: 10, label: "Crew Run (25–49)" },
  { minQty: 50, maxQty: 99, discountPercent: 15, label: "Event Drop (50–99)" },
  { minQty: 100, maxQty: 249, discountPercent: 20, label: "Brand Batch (100–249)" },
  { minQty: 250, maxQty: null, discountPercent: 25, label: "Production Scale (250+)" },
];

export const BULK_METHOD_PER_UNIT_DELTA_MINOR: Record<ProductionMethod, number> = {
  DTF_ROLL: 0,
  DTF_SHEET: 2000,
  SCREEN_PRINT: -3000,
  EMBROIDERY: 8500,
};

export const BULK_TIERS_AUDIT_ACTION = "BULK_QUOTE_TIERS_UPDATED";
export const BULK_QUOTE_SUBMITTED_AUDIT_ACTION = "BULK_QUOTE_SUBMITTED";

export function normalizeBulkVolumeTiers(raw?: unknown): BulkVolumeTier[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    return DEFAULT_BULK_VOLUME_TIERS;
  }
  const parsed: BulkVolumeTier[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const obj = item as Record<string, unknown>;
    const minQty = Number(obj.minQty);
    const maxQty =
      obj.maxQty === null || obj.maxQty === undefined || obj.maxQty === ""
        ? null
        : Number(obj.maxQty);
    const discountPercent = Number(obj.discountPercent);
    if (
      !Number.isFinite(minQty) ||
      minQty < CUSTOM_BULK_MIN_SHIRTS ||
      !Number.isFinite(discountPercent) ||
      discountPercent < 0 ||
      discountPercent > 60
    ) {
      continue;
    }
    if (maxQty !== null && (!Number.isFinite(maxQty) || maxQty < minQty)) {
      continue;
    }
    parsed.push({
      minQty: Math.round(minQty),
      maxQty: maxQty === null ? null : Math.round(maxQty),
      discountPercent: Math.round(discountPercent * 10) / 10,
      label:
        typeof obj.label === "string" && obj.label.trim().length > 0
          ? obj.label.trim().slice(0, 60)
          : `${Math.round(minQty)}${maxQty === null ? "+" : `–${Math.round(maxQty)}`}`,
    });
  }
  if (parsed.length === 0) return DEFAULT_BULK_VOLUME_TIERS;
  return parsed.sort((a, b) => a.minQty - b.minQty);
}

export function findVolumeTier(
  totalShirts: number,
  tiers: BulkVolumeTier[]
): {
  activeTier: BulkVolumeTier | null;
  nextTier: BulkVolumeTier | null;
  shirtsToNextTier: number | null;
} {
  const sorted = [...tiers].sort((a, b) => a.minQty - b.minQty);
  let activeTier: BulkVolumeTier | null = null;
  let nextTier: BulkVolumeTier | null = null;

  for (const tier of sorted) {
    const matchesMax = tier.maxQty === null || totalShirts <= tier.maxQty;
    if (totalShirts >= tier.minQty && matchesMax) {
      activeTier = tier;
    } else if (totalShirts < tier.minQty && !nextTier) {
      nextTier = tier;
    }
  }

  return {
    activeTier,
    nextTier,
    shirtsToNextTier: nextTier ? Math.max(0, nextTier.minQty - totalShirts) : null,
  };
}

/**
 * Estimates linear DTF roll meters conservatively.
 * Returns null if rollWidthCm is not configured (never invents a silent 58 cm fallback).
 */
export function estimateDtfRollMeters(params: {
  totalShirts: number;
  printSides: BulkPrintSides;
  productionMethod: ProductionMethod;
  frontWidthCm: number;
  frontHeightCm: number;
  backWidthCm: number;
  backHeightCm: number;
  rollWidthCm: number | null;
  rollSafeMarginCm: number;
}): number | null {
  if (params.productionMethod !== "DTF_ROLL") return null;
  if (
    params.rollWidthCm === null ||
    !Number.isFinite(params.rollWidthCm) ||
    params.rollWidthCm <= 0
  ) {
    return null;
  }
  if (params.totalShirts <= 0) return 0;

  const usableWidthCm = Math.max(10, params.rollWidthCm - Math.max(0, params.rollSafeMarginCm) * 2);
  const gapCm = 1.5;

  const sideLengthCm = (w: number, h: number) => {
    const clampedW = Math.max(2, Math.min(w, usableWidthCm));
    const clampedH = Math.max(2, h);
    const perRow = Math.max(1, Math.floor((usableWidthCm + gapCm) / (clampedW + gapCm)));
    const rows = Math.ceil(params.totalShirts / perRow);
    return rows * (clampedH + gapCm);
  };

  let totalCm = 0;
  if (params.printSides === "FRONT_ONLY" || params.printSides === "BOTH_SIDES") {
    totalCm += sideLengthCm(params.frontWidthCm, params.frontHeightCm);
  }
  if (params.printSides === "BACK_ONLY" || params.printSides === "BOTH_SIDES") {
    totalCm += sideLengthCm(params.backWidthCm, params.backHeightCm);
  }

  return Math.round((totalCm / 100) * 100) / 100;
}

export function estimateTurnaroundBusinessDays(
  totalShirts: number,
  method: ProductionMethod
): { min: number; max: number } {
  let min = 3;
  let max = 5;
  if (totalShirts >= 50) {
    min = 5;
    max = 8;
  }
  if (totalShirts >= 100) {
    min = 7;
    max = 12;
  }
  if (totalShirts >= 250) {
    min = 10;
    max = 16;
  }
  if (method === "EMBROIDERY" || method === "SCREEN_PRINT") {
    min += 2;
    max += 3;
  }
  return { min, max };
}

export function buildQuoteReference(date = new Date(), suffix?: string): string {
  const yyyy = date.getUTCFullYear();
  const mm = String(date.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(date.getUTCDate()).padStart(2, "0");
  const tail = (suffix ?? Math.random().toString(36).slice(2, 6)).toUpperCase().slice(0, 6);
  return `VBQ-${yyyy}${mm}${dd}-${tail}`;
}

export function calculateBulkQuote(
  input: BulkQuoteCalculationInput,
  pricing: BulkQuotePricingParams
): BulkQuoteBreakdown {
  const colorSplit: Record<BulkColor, number> = { black: 0, white: 0 };
  const fitSplit: Record<BulkFit, number> = { regular: 0, oversized: 0 };
  const sizeSplit: Record<BulkSize, number> = { S: 0, M: 0, L: 0, XL: 0, XXL: 0 };

  let totalShirts = 0;
  for (const line of input.lines) {
    const qty = Math.max(0, Math.round(Number(line.quantity) || 0));
    if (qty <= 0) continue;
    totalShirts += qty;
    colorSplit[line.color] += qty;
    fitSplit[line.fit] += qty;
    sizeSplit[line.size] += qty;
  }

  const valid = totalShirts >= CUSTOM_BULK_MIN_SHIRTS;
  const validationError = valid
    ? null
    : `Custom bulk orders require at least ${CUSTOM_BULK_MIN_SHIRTS} shirts total across mixed colours, fits, and sizes (currently ${totalShirts}).`;

  const { activeTier, nextTier, shirtsToNextTier } = findVolumeTier(
    totalShirts,
    pricing.tiers
  );

  const blanksSubtotalMinor = totalShirts * Math.max(0, pricing.baseBlankPriceMinor);
  const fitSurchargeMinor =
    fitSplit.oversized * Math.max(0, pricing.oversizedDeltaMinor);
  const dualSideCount = input.printSides === "BOTH_SIDES" ? totalShirts : 0;
  const printFeeSubtotalMinor =
    dualSideCount * Math.max(0, pricing.dualSidePrintFeeMinor);
  const methodDelta = BULK_METHOD_PER_UNIT_DELTA_MINOR[input.productionMethod] ?? 0;
  const methodAdjustmentMinor = totalShirts * methodDelta;

  const grossSubtotalMinor = Math.max(
    0,
    blanksSubtotalMinor + fitSurchargeMinor + printFeeSubtotalMinor + methodAdjustmentMinor
  );

  const discountPercent = valid && activeTier ? activeTier.discountPercent : 0;
  const discountMinor = Math.round((grossSubtotalMinor * discountPercent) / 100);
  const discountedSubtotalMinor = Math.max(0, grossSubtotalMinor - discountMinor);

  const estimatedShippingMinor =
    totalShirts <= 0
      ? 0
      : pricing.freeShippingThresholdMinor > 0 &&
          discountedSubtotalMinor >= pricing.freeShippingThresholdMinor
        ? 0
        : Math.max(0, pricing.shippingFlatMinor);

  const estimatedTotalMinor = discountedSubtotalMinor + estimatedShippingMinor;
  const averageUnitPriceMinor =
    totalShirts > 0 ? Math.round(discountedSubtotalMinor / totalShirts) : 0;

  const rollWidthConfigured =
    typeof pricing.rollWidthCm === "number" &&
    Number.isFinite(pricing.rollWidthCm) &&
    pricing.rollWidthCm > 0;

  const estimatedRollMeters = estimateDtfRollMeters({
    totalShirts,
    printSides: input.printSides,
    productionMethod: input.productionMethod,
    frontWidthCm: input.frontWidthCm ?? 24,
    frontHeightCm: input.frontHeightCm ?? 30,
    backWidthCm: input.backWidthCm ?? 26,
    backHeightCm: input.backHeightCm ?? 34,
    rollWidthCm: rollWidthConfigured ? pricing.rollWidthCm : null,
    rollSafeMarginCm: pricing.rollSafeMarginCm,
  });

  const estimatedTurnaroundDays = estimateTurnaroundBusinessDays(
    totalShirts,
    input.productionMethod
  );

  const printLabel =
    input.printSides === "BOTH_SIDES"
      ? "Front + Back"
      : input.printSides === "BACK_ONLY"
        ? "Back Only"
        : "Front Only";

  const sizeSummary = BULK_SIZES.filter((s) => sizeSplit[s] > 0)
    .map((s) => `${s}:${sizeSplit[s]}`)
    .join(", ");

  const money = (m: number) =>
    formatMoney(m, pricing.currencySymbol, pricing.currencyCode);

  const summaryText = [
    `*VYBEX SMART BULK QUOTE ESTIMATE*`,
    `Total Shirts: ${totalShirts} (min ${CUSTOM_BULK_MIN_SHIRTS} across mixed colours/sizes)`,
    `Colours: Black ${colorSplit.black} | White ${colorSplit.white}`,
    `Fits: Regular ${fitSplit.regular} | Oversized ${fitSplit.oversized}`,
    sizeSummary ? `Sizes: ${sizeSummary}` : "",
    `Method: ${PRODUCTION_METHOD_LABELS[input.productionMethod]} | Print: ${printLabel}`,
    estimatedRollMeters !== null
      ? `Est. DTF Roll Length: ${estimatedRollMeters.toFixed(2)} m`
      : "",
    activeTier
      ? `Volume Tier: ${activeTier.label} (${discountPercent}% off)`
      : "",
    `Subtotal (after discount): ${money(discountedSubtotalMinor)}`,
    `Est. Avg / Shirt: ${money(averageUnitPriceMinor)}`,
    `Est. Shipping: ${estimatedShippingMinor === 0 ? "FREE" : money(estimatedShippingMinor)}`,
    `Est. Total: ${money(estimatedTotalMinor)}`,
    `Est. Turnaround: ${estimatedTurnaroundDays.min}–${estimatedTurnaroundDays.max} business days`,
    input.customerNotes?.trim() ? `Notes: ${input.customerNotes.trim()}` : "",
    `_Estimate pending final artwork inspection & WhatsApp confirmation._`,
  ]
    .filter(Boolean)
    .join("\n");

  return {
    valid,
    validationError,
    minRequiredShirts: CUSTOM_BULK_MIN_SHIRTS,
    totalShirts,
    activeTier,
    nextTier,
    shirtsToNextTier,
    colorSplit,
    fitSplit,
    sizeSplit,
    printSides: input.printSides,
    productionMethod: input.productionMethod,
    blanksSubtotalMinor,
    fitSurchargeMinor,
    printFeeSubtotalMinor,
    methodAdjustmentMinor,
    grossSubtotalMinor,
    discountPercent,
    discountMinor,
    discountedSubtotalMinor,
    estimatedShippingMinor,
    estimatedTotalMinor,
    averageUnitPriceMinor,
    estimatedRollMeters,
    rollWidthConfigured,
    rollWidthCm: rollWidthConfigured ? pricing.rollWidthCm : null,
    estimatedTurnaroundDays,
    currencyCode: pricing.currencyCode,
    currencySymbol: pricing.currencySymbol,
    pricingIsPlaceholder: pricing.pricingIsPlaceholder,
    summaryText,
  };
}
