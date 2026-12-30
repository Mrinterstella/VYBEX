import {
  ORDER_STATUSES,
  PRODUCTION_METHODS,
  PRODUCTION_STAGES,
  type ProductionMethod,
  type ProductionStage,
} from "@/lib/constants";
import type { InventoryOverviewMetrics, StockMovementRecord } from "@/lib/inventory";

export const BI_RANGE_PRESETS = ["7d", "30d", "90d", "365d", "all", "custom"] as const;
export type BiRangePreset = (typeof BI_RANGE_PRESETS)[number];

export const BI_GRANULARITIES = ["day", "week", "month", "year"] as const;
export type BiGranularity = (typeof BI_GRANULARITIES)[number];

export interface BiDateRange {
  preset: BiRangePreset;
  granularity: BiGranularity;
  from: Date | null;
  to: Date | null;
  prevFrom: Date | null;
  prevTo: Date | null;
  label: string;
}

export interface BiOrderInput {
  id: string;
  reference: string;
  status: string;
  paymentStatus: string;
  subtotalMinor: number;
  shippingMinor: number;
  totalMinor: number;
  currencyCode: string;
  city: string;
  customerEmail: string;
  customerPhone: string;
  createdAt: Date;
  items: Array<{
    productId: string;
    productName: string;
    sku: string;
    colorName: string;
    fitName: string;
    sizeCode: string;
    quantity: number;
    lineTotalMinor: number;
  }>;
}

export interface BiQuoteInput {
  id: string;
  status: string;
  estimatedQty: number | null;
  createdAt: Date;
  estimatedTotalMinor: number | null;
  discountTierLabel: string | null;
  discountPercent: number | null;
}

export interface BiProductionJobInput {
  qcStatus: string;
  physicalWidthCm: number;
  physicalHeightCm: number;
  exportedAt: Date | null;
  createdAt: Date;
}

export interface BiProductionOrderMetaInput {
  stage: ProductionStage;
  productionMethod: ProductionMethod;
  isDelayed: boolean;
}

export interface BiFinancialSummary {
  grossOrderValueMinor: number;
  confirmedPaidRevenueMinor: number;
  pendingConfirmationMinor: number;
  outstandingUnpaidMinor: number;
  cancelledOrderValueMinor: number;
  averageOrderValueMinor: number | null;
  estimatedProductionCostMinor: number;
  estimatedGrossMarginMinor: number;
  totalPrintAreaSqCm: number;
  costsArePlaceholder: boolean;
  paymentGatewayEnabled: boolean;
  note: string;
}

export interface BiTimeBucket {
  key: string;
  label: string;
  orders: number;
  units: number;
  grossOrderValueMinor: number;
  confirmedPaidMinor: number;
}

export interface BiProductPerformanceRow {
  productId: string;
  productName: string;
  unitsSold: number;
  revenueMinor: number;
  orderCount: number;
  savedDesignCount: number;
  popularityScore: number;
  ratingVerified: boolean;
  averageRating: null;
  reviewCount: 0;
}

export interface BiVariantPerformanceRow {
  sku: string;
  productName: string;
  colorName: string;
  fitName: string;
  sizeCode: string;
  unitsSold: number;
  revenueMinor: number;
}

export interface BiCustomerMetrics {
  uniqueBuyers: number;
  newBuyers: number;
  returningBuyers: number;
  repeatOrderRatePct: number | null;
  registeredMembers: number;
  totalSavedDesigns: number;
  note: string;
}

export interface BiBulkMetrics {
  totalQuotes: number;
  newQuotes: number;
  inReviewQuotes: number;
  quotedQuotes: number;
  closedQuotes: number;
  quotedRatePct: number | null;
  totalQuotedShirts: number;
  avgShirtsPerQuote: number | null;
  estimatedQuotePipelineMinor: number;
  tierBreakdown: Array<{
    label: string;
    quotes: number;
    shirts: number;
    estimatedValueMinor: number;
  }>;
  note: string;
}

