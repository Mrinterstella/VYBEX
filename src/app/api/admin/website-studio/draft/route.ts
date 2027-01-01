import { z } from "zod";
import { requireAdminSession } from "@/lib/auth";
import { checkRateLimit, handleApiError, jsonError, jsonOk } from "@/lib/http";
import {
  WebsiteStudioError,
  saveWebsiteStudioDraft,
} from "@/lib/website-studio-store";

const saveDraftBodySchema = z.object({
  config: z.unknown(),
  expectedRevision: z.number().int().min(0).optional(),
});

export async function PUT(req: Request) {
  try {
    const session = await requireAdminSession(["SUPER_ADMIN", "ADMIN"]);
    if (!checkRateLimit(`studio_draft:${session.sub}`, 60, 60_000)) {
      return jsonError("Too many draft saves. Please pause a moment.", 429);
    }

    const body = saveDraftBodySchema.parse(await req.json());
    const saved = await saveWebsiteStudioDraft({
      rawConfig: body.config,
      expectedRevision: body.expectedRevision,
      actorId: session.sub,
      actorEmail: session.email,
    });

    return jsonOk(saved);
  } catch (err) {
    if (err instanceof WebsiteStudioError) {
      return jsonError(err.message, err.status);
    }
    return handleApiError(err, "admin_website_studio_draft_put");
  }
}
