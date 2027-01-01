import { z } from "zod";
import { requireAdminSession } from "@/lib/auth";
import { handleApiError, jsonError, jsonOk } from "@/lib/http";
import {
  WebsiteStudioError,
  deleteStudioAsset,
  updateStudioAssetMeta,
} from "@/lib/website-studio-store";

const patchAssetSchema = z.object({
  altText: z.string().max(200).optional(),
  folder: z.string().max(60).optional(),
  focalPoint: z.enum(["center", "top", "bottom"]).optional(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ assetId: string }> }
) {
  try {
    const session = await requireAdminSession(["SUPER_ADMIN", "ADMIN"]);
    const { assetId } = await context.params;
    const body = patchAssetSchema.parse(await req.json());

    const updated = await updateStudioAssetMeta({
      assetId,
      altText: body.altText,
      folder: body.folder,
      focalPoint: body.focalPoint,
      actorId: session.sub,
      actorEmail: session.email,
    });
    return jsonOk({ asset: updated });
  } catch (err) {
    if (err instanceof WebsiteStudioError) {
      return jsonError(err.message, err.status);
    }
    return handleApiError(err, "admin_website_studio_asset_patch");
  }
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ assetId: string }> }
) {
  try {
    const session = await requireAdminSession(["SUPER_ADMIN", "ADMIN"]);
    const { assetId } = await context.params;
    const url = new URL(req.url);
    const force = url.searchParams.get("force") === "true";

    await deleteStudioAsset({
      assetId,
      force,
      actorId: session.sub,
      actorEmail: session.email,
    });
    return jsonOk({ deleted: true, id: assetId });
  } catch (err) {
    if (err instanceof WebsiteStudioError) {
      return jsonError(err.message, err.status);
    }
    return handleApiError(err, "admin_website_studio_asset_delete");
  }
}
