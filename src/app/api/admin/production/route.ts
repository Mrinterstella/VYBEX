import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { requireAdminSession } from "@/lib/auth";
import { adminProductionPatchSchema } from "@/lib/validators";
import { planRollGangSheet } from "@/lib/dtf";
import { handleApiError, jsonError, jsonOk } from "@/lib/http";
import { recordAuditLog } from "@/lib/logger";
import {
  getOrderProductionMetaMap,
  getProductionOperators,
  getProductionStageConfigs,
} from "@/lib/production-store";
import {
  resolveRollWidthCm,
  sanitizeLegacyJobForProduction,
  toKanbanCardDTO,
} from "@/lib/production-workflow";

export async function GET(req: NextRequest) {
  try {
    await requireAdminSession(["SUPER_ADMIN", "ADMIN", "PRODUCTION_MANAGER"]);
    const { searchParams } = new URL(req.url);
    const qcStatus = searchParams.get("qcStatus")?.trim();

    const [rawJobs, setting, orders, stageConfigs, operators] = await Promise.all([
      prisma.productionJob.findMany({
        where: {
          ...(qcStatus && qcStatus !== "ALL" ? { qcStatus } : {}),
        },
        orderBy: { createdAt: "desc" },
        include: {
          artworkUpload: true,
          orderItem: {
            include: {
              order: {
                select: {
                  id: true,
                  reference: true,
                  status: true,
                },
              },
            },
          },
        },
      }),
      prisma.productionSetting.findUnique({ where: { id: "default" } }),
      prisma.order.findMany({
        where: { status: { not: "CANCELLED" } },
        orderBy: { updatedAt: "desc" },
        take: 150,
        select: {
          id: true,
          reference: true,
          status: true,
          updatedAt: true,
          items: {
            select: {
              id: true,
              productionJobs: {
                select: {
                  id: true,
                  qcStatus: true,
                  transparencyWarning: true,
                  contrastWarning: true,
                  rollBatchCode: true,
                },
              },
            },
          },
        },
      }),
      getProductionStageConfigs(),
      getProductionOperators(),
    ]);

    // Audit Fix #6: Strip any customer PII from legacy production jobs payload.
    const jobs = rawJobs.map((job) =>
      sanitizeLegacyJobForProduction(
        job as unknown as {
          orderItem: { order: Record<string, unknown>; [key: string]: unknown };
          [key: string]: unknown;
        }
      )
    );

    const rollWidthCm = resolveRollWidthCm(setting);
    const safeMarginCm =
      typeof setting?.rollSafeMarginCm === "number" ? setting.rollSafeMarginCm : 0;

    const gangCandidates = rawJobs
      .filter((j) => j.qcStatus === "APPROVED" || j.qcStatus === "EXPORTED_FOR_PRINT")
      .map((j) => ({
        id: j.id,
        label: `${j.orderItem.order.reference} [${j.side}] x${j.orderItem.quantity}`,
        widthCm: j.physicalWidthCm,
        heightCm: j.physicalHeightCm,
      }));

    // Audit Fix #5: Only compute gang sheet plan once roll width is actually configured.
    const gangPlan =
      rollWidthCm !== null
        ? planRollGangSheet(gangCandidates, rollWidthCm, safeMarginCm)
        : null;

    const metaMap = await getOrderProductionMetaMap(orders);
    const kanbanCards = orders.map((order) => {
      const meta = metaMap.get(order.id)!;
      return toKanbanCardDTO({ order, meta });
    });

    return jsonOk({
      jobs,
      setting: setting
        ? {
            ...setting,
            dtfRollWidthCm: rollWidthCm,
          }
        : null,
      gangPlan,
      stageConfigs,
      kanbanCards,
      operators,
    });
  } catch (err) {
    return handleApiError(err, "GET /api/admin/production");
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const admin = await requireAdminSession(["SUPER_ADMIN", "ADMIN", "PRODUCTION_MANAGER"]);
    const body = await req.json();
    const parsed = adminProductionPatchSchema.parse(body);

    const existing = await prisma.productionJob.findUnique({
      where: { id: parsed.jobId },
    });
    if (!existing) {
      return jsonError("Production job not found.", 404);
    }

    const nextNotes =
      parsed.reviewerNotes !== undefined
        ? parsed.reviewerNotes
        : existing.reviewerNotes;
    const nextBatch =
      parsed.rollBatchCode !== undefined
        ? parsed.rollBatchCode
        : existing.rollBatchCode;

    const qcChanged = existing.qcStatus !== parsed.qcStatus;
    const notesChanged = existing.reviewerNotes !== nextNotes;
    const batchChanged = (existing.rollBatchCode ?? "") !== (nextBatch ?? "");

    if (!qcChanged && !notesChanged && !batchChanged) {
      return jsonOk({ job: existing, unchanged: true });
    }

    const updated = await prisma.productionJob.update({
      where: { id: parsed.jobId },
      data: {
        qcStatus: parsed.qcStatus,
        ...(parsed.reviewerNotes !== undefined
          ? { reviewerNotes: parsed.reviewerNotes }
          : {}),
        ...(parsed.rollBatchCode !== undefined
          ? { rollBatchCode: parsed.rollBatchCode }
          : {}),
        reviewedBy: admin.email,
        reviewedAt: new Date(),
      },
    });

    await recordAuditLog({
      actorId: admin.sub,
      actorEmail: admin.email,
      action: "PRODUCTION_QC_UPDATED",
      entityType: "ProductionJob",
      entityId: parsed.jobId,
      details: {
        previousQcStatus: existing.qcStatus,
        qcStatus: parsed.qcStatus,
        ...(notesChanged ? { reviewerNotesUpdated: true } : {}),
        ...(batchChanged ? { rollBatchCode: nextBatch } : {}),
      },
    });

    return jsonOk({ job: updated });
  } catch (err) {
    return handleApiError(err, "PATCH /api/admin/production");
  }
}
