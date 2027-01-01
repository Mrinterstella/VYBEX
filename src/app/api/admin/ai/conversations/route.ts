import { NextRequest } from "next/server";
import { requireAdminSession } from "@/lib/auth";
import { AI_ALLOWED_ADMIN_ROLES } from "@/lib/admin-ai";
import {
  AiAgentError,
  createAiConversation,
  listAiConversations,
} from "@/lib/admin-ai-store";
import { adminAiCreateConversationSchema } from "@/lib/validators";
import {
  checkRateLimit,
  handleApiError,
  jsonError,
  jsonOk,
} from "@/lib/http";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const admin = await requireAdminSession([...AI_ALLOWED_ADMIN_ROLES]);
    const conversations = await listAiConversations(admin.sub);
    return jsonOk({ conversations });
  } catch (err) {
    return handleApiError(err, "GET /api/admin/ai/conversations");
  }
}

export async function POST(req: NextRequest) {
  try {
    const admin = await requireAdminSession([...AI_ALLOWED_ADMIN_ROLES]);
    if (!checkRateLimit(`ai-conv-create:${admin.sub}`, 20, 60_000)) {
      return jsonError("Too many new sessions created. Please wait a minute.", 429);
    }

    const rawBody = await req.json().catch(() => ({}));
    const parsed = adminAiCreateConversationSchema.parse(rawBody ?? {});
    const conversation = await createAiConversation({
      ownerId: admin.sub,
      ownerEmail: admin.email,
      title: parsed.title,
    });

    return jsonOk({ conversation }, 201);
  } catch (err) {
    if (err instanceof AiAgentError) {
      return jsonError(err.message, err.status);
    }
    return handleApiError(err, "POST /api/admin/ai/conversations");
  }
}
