import { prisma } from "@/lib/db";
import { recordAuditLog } from "@/lib/logger";
import { resolveRollWidthCm } from "@/lib/production-workflow";
import {
  BULK_TIERS_AUDIT_ACTION,
  DEFAULT_BULK_VOLUME_TIERS,
  normalizeBulkVolumeTiers,
  type BulkQuotePricingParams,
  type BulkVolumeTier,
} from "@/lib/bulk-quote";

export async function getBulkVolumeTiers(): Promise<BulkVolumeTier[]> {
  try {
    const latest = await prisma.auditLog.findFirst({
      where: { action: BULK_TIERS_AUDIT_ACTION },
      orderBy: { createdAt: "desc" },
    });
    if (!latest?.detailsJson) return DEFAULT_BULK_VOLUME_TIERS;
    const parsed = JSON.parse(latest.detailsJson) as { tiers?: unknown };
    return normalizeBulkVolumeTiers(parsed.tiers);
  } catch {
    return DEFAULT_BULK_VOLUME_TIERS;
  }
}

export async function saveBulkVolumeTiers(params: {
  tiers: BulkVolumeTier[];
  actorId: string;
  actorEmail: string;
}): Promise<BulkVolumeTier[]> {
  const normalized = normalizeBulkVolumeTiers(params.tiers);
  await recordAuditLog({
    actorId: params.actorId,
    actorEmail: params.actorEmail,
    action: BULK_TIERS_AUDIT_ACTION,
    entityType: "BulkQuoteSettings",
    entityId: "default",
    details: { tiers: normalized },
  });
  return normalized;
}

export async function getBulkQuotePricingParams(): Promise<
  BulkQuotePricingParams & { brandName: string; whatsappNumber: string }
> {
  const [business, production, baseProduct, oversizedFit, tiers] =
    await Promise.all([
      prisma.businessSetting.findUnique({ where: { id: "default" } }),
      prisma.productionSetting.findUnique({ where: { id: "default" } }),
      prisma.product.findFirst({
        where: { active: true, customizable: true },
        orderBy: { featured: "desc" },
      }),
      prisma.fitType.findFirst({ where: { code: "oversized" } }),
      getBulkVolumeTiers(),
    ]);

  const rollWidthCm = resolveRollWidthCm(production);

  return {
    brandName: business?.brandName ?? "VYBEX",
    whatsappNumber: business?.whatsappNumber ?? "",
    baseBlankPriceMinor: baseProduct?.basePriceMinor ?? 99900,
    oversizedDeltaMinor: oversizedFit?.priceDeltaMinor ?? 15000,
    dualSidePrintFeeMinor: business?.dualSidePrintFeeMinor ?? 25000,
    shippingFlatMinor: business?.shippingFlatMinor ?? 9900,
    freeShippingThresholdMinor: business?.freeShippingThresholdMinor ?? 249900,
    currencyCode: business?.currencyCode ?? "INR",
    currencySymbol: business?.currencySymbol ?? "₹",
    rollWidthCm,
    rollSafeMarginCm: production?.rollSafeMarginCm ?? 1.5,
    tiers,
    pricingIsPlaceholder: Boolean(
      baseProduct?.priceIsPlaceholder ?? business?.shippingIsPlaceholder ?? true
    ),
  };
}
