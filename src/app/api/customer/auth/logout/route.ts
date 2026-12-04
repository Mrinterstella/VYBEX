import { clearCustomerSessionCookie } from "@/lib/customer-auth";
import { handleApiError, jsonOk } from "@/lib/http";

export async function POST() {
  try {
    await clearCustomerSessionCookie();
    return jsonOk({ signedOut: true });
  } catch (err) {
    return handleApiError(err, "POST /api/customer/auth/logout");
  }
}
