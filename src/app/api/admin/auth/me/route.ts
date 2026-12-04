import { requireAdminSession } from "@/lib/auth";
import { handleApiError, jsonOk } from "@/lib/http";

export async function GET() {
  try {
    const session = await requireAdminSession();
    return jsonOk({ user: session });
  } catch (err) {
    return handleApiError(err, "GET /api/admin/auth/me");
  }
}
