import { getCustomerSession } from "@/lib/customer-auth";
import { handleApiError, jsonOk } from "@/lib/http";

export async function GET() {
  try {
    const session = await getCustomerSession();
    return jsonOk({
      authenticated: Boolean(session),
      customer: session
        ? { id: session.sub, email: session.email, name: session.name }
        : null,
    });
  } catch (err) {
    return handleApiError(err, "GET /api/customer/auth/me");
  }
}
