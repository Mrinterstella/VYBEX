import { NextRequest } from "next/server";
import { getCustomerSession } from "@/lib/customer-auth";
import { reportProductReview } from "@/lib/customer-experience-store";
import { productReviewReportSchema } from "@/lib/validators";
import {
  checkRateLimit,
  getClientIp,
  handleApiError,
  jsonError,
  jsonOk,
} from "@/lib/http";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ reviewId: string }> }
) {
  try {
    const ip = getClientIp(req);
    if (!checkRateLimit(`review-report:${ip}`, 10, 60_000)) {
      return jsonError("Too many reports submitted. Please try again later.", 429);
    }

    const { reviewId } = await context.params;
    const session = await getCustomerSession();
    const body = await req.json();
    const parsed = productReviewReportSchema.parse(body);

    const result = await reportProductReview({
      reviewId,
      reporterId: session?.sub ?? null,
      reporterEmail: session?.email ?? null,
      reason: parsed.reason,
      note: parsed.note,
    });

    return jsonOk(result);
  } catch (err) {
    const status = (err as { status?: number })?.status;
    if (status && status >= 400 && status < 500) {
      return jsonError((err as Error).message, status);
    }
    return handleApiError(err, "POST /api/reviews/[reviewId]/report");
  }
}
