import { z } from "zod";
import { requireAdminSession } from "@/lib/auth";
import { checkRateLimit, handleApiError, jsonError, jsonOk } from "@/lib/http";
import {
  WebsiteStudioError,
  publishWebsiteStudioConfig,
} from "@/lib/website-studio-store";

const publishBodySchema = z.object({
  confirmPublish: z.boolean(),
  note: z.string().max(200).optional(),
  config: z.unknown().optional(),
  expectedRevision: z.number().int().min(0).optional(),
});

export async function POST(req: Request) {
  try {
    const session = await requireAdminSession(["SUPER_ADMIN", "ADMIN"]);
    if (!checkRateLimit(`studio_publish:${session.sub}`, 20, 60_000)) {
      return jsonError("Too many publish requests. Please wait before trying again.", 429);
    }

    const body = publishBodySchema.parse(await req.json());
    const version = await publishWebsiteStudioConfig({
      confirmPublish: body.confirmPublish,
      note: body.note,
      rawConfig: body.config,
      expectedRevision: body.expectedRevision,
      actorId: session.sub,
      actorEmail: session.email,
    });

    return jsonOk({
      id: version.id,
      version: version.version,
      note: version.note,
      publishedByEmail: version.publishedByEmail,
      publishedAt: version.publishedAt,
      config: version.config,
    });
  } catch (err) {
    if (err instanceof WebsiteStudioError) {
      return jsonError(err.message, err.status);
    }
    return handleApiError(err, "admin_website_studio_publish_post");
  }
}
