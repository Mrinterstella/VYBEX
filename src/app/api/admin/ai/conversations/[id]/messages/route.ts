import { NextRequest } from "next/server";
import { requireAdminSession } from "@/lib/auth";
import { AI_ALLOWED_ADMIN_ROLES } from "@/lib/admin-ai";
import { AiAgentError, sendAiMessage } from "@/lib/admin-ai-store";
import { adminAiMessageSchema } from "@/lib/validators";
import {
  checkRateLimit,
  handleApiError,
  jsonError,
  jsonOk,
} from "@/lib/http";

export const dynamic = "force-dynamic";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireAdminSession([...AI_ALLOWED_ADMIN_ROLES]);
    if (!checkRateLimit(`ai-msg:${admin.sub}`, 30, 60_000)) {
      return jsonError(
        "Rate limit reached (30 messages per minute). Please wait briefly.",
        429
      );
    }

    const contentLength = Number(req.headers.get("content-length") ?? 0);
    if (contentLength > 16_384) {
      return jsonError("Request payload too large.", 413);
    }

    const { id } = await context.params;
    const rawBody = await req.json();
    const parsed = adminAiMessageSchema.parse(rawBody);

    const result = await sendAiMessage({
      conversationId: id,
      admin,
      prompt: parsed.prompt,
      rangeOverride: parsed.range,
    });

    return jsonOk(result, 201);
  } catch (err) {
    if (err instanceof AiAgentError) {
      return jsonError(err.message, err.status);
    }
    return handleApiError(err, "POST /api/admin/ai/conversations/[id]/messages");
  }
}
