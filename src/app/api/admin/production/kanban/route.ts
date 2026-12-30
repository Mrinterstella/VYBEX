import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { requireAdminSession } from "@/lib/auth";
import { adminProductionKanbanMoveSchema } from "@/lib/validators";
import { handleApiError, jsonError, jsonOk } from "@/lib/http";
import { recordAuditLog } from "@/lib/logger";
import {
  getOrderProductionMeta,
  getOrderProductionMetaMap,
  getProductionStageConfigs,
} from "@/lib/production-store";
import {
  ORDER_PROD_STAGE_AUDIT_ACTION,
  canMoveProductionStage,
  getValidTargetStages,
  toKanbanCardDTO,
} from "@/lib/production-workflow";

export async function GET() {
  try {
    await requireAdminSession(["SUPER_ADMIN", "ADMIN", "PRODUCTION_MANAGER"]);

    const [orders, stageConfigs] = await Promise.all([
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
    ]);

    const metaMap = await getOrderProductionMetaMap(orders);
    const cards = orders.map((order) =>
      toKanbanCardDTO({ order, meta: metaMap.get(order.id)! })
    );

    return jsonOk({ stageConfigs, cards });
  } catch (err) {
    return handleApiError(err, "GET /api/admin/production/kanban");
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const admin = await requireAdminSession(["SUPER_ADMIN", "ADMIN", "PRODUCTION_MANAGER"]);
    const body = await req.json();
    const parsed = adminProductionKanbanMoveSchema.parse(body);

    const order = await prisma.order.findUnique({
      where: { id: parsed.orderId },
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
    });

    if (!order) {
      return jsonError("Order not found.", 404);
    }

    const currentMeta = await getOrderProductionMeta(order);
    if (currentMeta.stage === parsed.toStage) {
      return jsonOk({
        card: toKanbanCardDTO({ order, meta: currentMeta }),
        unchanged: true,
      });
    }

    // Audit Fix #4: Enforce allowed Kanban stage transitions server-side.
    if (!canMoveProductionStage(currentMeta.stage, parsed.toStage)) {
      const allowed = getValidTargetStages(currentMeta.stage);
      return jsonError(
        `Cannot move order from ${currentMeta.stage} to ${parsed.toStage}. Allowed targets: ${allowed.join(", ") || "none"}.`,
        409
      );
    }

    const nextMeta = {
      ...currentMeta,
      stage: parsed.toStage,
      updatedAt: new Date().toISOString(),
    };

    await recordAuditLog({
      actorId: admin.sub,
      actorEmail: admin.email,
      action: ORDER_PROD_STAGE_AUDIT_ACTION,
      entityType: "OrderProduction",
      entityId: order.id,
      details: {
        fromStage: currentMeta.stage,
        stage: parsed.toStage,
        ...(parsed.note?.trim() ? { note: parsed.note.trim() } : {}),
      },
    });

    return jsonOk({
      card: toKanbanCardDTO({ order, meta: nextMeta }),
    });
  } catch (err) {
    return handleApiError(err, "PATCH /api/admin/production/kanban");
  }
}
