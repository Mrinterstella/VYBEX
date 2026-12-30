import { NextRequest } from "next/server";
import { calculateBulkQuote } from "@/lib/bulk-quote";
import { getBulkQuotePricingParams } from "@/lib/bulk-quote-store";
import { bulkQuoteCalculateSchema } from "@/lib/validators";
import { checkRateLimit, getClientIp, handleApiError, jsonError, jsonOk } from "@/lib/http";

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    if (!checkRateLimit(`bulk-calc:${ip}`, 90, 60_000)) {
      return jsonError("Too many quote calculations. Please wait a moment.", 429);
    }

    const body = await req.json();
    const parsed = bulkQuoteCalculateSchema.parse(body);
    const pricing = await getBulkQuotePricingParams();
    const breakdown = calculateBulkQuote(parsed, pricing);

    return jsonOk({ breakdown });
  } catch (err) {
    return handleApiError(err, "POST /api/bulk-quotes/calculate");
  }
}