export interface BiProductionMetrics {
  totalOrdersTracked: number;
  byStage: Record<ProductionStage, number>;
  byMethod: Record<ProductionMethod, number>;
  delayedOrders: number;
  totalJobs: number;
  pendingQcJobs: number;
  approvedQcJobs: number;
  revisionQcJobs: number;
  exportedJobs: number;
  totalPrintAreaSqCm: number;
}

export interface BiInventoryMetrics {
  snapshot: InventoryOverviewMetrics;
  periodMovements: {
    totalEvents: number;
    receivedUnits: number;
    consumedUnits: number;
    damagedUnits: number;
    orderAllocatedUnits: number;
    cancelRestockedUnits: number;
    manualAdjustments: number;
  };
}

export interface BiDeltaSummary {
  hasComparison: boolean;
  previousOrders: number;
  ordersDeltaPct: number | null;
  previousGrossValueMinor: number;
  grossValueDeltaPct: number | null;
  previousConfirmedPaidMinor: number;
  confirmedPaidDeltaPct: number | null;
}

export interface BiReport {
  generatedAt: string;
  range: {
    preset: BiRangePreset;
    granularity: BiGranularity;
    from: string | null;
    to: string | null;
    label: string;
  };
  currencyCode: string;
  currencySymbol: string;
  orders: {
    total: number;
    activeNonCancelled: number;
    completed: number;
    pending: number;
    cancelled: number;
    totalUnitsSold: number;
    statusCounts: Record<string, number>;
    paymentCounts: Record<string, number>;
    delta: BiDeltaSummary;
  };
  financial: BiFinancialSummary;
  timeSeries: BiTimeBucket[];
  breakdowns: {
    byColor: Record<string, number>;
    byFit: Record<string, number>;
    bySize: Record<string, number>;
    topCities: Array<{ city: string; orders: number; valueMinor: number }>;
  };
  products: BiProductPerformanceRow[];
  variants: BiVariantPerformanceRow[];
  customers: BiCustomerMetrics;
  bulk: BiBulkMetrics;
  production: BiProductionMetrics;
  inventory: BiInventoryMetrics;
  ordersSummary: Array<{
    reference: string;
    date: string;
    city: string;
    status: string;
    paymentStatus: string;
    units: number;
    totalMinor: number;
  }>;
  metricDefinitions: Array<{ key: string; label: string; definition: string }>;
}

const DAY_MS = 24 * 60 * 60 * 1000;

export function resolveBiDateRange(params: {
  preset?: string | null;
  from?: string | null;
  to?: string | null;
  granularity?: string | null;
  now?: Date;
}): BiDateRange {
  const now = params.now ?? new Date();
  const preset = BI_RANGE_PRESETS.includes(params.preset as BiRangePreset)
    ? (params.preset as BiRangePreset)
    : "30d";

  let from: Date | null = null;
  let to: Date | null = new Date(now);
  let label = "Last 30 Days";

  if (preset === "7d") {
    from = new Date(now.getTime() - 7 * DAY_MS);
    label = "Last 7 Days";
  } else if (preset === "30d") {
    from = new Date(now.getTime() - 30 * DAY_MS);
    label = "Last 30 Days";
  } else if (preset === "90d") {
    from = new Date(now.getTime() - 90 * DAY_MS);
    label = "Last 90 Days";
  } else if (preset === "365d") {
    from = new Date(now.getTime() - 365 * DAY_MS);
    label = "Last 12 Months";
  } else if (preset === "all") {
    from = null;
    to = null;
    label = "All Time";
  } else if (preset === "custom") {
    const parsedFrom = params.from ? new Date(params.from) : null;
    const parsedTo = params.to ? new Date(params.to) : null;
    if (parsedFrom && Number.isFinite(parsedFrom.getTime())) {
      from = new Date(parsedFrom.setUTCHours(0, 0, 0, 0));
    }
    if (parsedTo && Number.isFinite(parsedTo.getTime())) {
      to = new Date(parsedTo.setUTCHours(23, 59, 59, 999));
    }
    label =
      from && to
        ? `${from.toISOString().slice(0, 10)} → ${to.toISOString().slice(0, 10)}`
        : "Custom Range";
  }

  let prevFrom: Date | null = null;
  let prevTo: Date | null = null;
  if (from && to && to.getTime() > from.getTime()) {
    const span = to.getTime() - from.getTime();
    prevTo = new Date(from.getTime() - 1);
    prevFrom = new Date(prevTo.getTime() - span);
  }

  let granularity: BiGranularity = BI_GRANULARITIES.includes(
    params.granularity as BiGranularity
  )
    ? (params.granularity as BiGranularity)
    : preset === "7d" || preset === "30d"
      ? "day"
      : preset === "90d"
        ? "week"
        : preset === "365d"
          ? "month"
          : "month";

  if (!params.granularity && preset === "custom" && from && to) {
    const days = (to.getTime() - from.getTime()) / DAY_MS;
    granularity = days <= 35 ? "day" : days <= 120 ? "week" : "month";
  }

  return { preset, granularity, from, to, prevFrom, prevTo, label };
}

