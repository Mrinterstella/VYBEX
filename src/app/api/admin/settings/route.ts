import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireAdminSession } from "@/lib/auth";
import { handleApiError, jsonOk } from "@/lib/http";
import { recordAuditLog } from "@/lib/logger";

const settingsPatchSchema = z.object({
  business: z
    .object({
      brandName: z.string().min(1).max(80),
      legalEntityName: z.string().min(1).max(160),
      taxIdPlaceholder: z.string().max(120),
      whatsappNumber: z.string().max(30),
      supportEmail: z.string().max(160),
      supportPhone: z.string().max(40),
      businessAddress: z.string().max(400),
      currencyCode: z.string().min(3).max(6),
      currencySymbol: z.string().min(1).max(6),
      shippingFlatMinor: z.number().int().min(0),
      freeShippingThresholdMinor: z.number().int().min(0),
      dualSidePrintFeeMinor: z.number().int().min(0),
      shippingIsPlaceholder: z.boolean(),
      paymentGatewayEnabled: z.boolean(),
      paymentProviderName: z.string().max(120),
      enquiryDisclaimer: z.string().max(500),
    })
    .optional(),
  production: z
    .object({
      dtfRollWidthCm: z.number().min(10).max(300),
      rollSafeMarginCm: z.number().min(0).max(15),
      maxSinglePrintHeightCm: z.number().min(10).max(200),
      frontZoneWidthCm: z.number().min(5).max(120),
      frontZoneHeightCm: z.number().min(5).max(150),
      backZoneWidthCm: z.number().min(5).max(120),
      backZoneHeightCm: z.number().min(5).max(150),
      targetPrintDpi: z.number().int().min(72).max(1200),
      minAcceptableDpi: z.number().int().min(72).max(600),
      recommendedDpi: z.number().int().min(150).max(1200),
      mirrorOutputForFilm: z.boolean(),
      blankGarmentCostMinor: z.number().int().min(0),
      dtfCostPerSqCmMinor: z.number().min(0),
      heatPressNotes: z.string().max(1000),
      settingsArePlaceholder: z.boolean(),
    })
    .optional(),
});

export async function GET() {
  try {
    await requireAdminSession(["SUPER_ADMIN", "ADMIN", "PRODUCTION_MANAGER"]);
    const [business, production] = await Promise.all([
      prisma.businessSetting.findUnique({ where: { id: "default" } }),
      prisma.productionSetting.findUnique({ where: { id: "default" } }),
    ]);
    return jsonOk({ business, production });
  } catch (err) {
    return handleApiError(err, "GET /api/admin/settings");
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const admin = await requireAdminSession(["SUPER_ADMIN", "ADMIN"]);
    const body = await req.json();
    const parsed = settingsPatchSchema.parse(body);

    const [business, production] = await Promise.all([
      parsed.business
        ? prisma.businessSetting.upsert({
            where: { id: "default" },
            update: parsed.business,
            create: { id: "default", ...parsed.business },
          })
        : prisma.businessSetting.findUnique({ where: { id: "default" } }),
      parsed.production
        ? prisma.productionSetting.upsert({
            where: { id: "default" },
            update: parsed.production,
            create: { id: "default", ...parsed.production },
          })
        : prisma.productionSetting.findUnique({ where: { id: "default" } }),
    ]);

    await recordAuditLog({
      actorId: admin.sub,
      actorEmail: admin.email,
      action: "SETTINGS_UPDATED",
      entityType: "Settings",
      entityId: "default",
      details: {
        updatedBusiness: Boolean(parsed.business),
        updatedProduction: Boolean(parsed.production),
      },
    });

    return jsonOk({ business, production });
  } catch (err) {
    return handleApiError(err, "PATCH /api/admin/settings");
  }
}
