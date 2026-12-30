import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { requireAdminSession } from "@/lib/auth";
import {
  BULK_QUOTE_SUBMITTED_AUDIT_ACTION,
  type BulkQuoteBreakdown,
  type BulkQuoteLineInput,
} from "@/lib/bulk-quote";
import {
  getBulkQuotePricingParams,
  saveBulkVolumeTiers,
} from "@/lib/bulk-quote-store";
import { checkBulkQuoteAvailability } from "@/lib/inventory-store";
import {
  adminBulkQuoteTiersPatchSchema,
  adminEnquiryPatchSchema,
} from "@/lib/validators";
import { handleApiError, jsonError, jsonOk } from "@/lib/http";
import { recordAuditLog } from "@/lib/logger";

export const dynamic = "force-dynamic";

const ALLOWED_ROLES = ["SUPER_ADMIN", "ADMIN", "PRODUCTION_MANAGER"] as const;

interface QuoteAuditDetails {
  reference?: string;
  enquiryId?: string;
  lines?: BulkQuoteLineInput[];
  breakdown?: BulkQuoteBreakdown;
}

export async function GET(req: NextRequest) {
  try {
    await requireAdminSession([...ALLOWED_ROLES]);
    const { searchParams } = new URL(req.url);
    const statusFilter = searchParams.get("status")?.trim();

    const [enquiries, quoteLogs, pricing] = await Promise.all([
      prisma.customerEnquiry.findMany({
        where: {
          type: "BULK",
          ...(statusFilter && statusFilter !== "ALL" ? { status: statusFilter } : {}),
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.auditLog.findMany({
        where: { action: BULK_QUOTE_SUBMITTED_AUDIT_ACTION },
        orderBy: { createdAt: "desc" },
      }),
      getBulkQuotePricingParams(),
    ]);

    const logByEnquiryId = new Map<string, QuoteAuditDetails>();
    for (const log of quoteLogs) {
      try {
        const parsed = JSON.parse(log.detailsJson || "{}") as QuoteAuditDetails;
        const key = parsed.enquiryId || log.entityId;
        if (key && !logByEnquiryId.has(key)) {
          logByEnquiryId.set(key, parsed);
        }
      } catch {
        // Ignore malformed legacy log entries
      }
    }

    const quotes = await Promise.all(
      enquiries.map(async (enq) => {
        const details = logByEnquiryId.get(enq.id);
        const refMatch = enq.message.match(/Quote Ref:\s*(VBQ-[A-Z0-9-]+)/i);
        const lines = details?.lines ?? [];
        const availability =
          lines.length > 0
            ? await checkBulkQuoteAvailability(lines, "admin")
            : null;
        return {
          id: enq.id,
          reference: details?.reference ?? refMatch?.[1] ?? `ENQ-${enq.id.slice(0, 6).toUpperCase()}`,
          name: enq.name,
          email: enq.email,
          phone: enq.phone,
          companyName: enq.companyName,
          estimatedQty: enq.estimatedQty,
          status: enq.status,
          adminNotes: enq.adminNotes,
          message: enq.message,
          createdAt: enq.createdAt,
          updatedAt: enq.updatedAt,
          lines,
          breakdown: details?.breakdown ?? null,
          availability,
        };
      })
    );

    return jsonOk({
      quotes,
      tiers: pricing.tiers,
      pricingSummary: {
        baseBlankPriceMinor: pricing.baseBlankPriceMinor,
        oversizedDeltaMinor: pricing.oversizedDeltaMinor,
        dualSidePrintFeeMinor: pricing.dualSidePrintFeeMinor,
        shippingFlatMinor: pricing.shippingFlatMinor,
        freeShippingThresholdMinor: pricing.freeShippingThresholdMinor,
        currencyCode: pricing.currencyCode,
        currencySymbol: pricing.currencySymbol,
        rollWidthConfigured:
          typeof pricing.rollWidthCm === "number" && pricing.rollWidthCm > 0,
        rollWidthCm: pricing.rollWidthCm,
        pricingIsPlaceholder: pricing.pricingIsPlaceholder,
      },
    });
  } catch (err) {
    return handleApiError(err, "GET /api/admin/quotes");
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const admin = await requireAdminSession([...ALLOWED_ROLES]);
    const body = (await req.json()) as Record<string, unknown>;

    if (Array.isArray(body?.tiers)) {
      const parsedTiers = adminBulkQuoteTiersPatchSchema.parse(body);
      const saved = await saveBulkVolumeTiers({
        tiers: parsedTiers.tiers,
        actorId: admin.sub,
        actorEmail: admin.email,
      });
      return jsonOk({ tiers: saved });
    }

    const parsed = adminEnquiryPatchSchema.parse(body);
    const existing = await prisma.customerEnquiry.findUnique({
      where: { id: parsed.enquiryId },
    });
    if (!existing) {
      return jsonError("Bulk quote enquiry not found.", 404);
    }

    const updated = await prisma.customerEnquiry.update({
      where: { id: parsed.enquiryId },
      data: {
        status: parsed.status,
        ...(parsed.adminNotes !== undefined ? { adminNotes: parsed.adminNotes } : {}),
      },
    });

    await recordAuditLog({
      actorId: admin.sub,
      actorEmail: admin.email,
      action: "BULK_QUOTE_STATUS_UPDATED",
      entityType: "CustomerEnquiry",
      entityId: parsed.enquiryId,
      details: { status: parsed.status },
    });

    return jsonOk({ quote: updated });
  } catch (err) {
    return handleApiError(err, "PATCH /api/admin/quotes");
  }
}