function inRange(d: Date, from: Date | null, to: Date | null): boolean {
  const t = d.getTime();
  if (from && t < from.getTime()) return false;
  if (to && t > to.getTime()) return false;
  return true;
}

function pctDelta(current: number, previous: number): number | null {
  if (previous <= 0) return null;
  return Math.round(((current - previous) / previous) * 1000) / 10;
}

function bucketKey(date: Date, granularity: BiGranularity): { key: string; label: string } {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");

  if (granularity === "year") {
    return { key: `${y}`, label: `${y}` };
  }
  if (granularity === "month") {
    return { key: `${y}-${m}`, label: `${y}-${m}` };
  }
  if (granularity === "week") {
    const temp = new Date(Date.UTC(y, date.getUTCMonth(), date.getUTCDate()));
    const day = temp.getUTCDay() || 7;
    temp.setUTCDate(temp.getUTCDate() - day + 1);
    const wy = temp.getUTCFullYear();
    const wm = String(temp.getUTCMonth() + 1).padStart(2, "0");
    const wd = String(temp.getUTCDate()).padStart(2, "0");
    return { key: `${wy}-${wm}-${wd}`, label: `Wk ${wm}/${wd}` };
  }
  return { key: `${y}-${m}-${d}`, label: `${m}/${d}` };
}

function normalizeBuyerKey(email: string, phone: string): string | null {
  const e = email.trim().toLowerCase();
  if (e) return `e:${e}`;
  const p = phone.replace(/\D/g, "");
  if (p.length >= 7) return `p:${p}`;
  return null;
}

