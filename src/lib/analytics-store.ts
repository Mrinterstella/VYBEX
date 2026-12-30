import { prisma } from "@/lib/db";
import { BULK_QUOTE_SUBMITTED_AUDIT_ACTION, type BulkQuoteBreakdown } from "@/lib/bulk-quote";
import { getInventoryDashboardSnapshot, listStockMovements } from "@/lib/inventory-store";
import { getOrderProductionMetaMap, getProductionStageConfigs } from "@/lib/production-store";
import {
  computeBiReport,
  resolveBiDateRange,
  type BiProductionOrderMetaInput,
  type BiQuoteInput,
  type BiReport,
} from "@/lib/analytics";

export async function loadBusinessIntelligenceReport(options?: {
  preset?: string | null;
  from?: string | null;
  to?: string | null;
  granularity?: string | null;
  search?: string | null;
}): Promise<BiReport> {
  const range = resolveBiDateRange(options ?? {});

  const [
    orders,
    enquiries,
    quoteAuditLogs,
    productionJobs,
    stageConfigs,
    prodSetting,
    businessSetting,
    customerCount,
    savedDesigns,
    inventorySnapshot,
    inventoryMovements,
  ] = await Promise.all([
    prisma.order.findMany({
      orderBy: { createdAt: "desc" },
      include: { items: true },
    }),
    prisma.customerEnquiry.findMany({
      where: { type: "BULK" },
      orderBy: { createdAt: "desc" },
    }),
    prisma.auditLog.findMany({
      where: { action: BULK_QUOTE_SUBMITTED_AUDIT_ACTION },
      orderBy: { createdAt: "desc" },
    }),
    prisma.productionJob.findMany(),
    getProductionStageConfigs(),
    prisma.productionSetting.findUnique({ where: { id: "default" } }),
    prisma.businessSetting.findUnique({ where: { id: "default" } }),
    prisma.customer.count(),
    prisma.savedDesign.findMany({ select: { productId: true } }),
    getInventoryDashboardSnapshot(),
    listStockMovements({ limit: 500 }),
  ]);

  const activeOrders = orders.filter((o) => o.status !== "CANCELLED");
  const productionMetaMap = await getOrderProductionMetaMap(activeOrders);

  // Parse bulk quote breakdown metadata from audit logs
  const quoteBreakdownByEnquiryId = new Map<string, BulkQuoteBreakdown>();
  for (const log of quoteAuditLogs) {
    try {
      const parsed = JSON.parse(log.detailsJson || "{}") as {
        enquiryId?: string;
        breakdown?: BulkQuoteBreakdown;
      };
      const key = parsed.enquiryId || log.entityId;
      if (key && parsed.breakdown && !quoteBreakdownByEnquiryId.has(key)) {
        quoteBreakdownByEnquiryId.set(key, parsed.breakdown);
      }
    } catch {
      // skip malformed log
    }
  }

  const quotes: BiQuoteInput[] = enquiries.map((enq) => {
    const bd = quoteBreakdownByEnquiryId.get(enq.id);
    return {
      id: enq.id,
      status: enq.status,
      estimatedQty: bd?.totalShirts ?? enq.estimatedQty ?? null,
      createdAt: enq.createdAt,
      estimatedTotalMinor: bd?.estimatedTotalMinor ?? null,
      discountTierLabel: bd?.activeTier?.label ?? null,
      discountPercent: bd?.discountPercent ?? null,
    };
  });

  // Saved designs count grouped by productId (genuine member interest signal)
  const savedDesignsByProduct: Record<string, number> = {};
  for (const sd of savedDesigns) {
    if (sd.productId) {
      savedDesignsByProduct[sd.productId] =
        (savedDesignsByProduct[sd.productId] ?? 0) + 1;
    }
  }

  // Production order metadata (Phase 05)
  const nowMs = Date.now();
  const stageMap = new Map(stageConfigs.map((c) => [c.stage, c]));
  const productionOrderMetas: BiProductionOrderMetaInput[] = [];
  for (const order of activeOrders) {
    const meta = productionMetaMap.get(order.id);
    const stage = meta?.stage ?? "QUEUED";
    const productionMethod = meta?.productionMethod ?? "DTF_ROLL";
    const enteredAtMs = new Date(meta?.updatedAt ?? order.updatedAt).getTime();
    const cfg = stageMap.get(stage);
    const slaMs = (cfg?.slaHours ?? 48) * 3600_000;
    const delayed =
      stage !== "PACKED" && Number.isFinite(enteredAtMs) && nowMs - enteredAtMs > slaMs;
    productionOrderMetas.push({ stage, productionMethod, isDelayed: delayed });
  }

  return computeBiReport({
    range,
    orders,
    quotes,
    productionJobs,
    productionOrderMetas,
    inventoryOverview: inventorySnapshot.overview,
    inventoryMovements,
    registeredMembers: customerCount,
    savedDesignsByProduct,
    totalSavedDesigns: savedDesigns.length,
    blankGarmentCostMinor: prodSetting?.blankGarmentCostMinor ?? 35000,
    dtfCostPerSqCmMinor: prodSetting?.dtfCostPerSqCmMinor ?? 15,
    costsArePlaceholder: prodSetting?.settingsArePlaceholder ?? true,
    paymentGatewayEnabled: businessSetting?.paymentGatewayEnabled ?? false,
    currencyCode: businessSetting?.currencyCode ?? "INR",
    currencySymbol: businessSetting?.currencySymbol ?? "₹",
    search: options?.search ?? "",
  });
}
