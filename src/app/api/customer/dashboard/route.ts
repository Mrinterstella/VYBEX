import { getCustomerSession } from "@/lib/customer-auth";
import { getCustomerAccountDashboard } from "@/lib/customer-experience-store";
import { handleApiError, jsonError, jsonOk } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await getCustomerSession();
    if (!session) {
      return jsonError("Authentication required.", 401);
    }
    const dashboard = await getCustomerAccountDashboard(session.sub);
    if (!dashboard) {
      return jsonError("Account not found.", 404);
    }
    return jsonOk(dashboard);
  } catch (err) {
    return handleApiError(err, "GET /api/customer/dashboard");
  }
}
