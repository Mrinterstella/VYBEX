import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { requireAdminSession } from "@/lib/auth";
import { generateDtfProductionPng } from "@/lib/dtf";
import { readPrivateBuffer } from "@/lib/storage";
import { handleApiError, jsonError, jsonOk } from "@/lib/http";
import { recordAuditLog } from "@/lib/logger";
import { collectUploadedArtworkIds, getSideConfigByName } from "@/lib/studio-layers";
import { resolveRollWidthCm } from "@/lib/production-workflow";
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

    const rollWidth = resolveRollWidthCm(settings);
    if (rollWidth === null) {
      return jsonError(
        "DTF roll width is not configured. Save roll settings in Production → Stage & Roll Settings before exporting.",
        400
      );
    }
    const rollMargin = settings?.rollSafeMarginCm ?? 0;
    const usableRollWidth = Math.max(5, rollWidth - rollMargin * 2);

    if (job.physicalWidthCm > usableRollWidth) {
      return jsonError(
        `Print width (${job.physicalWidthCm} cm) exceeds usable roll width (${usableRollWidth} cm).`,
        400
      );
    }

    const customCfg = JSON.parse(job.orderItem.customConfigJson) as TShirtCustomConfig;
    const sideKeyMap = {
      FRONT: "front",
      BACK: "back",
      LEFT_SLEEVE: "leftSleeve",
      RIGHT_SLEEVE: "rightSleeve",
    } as const;
    const sideKey = sideKeyMap[job.side as keyof typeof sideKeyMap];
    const sideCfg = sideKey ? getSideConfigByName(customCfg, sideKey) : undefined;
    if (!sideKey || !sideCfg) {
      return jsonError(`Print side configuration missing for job side "${job.side}".`, 400);
    }

    const uploadBuffersById = new Map<string, Buffer>();
    if (job.artworkUpload) {
      uploadBuffersById.set(
        job.artworkUpload.id,
        await readPrivateBuffer("uploads", job.artworkUpload.storagePath)
      );
    }

    const referencedIds = collectUploadedArtworkIds(customCfg, sideKey).filter(
      (id) => !uploadBuffersById.has(id)
    );
    if (referencedIds.length > 0) {
      const uploads = await prisma.artworkUpload.findMany({
        where: { id: { in: referencedIds } },
      });
      for (const upload of uploads) {
        uploadBuffersById.set(
          upload.id,
          await readPrivateBuffer("uploads", upload.storagePath)
        );
      }
    }

    const isSleeve = sideKey === "leftSleeve" || sideKey === "rightSleeve";
    const generated = await generateDtfProductionPng({
      side: sideKey,
      sideConfig: sideCfg,
      physicalWidthCm: job.physicalWidthCm,
      physicalHeightCm: job.physicalHeightCm,
      zoneWidthCm: isSleeve ? 12 : 28,
      zoneHeightCm: isSleeve ? 12 : 36,
      targetDpi: settings?.targetPrintDpi ?? 300,
      mirrorOutputForFilm: settings?.mirrorOutputForFilm ?? true,
      uploadBuffer: job.artworkUpload
        ? uploadBuffersById.get(job.artworkUpload.id) ?? null
        : null,
      uploadBuffersById,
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
