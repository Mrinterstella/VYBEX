import { NextRequest } from "next/server";
import { getCustomerSession } from "@/lib/customer-auth";
import { toggleReviewHelpful } from "@/lib/customer-experience-store";
import { handleApiError, jsonError, jsonOk } from "@/lib/http";

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ reviewId: string }> }
) {
  try {
    const session = await getCustomerSession();
    if (!session) {
      return jsonError("Please sign in to mark a review as helpful.", 401);
    }
    const { reviewId } = await context.params;
    const result = await toggleReviewHelpful({
      reviewId,
      customerId: session.sub,
      customerEmail: session.email,
    });
    return jsonOk(result);
  } catch (err) {
    const status = (err as { status?: number })?.status;
    if (status && status >= 400 && status < 500) {
      return jsonError((err as Error).message, status);
    }
    return handleApiError(err, "POST /api/reviews/[reviewId]/helpful");
  }
}
