import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { requireAdminSession } from "@/lib/auth";
import { adminProductionStagesPatchSchema } from "@/lib/validators";
import { handleApiError, jsonOk } from "@/lib/http";
import { recordAuditLog } from "@/lib/logger";
import {
  getProductionStageConfigs,
  saveProductionStageConfigs,
} from "@/lib/production-store";
import { resolveRollWidthCm } from "@/lib/production-workflow";

export async function GET() {
  try {
    await requireAdminSession(["SUPER_ADMIN", "ADMIN", "PRODUCTION_MANAGER"]);

    const [stageConfigs, setting] = await Promise.all([
      getProductionStageConfigs(),
      prisma.productionSetting.findUnique({ where: { id: "default" } }),
    ]);

    return jsonOk({
      stageConfigs,
      setting: setting
        ? {
            id: setting.id,
            dtfRollWidthCm: resolveRollWidthCm(setting),
            rollSafeMarginCm: setting.rollSafeMarginCm,
            maxSinglePrintHeightCm: setting.maxSinglePrintHeightCm,
            heatPressNotes: setting.heatPressNotes,
            settingsArePlaceholder: setting.settingsArePlaceholder,
            updatedAt: setting.updatedAt,
          }
        : null,
    });
  } catch (err) {
    return handleApiError(err, "GET /api/admin/production/stages");
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const admin = await requireAdminSession(["SUPER_ADMIN", "ADMIN", "PRODUCTION_MANAGER"]);
    const body = await req.json();
    const parsed = adminProductionStagesPatchSchema.parse(body);

    let stageConfigs = await getProductionStageConfigs();
    if (parsed.stages) {
      stageConfigs = await saveProductionStageConfigs(parsed.stages, admin);
    }

    const rollPatch: Record<string, unknown> = {};
    if (parsed.dtfRollWidthCm !== undefined) {
      rollPatch.dtfRollWidthCm = parsed.dtfRollWidthCm;
      rollPatch.settingsArePlaceholder = false;
    }
    if (parsed.rollSafeMarginCm !== undefined) {
      rollPatch.rollSafeMarginCm = parsed.rollSafeMarginCm;
    }
    if (parsed.maxSinglePrintHeightCm !== undefined) {
      rollPatch.maxSinglePrintHeightCm = parsed.maxSinglePrintHeightCm;
    }
    if (parsed.heatPressNotes !== undefined) {
      rollPatch.heatPressNotes = parsed.heatPressNotes;
    }

    let setting = await prisma.productionSetting.findUnique({
      where: { id: "default" },
    });

    if (Object.keys(rollPatch).length > 0) {
      setting = await prisma.productionSetting.upsert({
        where: { id: "default" },
        create: {
          id: "default",
          ...(parsed.dtfRollWidthCm !== undefined
            ? { dtfRollWidthCm: parsed.dtfRollWidthCm }
            : {}),
          ...(parsed.rollSafeMarginCm !== undefined
            ? { rollSafeMarginCm: parsed.rollSafeMarginCm }
            : {}),
          ...(parsed.maxSinglePrintHeightCm !== undefined
            ? { maxSinglePrintHeightCm: parsed.maxSinglePrintHeightCm }
            : {}),
          ...(parsed.heatPressNotes !== undefined
            ? { heatPressNotes: parsed.heatPressNotes }
            : {}),
          settingsArePlaceholder: false,
        },
        update: rollPatch,
      });

      await recordAuditLog({
        actorId: admin.sub,
        actorEmail: admin.email,
        action: "PRODUCTION_ROLL_SETTINGS_UPDATED",
        entityType: "ProductionSetting",
        entityId: "default",
        details: rollPatch,
      });
    }

    return jsonOk({
      stageConfigs,
      setting: setting
        ? {
            id: setting.id,
            dtfRollWidthCm: resolveRollWidthCm(setting),
            rollSafeMarginCm: setting.rollSafeMarginCm,
            maxSinglePrintHeightCm: setting.maxSinglePrintHeightCm,
            heatPressNotes: setting.heatPressNotes,
            settingsArePlaceholder: setting.settingsArePlaceholder,
            updatedAt: setting.updatedAt,
          }
        : null,
    });
  } catch (err) {
    return handleApiError(err, "PATCH /api/admin/production/stages");
  }
}
