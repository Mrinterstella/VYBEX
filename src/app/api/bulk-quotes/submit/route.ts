import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import {
  BULK_QUOTE_SUBMITTED_AUDIT_ACTION,
  buildQuoteReference,
  calculateBulkQuote,
} from "@/lib/bulk-quote";
import { getBulkQuotePricingParams } from "@/lib/bulk-quote-store";
import { bulkQuoteSubmitSchema } from "@/lib/validators";
import { checkRateLimit, getClientIp, handleApiError, jsonError, jsonOk } from "@/lib/http";
import { logEvent, recordAuditLog } from "@/lib/logger";

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    if (!checkRateLimit(`bulk-submit:${ip}`, 15, 60_000)) {
      return jsonError("Too many quote requests. Please try again shortly.", 429);
    }

    const body = await req.json();
    const parsed = bulkQuoteSubmitSchema.parse(body);
    const pricing = await getBulkQuotePricingParams();
    const breakdown = calculateBulkQuote(parsed, pricing);

    if (!breakdown.valid) {
      return jsonError(
        breakdown.validationError || "Custom bulk orders require at least 10 shirts total.",
        400
      );
    }

    const reference = buildQuoteReference();
    const normalizedLines = parsed.lines.filter((line) => line.quantity > 0);
    const summaryWithRef = `Quote Ref: ${reference}\n${breakdown.summaryText}`;

    const enquiry = await prisma.customerEnquiry.create({
      data: {
        type: "BULK",
        name: parsed.name,
        email: parsed.email,
        phone: parsed.phone,
        companyName: parsed.companyName ?? "",
        estimatedQty: breakdown.totalShirts,
        message: summaryWithRef,
        status: "NEW",
      },
    });

    await recordAuditLog({
      actorId: null,
      actorEmail: parsed.email,
      action: BULK_QUOTE_SUBMITTED_AUDIT_ACTION,
      entityType: "BulkQuote",
      entityId: enquiry.id,
      details: {
        reference,
        enquiryId: enquiry.id,
        lines: normalizedLines,
        printSides: parsed.printSides,
        productionMethod: parsed.productionMethod,
        dimensions: {
          frontWidthCm: parsed.frontWidthCm ?? 24,
          frontHeightCm: parsed.frontHeightCm ?? 30,
          backWidthCm: parsed.backWidthCm ?? 26,
          backHeightCm: parsed.backHeightCm ?? 34,
        },
        breakdown,
      },
    });

    logEvent("info", "bulk_quote_submitted", {
      enquiryId: enquiry.id,
      reference,
      totalShirts: breakdown.totalShirts,
    });

    const whatsappDigits = pricing.whatsappNumber.replace(/\D/g, "");
    const whatsappConfigured = whatsappDigits.length >= 7;
    const whatsappUrl = whatsappConfigured
      ? `https://wa.me/${whatsappDigits}?text=${encodeURIComponent(summaryWithRef)}`
      : null;

    return jsonOk(
      {
        id: enquiry.id,
        reference,
        status: enquiry.status,
        breakdown,
        whatsappUrl,
        whatsappConfigured,
      },
      201
    );
  } catch (err) {
    return handleApiError(err, "POST /api/bulk-quotes/submit");
  }
}