export function computeBiReport(input: {
  range: BiDateRange;
  orders: BiOrderInput[];
  quotes: BiQuoteInput[];
  productionJobs: BiProductionJobInput[];
  productionOrderMetas: BiProductionOrderMetaInput[];
  inventoryOverview: InventoryOverviewMetrics;
  inventoryMovements: StockMovementRecord[];
  registeredMembers: number;
  savedDesignsByProduct: Record<string, number>;
  totalSavedDesigns: number;
  blankGarmentCostMinor: number;
  dtfCostPerSqCmMinor: number;
  costsArePlaceholder: boolean;
  paymentGatewayEnabled: boolean;
  currencyCode: string;
  currencySymbol: string;
  search?: string;
}): BiReport {
  const { range } = input;
  const searchTerm = (input.search ?? "").trim().toLowerCase();

  const currentOrders = input.orders.filter((o) =>
    inRange(o.createdAt, range.from, range.to)
  );
  const previousOrders =
    range.prevFrom && range.prevTo
      ? input.orders.filter((o) => inRange(o.createdAt, range.prevFrom, range.prevTo))
      : [];

  const statusCounts: Record<string, number> = {};
  for (const s of ORDER_STATUSES) statusCounts[s] = 0;
  const paymentCounts: Record<string, number> = {
    PAID: 0,
    PENDING_CONFIRMATION: 0,
    UNPAID: 0,
  };

  let activeNonCancelled = 0;
  let completed = 0;
  let pending = 0;
  let cancelled = 0;
  let totalUnitsSold = 0;

  let grossOrderValueMinor = 0;
  let confirmedPaidRevenueMinor = 0;
  let pendingConfirmationMinor = 0;
  let outstandingUnpaidMinor = 0;
  let cancelledOrderValueMinor = 0;

  const byColor: Record<string, number> = {};
  const byFit: Record<string, number> = {};
  const bySize: Record<string, number> = {};
  const cityAgg = new Map<string, { orders: number; valueMinor: number }>();

  const productAgg = new Map<
    string,
    {
      productId: string;
      productName: string;
      unitsSold: number;
      revenueMinor: number;
      orderIds: Set<string>;
    }
  >();
  const variantAgg = new Map<string, BiVariantPerformanceRow>();
  const bucketMap = new Map<string, BiTimeBucket>();
  const currentBuyerCounts = new Map<string, number>();

  for (const o of currentOrders) {
    statusCounts[o.status] = (statusCounts[o.status] ?? 0) + 1;
    paymentCounts[o.paymentStatus] = (paymentCounts[o.paymentStatus] ?? 0) + 1;

    const orderUnits = o.items.reduce((s, i) => s + i.quantity, 0);

    if (o.status === "CANCELLED") {
      cancelled++;
      cancelledOrderValueMinor += o.totalMinor;
      continue;
    }

    activeNonCancelled++;
    if (o.status === "DELIVERED") completed++;
    else pending++;

    grossOrderValueMinor += o.totalMinor;
    totalUnitsSold += orderUnits;

    if (o.paymentStatus === "PAID") {
      confirmedPaidRevenueMinor += o.totalMinor;
    } else if (o.paymentStatus === "PENDING_CONFIRMATION") {
      pendingConfirmationMinor += o.totalMinor;
    } else {
      outstandingUnpaidMinor += o.totalMinor;
    }

    const cityKey = (o.city || "Unspecified").trim();
    const prevCity = cityAgg.get(cityKey) ?? { orders: 0, valueMinor: 0 };
    cityAgg.set(cityKey, {
      orders: prevCity.orders + 1,
      valueMinor: prevCity.valueMinor + o.totalMinor,
    });

    const buyerKey = normalizeBuyerKey(o.customerEmail, o.customerPhone);
    if (buyerKey) {
      currentBuyerCounts.set(buyerKey, (currentBuyerCounts.get(buyerKey) ?? 0) + 1);
    }

    const bk = bucketKey(o.createdAt, range.granularity);
    const existingBk = bucketMap.get(bk.key) ?? {
      key: bk.key,
      label: bk.label,
      orders: 0,
      units: 0,
      grossOrderValueMinor: 0,
      confirmedPaidMinor: 0,
    };
    existingBk.orders += 1;
    existingBk.units += orderUnits;
    existingBk.grossOrderValueMinor += o.totalMinor;
    if (o.paymentStatus === "PAID") existingBk.confirmedPaidMinor += o.totalMinor;
    bucketMap.set(bk.key, existingBk);

    for (const item of o.items) {
      byColor[item.colorName] = (byColor[item.colorName] ?? 0) + item.quantity;
      byFit[item.fitName] = (byFit[item.fitName] ?? 0) + item.quantity;
      bySize[item.sizeCode] = (bySize[item.sizeCode] ?? 0) + item.quantity;

      const p = productAgg.get(item.productId) ?? {
        productId: item.productId,
        productName: item.productName,
        unitsSold: 0,
        revenueMinor: 0,
        orderIds: new Set<string>(),
      };
      p.unitsSold += item.quantity;
      p.revenueMinor += item.lineTotalMinor;
      p.orderIds.add(o.id);
      productAgg.set(item.productId, p);

      const v = variantAgg.get(item.sku) ?? {
        sku: item.sku,
        productName: item.productName,
        colorName: item.colorName,
        fitName: item.fitName,
        sizeCode: item.sizeCode,
        unitsSold: 0,
        revenueMinor: 0,
      };
      v.unitsSold += item.quantity;
      v.revenueMinor += item.lineTotalMinor;
      variantAgg.set(item.sku, v);
    }
  }

  // Previous period comparison (excluding cancelled)
  const prevNonCancelled = previousOrders.filter((o) => o.status !== "CANCELLED");
  const prevGross = prevNonCancelled.reduce((s, o) => s + o.totalMinor, 0);
  const prevPaid = prevNonCancelled
    .filter((o) => o.paymentStatus === "PAID")
    .reduce((s, o) => s + o.totalMinor, 0);

  // Determine prior buyers (strictly before current range start) for new vs returning
  const priorBuyers = new Set<string>();
  if (range.from) {
    for (const o of input.orders) {
      if (o.status === "CANCELLED") continue;
      if (o.createdAt.getTime() < range.from.getTime()) {
        const k = normalizeBuyerKey(o.customerEmail, o.customerPhone);
        if (k) priorBuyers.add(k);
      }
    }
  }

  let newBuyers = 0;
  let returningBuyers = 0;
  for (const [buyerKey, countInRange] of currentBuyerCounts) {
    if (priorBuyers.has(buyerKey) || countInRange > 1) {
      returningBuyers++;
    } else {
      newBuyers++;
    }
  }
  const uniqueBuyers = currentBuyerCounts.size;
  const repeatOrderRatePct =
    uniqueBuyers > 0 ? Math.round((returningBuyers / uniqueBuyers) * 1000) / 10 : null;

  // Products list (genuine saved design demand + verified units sold only — NO fake ratings!)
  const products: BiProductPerformanceRow[] = Array.from(productAgg.values())
    .map((p) => {
      const savedDesignCount = input.savedDesignsByProduct[p.productId] ?? 0;
      const popularityScore = p.unitsSold * 3 + savedDesignCount;
      return {
        productId: p.productId,
        productName: p.productName,
        unitsSold: p.unitsSold,
        revenueMinor: p.revenueMinor,
        orderCount: p.orderIds.size,
        savedDesignCount,
        popularityScore,
        ratingVerified: false,
        averageRating: null,
        reviewCount: 0 as const,
      };
    })
    .filter((p) => !searchTerm || p.productName.toLowerCase().includes(searchTerm))
    .sort((a, b) => b.unitsSold - a.unitsSold || b.revenueMinor - a.revenueMinor);

  const variants = Array.from(variantAgg.values())
    .filter(
      (v) =>
        !searchTerm ||
        v.sku.toLowerCase().includes(searchTerm) ||
        v.productName.toLowerCase().includes(searchTerm)
    )
    .sort((a, b) => b.unitsSold - a.unitsSold);

  // Bulk quote analytics (Phase 06)
  const periodQuotes = input.quotes.filter((q) => inRange(q.createdAt, range.from, range.to));
  let newQuotes = 0;
  let inReviewQuotes = 0;
  let quotedQuotes = 0;
  let closedQuotes = 0;
  let totalQuotedShirts = 0;
  let estimatedQuotePipelineMinor = 0;
  const tierMap = new Map<
    string,
    { label: string; quotes: number; shirts: number; estimatedValueMinor: number }
  >();

  for (const q of periodQuotes) {
    if (q.status === "NEW") newQuotes++;
    else if (q.status === "IN_REVIEW") inReviewQuotes++;
    else if (q.status === "QUOTED") quotedQuotes++;
    else if (q.status === "CLOSED") closedQuotes++;

    const qty = Math.max(0, q.estimatedQty ?? 0);
    totalQuotedShirts += qty;
    estimatedQuotePipelineMinor += q.estimatedTotalMinor ?? 0;

    const tLabel = q.discountTierLabel || "Custom / Unclassified";
    const t = tierMap.get(tLabel) ?? {
      label: tLabel,
      quotes: 0,
      shirts: 0,
      estimatedValueMinor: 0,
    };
    t.quotes += 1;
    t.shirts += qty;
    t.estimatedValueMinor += q.estimatedTotalMinor ?? 0;
    tierMap.set(tLabel, t);
  }

  // Production analytics (Phase 05)
  const periodJobs = input.productionJobs.filter((j) =>
    inRange(j.createdAt, range.from, range.to)
  );
  const byStage: Record<ProductionStage, number> = {} as Record<ProductionStage, number>;
  for (const s of PRODUCTION_STAGES) byStage[s] = 0;
  const byMethod: Record<ProductionMethod, number> = {} as Record<ProductionMethod, number>;
  for (const m of PRODUCTION_METHODS) byMethod[m] = 0;

  let delayedOrders = 0;
  for (const meta of input.productionOrderMetas) {
    byStage[meta.stage] = (byStage[meta.stage] ?? 0) + 1;
    byMethod[meta.productionMethod] = (byMethod[meta.productionMethod] ?? 0) + 1;
    if (meta.isDelayed) delayedOrders++;
  }

  const totalPrintAreaSqCm = Math.round(
    periodJobs.reduce((s, j) => s + j.physicalWidthCm * j.physicalHeightCm, 0)
  );
  const estimatedProductionCostMinor =
    totalUnitsSold * Math.max(0, input.blankGarmentCostMinor) +
    Math.round(totalPrintAreaSqCm * Math.max(0, input.dtfCostPerSqCmMinor));

  // Inventory period movements (Phase 07)
  const periodMovements = input.inventoryMovements.filter((m) =>
    inRange(new Date(m.createdAt), range.from, range.to)
  );
  let receivedUnits = 0;
  let consumedUnits = 0;
  let damagedUnits = 0;
  let orderAllocatedUnits = 0;
  let cancelRestockedUnits = 0;
  let manualAdjustments = 0;

  for (const m of periodMovements) {
    if (m.type === "STOCK_RECEIVED" || m.type === "STOCK_ADD" || m.type === "INITIAL_STOCK") {
      receivedUnits += Math.abs(m.quantity);
    } else if (m.type === "PRODUCTION_CONSUME" || m.type === "STOCK_DEDUCT") {
      consumedUnits += Math.abs(m.quantity);
    } else if (m.type === "DAMAGED") {
      damagedUnits += Math.abs(m.quantity);
    } else if (m.type === "ORDER_RESERVE") {
      orderAllocatedUnits += Math.abs(m.quantity);
    } else if (m.type === "ORDER_CANCEL_RELEASE") {
      cancelRestockedUnits += Math.abs(m.quantity);
    } else if (m.type === "MANUAL_ADJUST" || m.type === "RECONCILE") {
      manualAdjustments += 1;
    }
  }

  const topCities = Array.from(cityAgg.entries())
    .map(([city, stats]) => ({ city, ...stats }))
    .sort((a, b) => b.valueMinor - a.valueMinor)
    .slice(0, 8);

  const ordersSummary = currentOrders
    .filter((o) => !searchTerm || o.reference.toLowerCase().includes(searchTerm))
    .slice(0, 100)
    .map((o) => ({
      reference: o.reference,
      date: o.createdAt.toISOString(),
      city: o.city || "Unspecified",
      status: o.status,
      paymentStatus: o.paymentStatus,
      units: o.items.reduce((s, i) => s + i.quantity, 0),
      totalMinor: o.totalMinor,
    }));

  return {
    generatedAt: new Date().toISOString(),
    range: {
      preset: range.preset,
      granularity: range.granularity,
      from: range.from ? range.from.toISOString() : null,
      to: range.to ? range.to.toISOString() : null,
      label: range.label,
    },
    currencyCode: input.currencyCode,
    currencySymbol: input.currencySymbol,
    orders: {
      total: currentOrders.length,
      activeNonCancelled,
      completed,
      pending,
      cancelled,
      totalUnitsSold,
      statusCounts,
      paymentCounts,
      delta: {
        hasComparison: Boolean(range.prevFrom && range.prevTo),
        previousOrders: prevNonCancelled.length,
        ordersDeltaPct: pctDelta(activeNonCancelled, prevNonCancelled.length),
        previousGrossValueMinor: prevGross,
        grossValueDeltaPct: pctDelta(grossOrderValueMinor, prevGross),
        previousConfirmedPaidMinor: prevPaid,
        confirmedPaidDeltaPct: pctDelta(confirmedPaidRevenueMinor, prevPaid),
      },
    },
    financial: {
      grossOrderValueMinor,
      confirmedPaidRevenueMinor,
      pendingConfirmationMinor,
      outstandingUnpaidMinor,
      cancelledOrderValueMinor,
      averageOrderValueMinor:
        activeNonCancelled > 0
          ? Math.round(grossOrderValueMinor / activeNonCancelled)
          : null,
      estimatedProductionCostMinor,
      estimatedGrossMarginMinor: grossOrderValueMinor - estimatedProductionCostMinor,
      totalPrintAreaSqCm,
      costsArePlaceholder: input.costsArePlaceholder,
      paymentGatewayEnabled: input.paymentGatewayEnabled,
      note: "Only orders marked PAID (after WhatsApp confirmation) count as Confirmed Paid Revenue. Cancelled orders are excluded from revenue and AOV.",
    },
    timeSeries: Array.from(bucketMap.values()).sort((a, b) => a.key.localeCompare(b.key)),
    breakdowns: {
      byColor,
      byFit,
      bySize,
      topCities,
    },
    products,
    variants,
    customers: {
      uniqueBuyers,
      newBuyers,
      returningBuyers,
      repeatOrderRatePct,
      registeredMembers: input.registeredMembers,
      totalSavedDesigns: input.totalSavedDesigns,
      note: "Customer identity is deduplicated server-side without exposing raw emails or phone numbers in analytics.",
    },
    bulk: {
      totalQuotes: periodQuotes.length,
      newQuotes,
      inReviewQuotes,
      quotedQuotes,
      closedQuotes,
      quotedRatePct:
        periodQuotes.length > 0
          ? Math.round(((quotedQuotes + closedQuotes) / periodQuotes.length) * 1000) / 10
          : null,
      totalQuotedShirts,
      avgShirtsPerQuote:
        periodQuotes.length > 0
          ? Math.round((totalQuotedShirts / periodQuotes.length) * 10) / 10
          : null,
      estimatedQuotePipelineMinor,
      tierBreakdown: Array.from(tierMap.values()).sort(
        (a, b) => b.shirts - a.shirts
      ),
      note: "Quoted rate reflects quotes progressed to QUOTED or CLOSED status; it does not assume unconfirmed quotes converted into paid orders.",
    },
    production: {
      totalOrdersTracked: input.productionOrderMetas.length,
      byStage,
      byMethod,
      delayedOrders,
      totalJobs: periodJobs.length,
      pendingQcJobs: periodJobs.filter((j) => j.qcStatus === "PENDING_REVIEW").length,
      approvedQcJobs: periodJobs.filter((j) => j.qcStatus === "APPROVED").length,
      revisionQcJobs: periodJobs.filter((j) => j.qcStatus === "NEEDS_REVISION").length,
      exportedJobs: periodJobs.filter((j) => Boolean(j.exportedAt)).length,
      totalPrintAreaSqCm,
    },
    inventory: {
      snapshot: input.inventoryOverview,
      periodMovements: {
        totalEvents: periodMovements.length,
        receivedUnits: Math.round(receivedUnits * 100) / 100,
        consumedUnits: Math.round(consumedUnits * 100) / 100,
        damagedUnits: Math.round(damagedUnits * 100) / 100,
        orderAllocatedUnits: Math.round(orderAllocatedUnits * 100) / 100,
        cancelRestockedUnits: Math.round(cancelRestockedUnits * 100) / 100,
        manualAdjustments,
      },
    },
    ordersSummary,
    metricDefinitions: [
      {
        key: "confirmedPaidRevenue",
        label: "Confirmed Paid Revenue",
        definition: "Total of non-cancelled orders explicitly marked PAID after manual WhatsApp confirmation.",
      },
      {
        key: "grossOrderValue",
        label: "Gross Order Value",
        definition: "Sum of all non-cancelled orders (PAID, PENDING_CONFIRMATION, and UNPAID combined).",
      },
      {
        key: "averageOrderValue",
        label: "Average Order Value (AOV)",
        definition: "Gross Order Value divided by non-cancelled order count. Shown as N/A when count is zero.",
      },
      {
        key: "popularityScore",
        label: "Popularity Score",
        definition: "Internal index = (verified units sold × 3) + saved designs linked to the product. Never includes fabricated ratings.",
      },
      {
        key: "quotedRate",
        label: "Quote Progress Rate",
        definition: "Percentage of bulk quotes progressed to QUOTED or CLOSED status during the selected period.",
      },
    ],
  };
}

