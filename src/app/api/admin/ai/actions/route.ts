import { NextRequest } from "next/server";
import { requireAdminSession } from "@/lib/auth";
import { AI_ALLOWED_ADMIN_ROLES } from "@/lib/admin-ai";
import { AiAgentError, proposeExplicitAiAction } from "@/lib/admin-ai-store";
import { adminAiActionProposeSchema } from "@/lib/validators";
import {
  checkRateLimit,
  handleApiError,
  jsonError,
  jsonOk,
} from "@/lib/http";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const admin = await requireAdminSession([...AI_ALLOWED_ADMIN_ROLES]);
    if (!checkRateLimit(`ai-propose:${admin.sub}`, 20, 60_000)) {
      return jsonError("Rate limit reached for action proposals.", 429);
    }

    const rawBody = await req.json();
    const parsed = adminAiActionProposeSchema.parse(rawBody);

    const action = await proposeExplicitAiAction({
      conversationId: parsed.conversationId,
      admin,
      actionType: parsed.actionType,
      targetId: parsed.targetId,
      nextStatus: parsed.nextStatus,
      note: parsed.note,
    });

    return jsonOk({ action }, 201);
  } catch (err) {
    if (err instanceof AiAgentError) {
      return jsonError(err.message, err.status);
    }
    return handleApiError(err, "POST /api/admin/ai/actions");
  }
}
