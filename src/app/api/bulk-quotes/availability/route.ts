import { NextRequest } from "next/server";
import { CUSTOM_BULK_MIN_SHIRTS } from "@/lib/constants";
import { checkBulkQuoteAvailability } from "@/lib/inventory-store";
import { inventoryAvailabilityCheckSchema } from "@/lib/validators";
import { checkRateLimit, getClientIp, handleApiError, jsonError, jsonOk } from "@/lib/http";

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    if (!checkRateLimit(`bulk-avail:${ip}`, 90, 60_000)) {
      return jsonError("Too many availability checks. Please wait briefly.", 429);
    }

    const body = await req.json();
    const parsed = inventoryAvailabilityCheckSchema.parse(body);
    const totalShirts = parsed.lines.reduce((sum, l) => sum + Math.max(0, l.quantity), 0);

    if (totalShirts < CUSTOM_BULK_MIN_SHIRTS) {
      return jsonOk({
        meetsMinimum: false,
        minRequiredShirts: CUSTOM_BULK_MIN_SHIRTS,
        totalShirts,
        overallStatus: "CHECK_REQUIRED",
        lines: [],
        note: `Add at least ${CUSTOM_BULK_MIN_SHIRTS} shirts total across mixed colours, fits, and sizes to check bulk stock readiness.`,
      });
    }

    // Public mode strictly omits exact warehouse stock counts and cost fields
    const result = await checkBulkQuoteAvailability(parsed.lines, "public");
    return jsonOk({
      meetsMinimum: true,
      minRequiredShirts: CUSTOM_BULK_MIN_SHIRTS,
      totalShirts,
      ...result,
    });
  } catch (err) {
    return handleApiError(err, "POST /api/bulk-quotes/availability");
  }
}
