import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireAdminSession } from "@/lib/auth";
import { readPrivateBuffer } from "@/lib/storage";
import { handleApiError, jsonError } from "@/lib/http";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ kind: string; id: string }> }
) {
  try {
    await requireAdminSession(["SUPER_ADMIN", "ADMIN", "PRODUCTION_MANAGER"]);
    const { kind, id } = await context.params;
    const { searchParams } = new URL(req.url);

    if (kind === "original") {
      const upload = await prisma.artworkUpload.findUnique({ where: { id } });
      if (!upload) return jsonError("Uploaded file not found.", 404);
      const buf = await readPrivateBuffer("uploads", upload.storagePath);
      return new NextResponse(new Uint8Array(buf), {
        status: 200,
        headers: {
          "Content-Type": upload.mimeType,
          "Content-Disposition": `attachment; filename="${upload.originalFilename.replace(/[^a-zA-Z0-9._-]/g, "_")}"`,
          "X-Content-Type-Options": "nosniff",
          "Cache-Control": "no-store",
        },
      });
    }

    if (kind === "production") {
      const job = await prisma.productionJob.findUnique({
        where: { id },
        include: { orderItem: { include: { order: true } } },
      });
      if (!job || !job.productionFilePath) {
        return jsonError("Production print file not yet exported.", 404);
      }
      const buf = await readPrivateBuffer("production", job.productionFilePath);
      const outName = `${job.orderItem.order.reference}-${job.side}-DTF-${job.physicalWidthCm}x${job.physicalHeightCm}cm.png`;
      return new NextResponse(new Uint8Array(buf), {
        status: 200,
        headers: {
          "Content-Type": "image/png",
          "Content-Disposition": `attachment; filename="${outName}"`,
          "X-Content-Type-Options": "nosniff",
          "Cache-Control": "no-store",
        },
      });
    }

    if (kind === "preview") {
      const side = searchParams.get("side") === "back" ? "back" : "front";
      const item = await prisma.orderItem.findUnique({ where: { id } });
      const file = side === "back" ? item?.backPreviewPath : item?.frontPreviewPath;
      if (!file) return jsonError("Preview snapshot not available.", 404);
      const buf = await readPrivateBuffer("previews", file);
      return new NextResponse(new Uint8Array(buf), {
        status: 200,
        headers: {
          "Content-Type": "image/png",
          "X-Content-Type-Options": "nosniff",
          "Cache-Control": "private, max-age=3600",
        },
      });
    }

    return jsonError("Unsupported private file bucket.", 400);
  } catch (err) {
    return handleApiError(err, "GET /api/admin/files/[kind]/[id]");
  }
}
