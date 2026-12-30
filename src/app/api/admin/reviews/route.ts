import { NextRequest } from "next/server";
import { requireAdminSession } from "@/lib/auth";
import {
  listAdminReviews,
  moderateProductReview,
} from "@/lib/customer-experience-store";
import { adminReviewModerationSchema } from "@/lib/validators";
import { handleApiError, jsonError, jsonOk } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    await requireAdminSession(["SUPER_ADMIN", "ADMIN"]);
    const { searchParams } = new URL(req.url);
    const status = searchParams.get("status") ?? "ALL";
    const search = searchParams.get("search") ?? undefined;

    const data = await listAdminReviews({ status, search });
    return jsonOk(data);
  } catch (err) {
    return handleApiError(err, "GET /api/admin/reviews");
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const admin = await requireAdminSession(["SUPER_ADMIN", "ADMIN"]);
    const body = await req.json();
    const parsed = adminReviewModerationSchema.parse(body);

    const review = await moderateProductReview({
      reviewId: parsed.reviewId,
      status: parsed.status,
      moderationNote: parsed.moderationNote,
      clearReports: parsed.clearReports,
      adminId: admin.sub,
      adminEmail: admin.email,
    });

    return jsonOk({ review });
  } catch (err) {
    const status = (err as { status?: number })?.status;
    if (status && status >= 400 && status < 500) {
      return jsonError((err as Error).message, status);
    }
    return handleApiError(err, "PATCH /api/admin/reviews");
  }
}
