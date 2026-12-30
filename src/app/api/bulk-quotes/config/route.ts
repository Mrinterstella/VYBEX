import { CUSTOM_BULK_MIN_SHIRTS, PRODUCTION_METHOD_LABELS, PRODUCTION_METHODS } from "@/lib/constants";
import {
  BULK_COLORS,
  BULK_FITS,
  BULK_METHOD_PER_UNIT_DELTA_MINOR,
  BULK_PRINT_SIDES,
  BULK_SIZES,
} from "@/lib/bulk-quote";
import { getBulkQuotePricingParams } from "@/lib/bulk-quote-store";
import { handleApiError, jsonOk } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const params = await getBulkQuotePricingParams();
    const rollWidthConfigured =
      typeof params.rollWidthCm === "number" &&
      Number.isFinite(params.rollWidthCm) &&
      params.rollWidthCm > 0;

    return jsonOk({
      brandName: params.brandName,
      minShirts: CUSTOM_BULK_MIN_SHIRTS,
      colors: BULK_COLORS,
      fits: BULK_FITS,
      sizes: BULK_SIZES,
      printSides: BULK_PRINT_SIDES,
      productionMethods: PRODUCTION_METHODS.map((code) => ({
        code,
        label: PRODUCTION_METHOD_LABELS[code],
        unitDeltaMinor: BULK_METHOD_PER_UNIT_DELTA_MINOR[code] ?? 0,
      })),
      baseBlankPriceMinor: params.baseBlankPriceMinor,
      oversizedDeltaMinor: params.oversizedDeltaMinor,
      dualSidePrintFeeMinor: params.dualSidePrintFeeMinor,
      shippingFlatMinor: params.shippingFlatMinor,
      freeShippingThresholdMinor: params.freeShippingThresholdMinor,
      currencyCode: params.currencyCode,
      currencySymbol: params.currencySymbol,
      rollWidthConfigured,
      tiers: params.tiers,
      pricingIsPlaceholder: params.pricingIsPlaceholder,
      whatsappConfigured: params.whatsappNumber.replace(/\D/g, "").length >= 7,
    });
  } catch (err) {
    return handleApiError(err, "GET /api/bulk-quotes/config");
  }
}
