import { NextRequest } from "next/server";
import { requireAdminSession } from "@/lib/auth";
import { AI_ALLOWED_ADMIN_ROLES } from "@/lib/admin-ai";
import {
  AiAgentError,
  deleteAiConversation,
  getAiConversation,
} from "@/lib/admin-ai-store";
import { handleApiError, jsonError, jsonOk } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireAdminSession([...AI_ALLOWED_ADMIN_ROLES]);
    const { id } = await context.params;
    const conversation = await getAiConversation(id, admin.sub);
    if (!conversation) {
      return jsonError("Conversation not found.", 404);
    }
    return jsonOk({ conversation });
  } catch (err) {
    if (err instanceof AiAgentError) {
      return jsonError(err.message, err.status);
    }
    return handleApiError(err, "GET /api/admin/ai/conversations/[id]");
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireAdminSession([...AI_ALLOWED_ADMIN_ROLES]);
    const { id } = await context.params;
    await deleteAiConversation({
      conversationId: id,
      ownerId: admin.sub,
      ownerEmail: admin.email,
    });
    return jsonOk({ deleted: true, id });
  } catch (err) {
    if (err instanceof AiAgentError) {
      return jsonError(err.message, err.status);
    }
    return handleApiError(err, "DELETE /api/admin/ai/conversations/[id]");
  }
}
