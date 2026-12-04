import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireAdminSession } from "@/lib/auth";
import { handleApiError, jsonError, jsonOk } from "@/lib/http";
import { recordAuditLog } from "@/lib/logger";

const adminSavedPatchSchema = z.object({
  id: z.string().min(1),
  shareEnabled: z.boolean(),
});

export async function GET() {
  try {
    await requireAdminSession(["SUPER_ADMIN", "ADMIN", "PRODUCTION_MANAGER"]);
    const saved = await prisma.savedDesign.findMany({
      orderBy: { lastEditedAt: "desc" },
      take: 100,
      include: {
        customer: { select: { id: true, name: true, email: true } },
        _count: { select: { versions: true } },
      },
    });
    return jsonOk({ savedDesigns: saved });
  } catch (err) {
    return handleApiError(err, "GET /api/admin/designs/saved");
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const admin = await requireAdminSession(["SUPER_ADMIN", "ADMIN"]);
    const body = await req.json();
    const parsed = adminSavedPatchSchema.parse(body);

    const updated = await prisma.savedDesign.update({
      where: { id: parsed.id },
      data: { shareEnabled: parsed.shareEnabled },
    });

    await recordAuditLog({
      actorId: admin.sub,
      actorEmail: admin.email,
      action: parsed.shareEnabled ? "ENABLE_SHARE_LINK" : "REVOKE_SHARE_LINK",
      entityType: "SavedDesign",
      entityId: updated.id,
      details: { name: updated.name },
    });

    return jsonOk({ item: updated });
  } catch (err) {
    return handleApiError(err, "PATCH /api/admin/designs/saved");
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const admin = await requireAdminSession(["SUPER_ADMIN", "ADMIN"]);
    const id = req.nextUrl.searchParams.get("id");
    if (!id) {
      return jsonError("Missing saved design id.", 400);
    }

    await prisma.savedDesign.delete({ where: { id } });

    await recordAuditLog({
      actorId: admin.sub,
      actorEmail: admin.email,
      action: "DELETE_SAVED_DESIGN",
      entityType: "SavedDesign",
      entityId: id,
    });

    return jsonOk({ deleted: true, id });
  } catch (err) {
    return handleApiError(err, "DELETE /api/admin/designs/saved");
  }
}
