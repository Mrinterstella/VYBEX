import { NextRequest } from "next/server";
import { requireAdminSession } from "@/lib/auth";
import { AI_ALLOWED_ADMIN_ROLES } from "@/lib/admin-ai";
import { AiAgentError, resolveAiAction } from "@/lib/admin-ai-store";
import { adminAiActionDecisionSchema } from "@/lib/validators";
import {
  checkRateLimit,
  handleApiError,
  jsonError,
  jsonOk,
} from "@/lib/http";

export const dynamic = "force-dynamic";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ actionId: string }> }
) {
  try {
    const admin = await requireAdminSession([...AI_ALLOWED_ADMIN_ROLES]);
    if (!checkRateLimit(`ai-action:${admin.sub}`, 20, 60_000)) {
      return jsonError("Rate limit reached for action confirmation.", 429);
    }

    const { actionId } = await context.params;
    const rawBody = await req.json();
    const parsed = adminAiActionDecisionSchema.parse(rawBody);

    const action = await resolveAiAction({
      actionId,
      decision: parsed.decision,
      admin,
    });

    return jsonOk({ action });
  } catch (err) {
    if (err instanceof AiAgentError) {
      return jsonError(err.message, err.status);
    }
    return handleApiError(err, "POST /api/admin/ai/actions/[actionId]");
  }
}
