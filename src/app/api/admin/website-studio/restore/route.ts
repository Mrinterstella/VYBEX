import { z } from "zod";
import { requireAdminSession } from "@/lib/auth";
import { checkRateLimit, handleApiError, jsonError, jsonOk } from "@/lib/http";
import {
  WebsiteStudioError,
  restoreStudioVersionToDraft,
} from "@/lib/website-studio-store";

const restoreBodySchema = z.object({
  versionId: z.string().min(1).max(80),
  confirmRestore: z.boolean(),
});

export async function POST(req: Request) {
  try {
    const session = await requireAdminSession(["SUPER_ADMIN", "ADMIN"]);
    if (!checkRateLimit(`studio_restore:${session.sub}`, 20, 60_000)) {
      return jsonError("Too many restore requests. Please wait a moment.", 429);
    }

    const body = restoreBodySchema.parse(await req.json());
    const restored = await restoreStudioVersionToDraft({
      versionId: body.versionId,
      confirmRestore: body.confirmRestore,
      actorId: session.sub,
      actorEmail: session.email,
    });

    return jsonOk(restored);
  } catch (err) {
    if (err instanceof WebsiteStudioError) {
      return jsonError(err.message, err.status);
    }
    return handleApiError(err, "admin_website_studio_restore_post");
  }
}
