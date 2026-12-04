import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { requireAdminSession } from "@/lib/auth";
import { adminProductionPatchSchema } from "@/lib/validators";
import { planRollGangSheet } from "@/lib/dtf";
import { handleApiError, jsonError, jsonOk } from "@/lib/http";
import { recordAuditLog } from "@/lib/logger";

export async function GET(req: NextRequest) {
  try {
    await requireAdminSession(["SUPER_ADMIN", "ADMIN", "PRODUCTION_MANAGER"]);
    const { searchParams } = new URL(req.url);
    const qcStatus = searchParams.get("qcStatus")?.trim();

    const [jobs, setting] = await Promise.all([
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
                  customerName: true,
                  status: true,
                },
              },
            },
          },
        },
      }),
      prisma.productionSetting.findUnique({ where: { id: "default" } }),
    ]);

    const gangCandidates = jobs
      .filter((j) => j.qcStatus === "APPROVED" || j.qcStatus === "EXPORTED_FOR_PRINT")
      .map((j) => ({
        id: j.id,
        label: `${j.orderItem.order.reference} [${j.side}] x${j.orderItem.quantity}`,
        widthCm: j.physicalWidthCm,
        heightCm: j.physicalHeightCm,
      }));

    const gangPlan = planRollGangSheet(
      gangCandidates,
      setting?.dtfRollWidthCm ?? 58,
      setting?.rollSafeMarginCm ?? 1.5
    );

    return jsonOk({ jobs, setting, gangPlan });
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
      details: { qcStatus: parsed.qcStatus },
    });

    return jsonOk({ job: updated });
  } catch (err) {
    return handleApiError(err, "PATCH /api/admin/production");
  }
}
