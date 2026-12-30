import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { requireAdminSession } from "@/lib/auth";
import { adminProductionOrderPatchSchema } from "@/lib/validators";
import { handleApiError, jsonError, jsonOk } from "@/lib/http";
import { recordAuditLog } from "@/lib/logger";
import {
  getOrderProductionMeta,
  getOrderProductionTimeline,
  getProductionOperators,
  getProductionStageConfigs,
} from "@/lib/production-store";
import {
  ORDER_PROD_META_AUDIT_ACTION,
  ORDER_PROD_METHOD_AUDIT_ACTION,
  ORDER_PROD_STAGE_AUDIT_ACTION,
  canMoveProductionStage,
  getValidTargetStages,
  resolveNextOperatorAssignment,
  shouldLogProductionMethodChange,
} from "@/lib/production-workflow";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ orderId: string }> }
) {
  try {
    await requireAdminSession(["SUPER_ADMIN", "ADMIN", "PRODUCTION_MANAGER"]);
    const { orderId } = await context.params;

    const order = await prisma.order.findUnique({
      where: { id: orderId },
      select: {
        id: true,
        reference: true,
        status: true,
        paymentStatus: true,
        createdAt: true,
        updatedAt: true,
        items: {
          select: {
            id: true,
            productName: true,
            sku: true,
            colorName: true,
            fitName: true,
            sizeCode: true,
            quantity: true,
            productionJobs: {
              include: {
                artworkUpload: {
                  select: {
                    id: true,
                    originalFilename: true,
                    pixelWidth: true,
                    pixelHeight: true,
                    mimeType: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!order) {
      return jsonError("Order not found.", 404);
    }

    const [meta, stageConfigs, operators, timeline] = await Promise.all([
      getOrderProductionMeta(order),
      getProductionStageConfigs(),
      getProductionOperators(),
      getOrderProductionTimeline(order.id),
    ]);

    return jsonOk({
      order,
      meta,
      stageConfigs,
      operators,
      timeline,
      validTargetStages: getValidTargetStages(meta.stage),
    });
  } catch (err) {
    return handleApiError(err, "GET /api/admin/production/orders/[orderId]");
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ orderId: string }> }
) {
  try {
    const admin = await requireAdminSession(["SUPER_ADMIN", "ADMIN", "PRODUCTION_MANAGER"]);
    const { orderId } = await context.params;
    const body = await req.json();
    const parsed = adminProductionOrderPatchSchema.parse(body);

    const order = await prisma.order.findUnique({
      where: { id: orderId },
      select: { id: true, reference: true, status: true, updatedAt: true },
    });
    if (!order) {
      return jsonError("Order not found.", 404);
    }

    const [currentMeta, operators] = await Promise.all([
      getOrderProductionMeta(order),
      getProductionOperators(),
    ]);

    // Audit Fix #4: Enforce stage transition rules on detail page too.
    if (
      parsed.stage !== undefined &&
      parsed.stage !== currentMeta.stage &&
      !canMoveProductionStage(currentMeta.stage, parsed.stage)
    ) {
      const allowed = getValidTargetStages(currentMeta.stage);
      return jsonError(
        `Cannot move order from ${currentMeta.stage} to ${parsed.stage}. Allowed targets: ${allowed.join(", ") || "none"}.`,
        409
      );
    }

    // Audit Fix #3: Never silently clear an existing inactive operator on unrelated saves.
    const nextOperator = resolveNextOperatorAssignment(
      {
        id: currentMeta.assignedOperatorId,
        label: currentMeta.assignedOperatorLabel,
      },
      {
        assignedOperatorId: parsed.assignedOperatorId,
        explicitOperatorChange: parsed.explicitOperatorChange,
      },
      operators
    );

    // Audit Fix #2: Only record a method change audit event when value actually changes.
    const methodChanged = shouldLogProductionMethodChange(
      currentMeta.productionMethod,
      parsed.productionMethod
    );

    const stageChanged =
      parsed.stage !== undefined && parsed.stage !== currentMeta.stage;
    const operatorChanged = nextOperator.id !== currentMeta.assignedOperatorId;
    const batchChanged =
      parsed.rollBatchCode !== undefined &&
      parsed.rollBatchCode !== currentMeta.rollBatchCode;
    const notesChanged =
      parsed.internalNotes !== undefined &&
      parsed.internalNotes !== currentMeta.internalNotes;

    const nextMeta = {
      ...currentMeta,
      stage: parsed.stage ?? currentMeta.stage,
      productionMethod: methodChanged && parsed.productionMethod
        ? parsed.productionMethod
        : currentMeta.productionMethod,
      assignedOperatorId: nextOperator.id,
      assignedOperatorLabel: nextOperator.label,
      rollBatchCode:
        parsed.rollBatchCode !== undefined
          ? parsed.rollBatchCode
          : currentMeta.rollBatchCode,
      internalNotes:
        parsed.internalNotes !== undefined
          ? parsed.internalNotes
          : currentMeta.internalNotes,
      updatedAt: new Date().toISOString(),
    };

    if (stageChanged) {
      await recordAuditLog({
        actorId: admin.sub,
        actorEmail: admin.email,
        action: ORDER_PROD_STAGE_AUDIT_ACTION,
        entityType: "OrderProduction",
        entityId: order.id,
        details: {
          fromStage: currentMeta.stage,
          stage: nextMeta.stage,
        },
      });
    }

    if (methodChanged && parsed.productionMethod) {
      await recordAuditLog({
        actorId: admin.sub,
        actorEmail: admin.email,
        action: ORDER_PROD_METHOD_AUDIT_ACTION,
        entityType: "OrderProduction",
        entityId: order.id,
        details: {
          previousMethod: currentMeta.productionMethod,
          productionMethod: parsed.productionMethod,
        },
      });
    }

    if (operatorChanged || batchChanged || notesChanged) {
      await recordAuditLog({
        actorId: admin.sub,
        actorEmail: admin.email,
        action: ORDER_PROD_META_AUDIT_ACTION,
        entityType: "OrderProduction",
        entityId: order.id,
        details: {
          assignedOperatorId: nextMeta.assignedOperatorId,
          assignedOperatorLabel: nextMeta.assignedOperatorLabel,
          rollBatchCode: nextMeta.rollBatchCode,
          internalNotes: nextMeta.internalNotes,
        },
      });
    }

    const timeline = await getOrderProductionTimeline(order.id);
    return jsonOk({
      meta: nextMeta,
      timeline,
      validTargetStages: getValidTargetStages(nextMeta.stage),
      methodChangeLogged: methodChanged,
      operatorPreserved: !operatorChanged,
    });
  } catch (err) {
    return handleApiError(err, "PATCH /api/admin/production/orders/[orderId]");
  }
}