function csvSafe(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return "";
  let s = String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export function biOrdersSummaryToCsv(report: BiReport): string {
  const head = ["Reference", "Date", "City", "Status", "PaymentStatus", "Units", "TotalMinor", "Currency"];
  const rows = report.ordersSummary.map((o) =>
    [o.reference, o.date, o.city, o.status, o.paymentStatus, o.units, o.totalMinor, report.currencyCode]
      .map(csvSafe)
      .join(",")
  );
  return [head.join(","), ...rows].join("\n");
}

export function biProductsToCsv(report: BiReport): string {
  const head = ["ProductId", "ProductName", "UnitsSold", "RevenueMinor", "Orders", "SavedDesigns", "PopularityScore"];
  const rows = report.products.map((p) =>
    [p.productId, p.productName, p.unitsSold, p.revenueMinor, p.orderCount, p.savedDesignCount, p.popularityScore]
      .map(csvSafe)
      .join(",")
  );
  return [head.join(","), ...rows].join("\n");
}

export function biFinancialToCsv(report: BiReport): string {
  const f = report.financial;
  const rows: Array<[string, string | number]> = [
    ["Range", report.range.label],
    ["Currency", report.currencyCode],
    ["GrossOrderValueMinor", f.grossOrderValueMinor],
    ["ConfirmedPaidRevenueMinor", f.confirmedPaidRevenueMinor],
    ["PendingConfirmationMinor", f.pendingConfirmationMinor],
    ["OutstandingUnpaidMinor", f.outstandingUnpaidMinor],
    ["CancelledOrderValueMinor", f.cancelledOrderValueMinor],
    ["AverageOrderValueMinor", f.averageOrderValueMinor ?? ""],
    ["EstimatedProductionCostMinor", f.estimatedProductionCostMinor],
    ["EstimatedGrossMarginMinor", f.estimatedGrossMarginMinor],
    ["CostsArePlaceholder", String(f.costsArePlaceholder)],
  ];
  return ["Metric,Value", ...rows.map(([k, v]) => `${csvSafe(k)},${csvSafe(v)}`)].join("\n");
}

export function biBulkQuotesToCsv(report: BiReport): string {
  const head = ["DiscountTier", "Quotes", "Shirts", "EstimatedValueMinor"];
  const rows = report.bulk.tierBreakdown.map((t) =>
    [t.label, t.quotes, t.shirts, t.estimatedValueMinor].map(csvSafe).join(",")
  );
  return [head.join(","), ...rows].join("\n");
}
