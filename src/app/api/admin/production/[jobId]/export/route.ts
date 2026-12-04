import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { requireAdminSession } from "@/lib/auth";
import { generateDtfProductionPng } from "@/lib/dtf";
import { readPrivateBuffer } from "@/lib/storage";
import { handleApiError, jsonError, jsonOk } from "@/lib/http";
import { recordAuditLog } from "@/lib/logger";
import type { TShirtCustomConfig } from "@/lib/types";

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ jobId: string }> }
) {
  try {
    const admin = await requireAdminSession(["SUPER_ADMIN", "ADMIN", "PRODUCTION_MANAGER"]);
    const { jobId } = await context.params;

    const [job, settings] = await Promise.all([
      prisma.productionJob.findUnique({
        where: { id: jobId },
        include: {
          orderItem: true,
          artworkUpload: true,
        },
      }),
      prisma.productionSetting.findUnique({ where: { id: "default" } }),
    ]);

    if (!job) {
      return jsonError("Production job not found.", 404);
    }

    const rollWidth = settings?.dtfRollWidthCm ?? 58;
    const rollMargin = settings?.rollSafeMarginCm ?? 1.5;
    const usableRollWidth = Math.max(5, rollWidth - rollMargin * 2);

    if (job.physicalWidthCm > usableRollWidth) {
      return jsonError(
        `Print width (${job.physicalWidthCm} cm) exceeds usable roll width (${usableRollWidth} cm).`,
        400
      );
    }

    const customCfg = JSON.parse(job.orderItem.customConfigJson) as TShirtCustomConfig;
    const sideCfg = job.side === "FRONT" ? customCfg.front : customCfg.back;

    const uploadBuffer = job.artworkUpload
      ? await readPrivateBuffer("uploads", job.artworkUpload.storagePath)
      : null;

    const generated = await generateDtfProductionPng({
      sideConfig: sideCfg,
      physicalWidthCm: job.physicalWidthCm,
      physicalHeightCm: job.physicalHeightCm,
      targetDpi: settings?.targetPrintDpi ?? 300,
      mirrorOutputForFilm: settings?.mirrorOutputForFilm ?? true,
      uploadBuffer,
    });

    const updated = await prisma.productionJob.update({
      where: { id: job.id },
      data: {
        productionFilePath: generated.filename,
        productionPixelW: generated.pixelWidth,
        productionPixelH: generated.pixelHeight,
        rollWidthSnapshotCm: rollWidth,
        exportedAt: new Date(),
        qcStatus:
          job.qcStatus === "APPROVED" ? "EXPORTED_FOR_PRINT" : job.qcStatus,
      },
    });

    await recordAuditLog({
      actorId: admin.sub,
      actorEmail: admin.email,
      action: "PRODUCTION_PNG_EXPORTED",
      entityType: "ProductionJob",
      entityId: job.id,
      details: {
        pixelWidth: generated.pixelWidth,
        pixelHeight: generated.pixelHeight,
        targetDpi: settings?.targetPrintDpi ?? 300,
      },
    });

    return jsonOk({ job: updated });
  } catch (err) {
    return handleApiError(err, "POST /api/admin/production/[jobId]/export");
  }
}
