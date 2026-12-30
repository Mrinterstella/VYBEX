import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { getCustomerSession } from "@/lib/customer-auth";
import {
  getProductReviewsPublic,
  submitOrUpdateProductReview,
} from "@/lib/customer-experience-store";
import {
  REVIEW_SORT_OPTIONS,
  type ReviewSortOption,
} from "@/lib/customer-experience";
import {
  productReviewCreateSchema,
  productReviewUpdateSchema,
} from "@/lib/validators";
import {
  checkRateLimit,
  getClientIp,
  handleApiError,
  jsonError,
  jsonOk,
} from "@/lib/http";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const product = await prisma.product.findUnique({
      where: { slug, active: true },
      select: { id: true, slug: true },
    });
    if (!product) {
      return jsonError("Product not found.", 404);
    }

    const session = await getCustomerSession();
    const { searchParams } = new URL(req.url);
    const sortParam = searchParams.get("sort");
    const sort: ReviewSortOption = REVIEW_SORT_OPTIONS.includes(
      sortParam as ReviewSortOption
    )
      ? (sortParam as ReviewSortOption)
      : "newest";
    const verifiedOnly = searchParams.get("verified") === "true";
    const starRaw = Number(searchParams.get("stars"));
    const starFilter =
      Number.isInteger(starRaw) && starRaw >= 1 && starRaw <= 5 ? starRaw : null;

    const data = await getProductReviewsPublic({
      productId: product.id,
      viewerCustomerId: session?.sub ?? null,
      sort,
      verifiedOnly,
      starFilter,
    });

    return jsonOk(data);
  } catch (err) {
    return handleApiError(err, "GET /api/products/[slug]/reviews");
  }
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const ip = getClientIp(req);
    if (!checkRateLimit(`review:${ip}`, 12, 60_000)) {
      return jsonError("Too many requests. Please wait a moment.", 429);
    }

    const session = await getCustomerSession();
    if (!session) {
      return jsonError("Please sign in to submit a product review.", 401);
    }

    const { slug } = await context.params;
    const product = await prisma.product.findUnique({
      where: { slug, active: true },
      select: { id: true, slug: true },
    });
    if (!product) {
      return jsonError("Product not found.", 404);
    }

    const body = await req.json();
    const parsed = productReviewCreateSchema.parse(body);

    const result = await submitOrUpdateProductReview({
      customerId: session.sub,
      productId: product.id,
      productSlug: product.slug,
      rating: parsed.rating,
      title: parsed.title,
      body: parsed.body,
      fitFeedback: parsed.fitFeedback ?? null,
      mode: "create",
    });

    return jsonOk({ review: result.review }, 201);
  } catch (err) {
    const status = (err as { status?: number })?.status;
    if (status && status >= 400 && status < 500) {
      return jsonError((err as Error).message, status);
    }
    return handleApiError(err, "POST /api/products/[slug]/reviews");
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const session = await getCustomerSession();
    if (!session) {
      return jsonError("Please sign in to update your review.", 401);
    }

    const { slug } = await context.params;
    const product = await prisma.product.findUnique({
      where: { slug, active: true },
      select: { id: true, slug: true },
    });
    if (!product) {
      return jsonError("Product not found.", 404);
    }

    const body = await req.json();
    const parsed = productReviewUpdateSchema.parse(body);

    const result = await submitOrUpdateProductReview({
      customerId: session.sub,
      productId: product.id,
      productSlug: product.slug,
      rating: parsed.rating,
      title: parsed.title,
      body: parsed.body,
      fitFeedback: parsed.fitFeedback ?? null,
      mode: "update",
      reviewId: parsed.reviewId,
    });

    return jsonOk({ review: result.review });
  } catch (err) {
    const status = (err as { status?: number })?.status;
    if (status && status >= 400 && status < 500) {
      return jsonError((err as Error).message, status);
    }
    return handleApiError(err, "PATCH /api/products/[slug]/reviews");
  }
}
