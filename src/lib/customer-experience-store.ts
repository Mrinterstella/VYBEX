import { prisma } from "@/lib/db";
import {
  CUSTOMER_PROFILE_UPDATED_ACTION,
  DEFAULT_COMMUNICATION_PREFS,
  PRODUCT_REVIEW_HELPFUL_ACTION,
  PRODUCT_REVIEW_MODERATED_ACTION,
  PRODUCT_REVIEW_REPORTED_ACTION,
  PRODUCT_REVIEW_SAVED_ACTION,
  SUPPORT_REQUEST_CREATED_ACTION,
  SUPPORT_REQUEST_UPDATED_ACTION,
  buildPublicCreatorBadge,
  computeRatingSummary,
  generateReviewId,
  generateSupportTicketCode,
  getMemberInitials,
  isOrderEligibleForVerifiedPurchase,
  normalizeCreatorHandle,
  sanitizeAvatarUrl,
  sortAndFilterPublicReviews,
  type CustomerCommunicationPrefs,
  type CustomerProfileData,
  type ProductRatingSummary,
  type ProductReviewRecord,
  type PublicCreatorBadge,
  type PublicProductReview,
  type ReviewReportReason,
  type ReviewSortOption,
  type ReviewStatus,
  type SupportTicketMeta,
  type SupportTopic,
} from "@/lib/customer-experience";

// Async mutex preventing concurrent duplicate reviews or lost updates
let cxLock: Promise<unknown> = Promise.resolve();
function withCxLock<T>(fn: () => Promise<T>): Promise<T> {
  const next = cxLock.then(fn, fn);
  cxLock = next.catch(() => undefined);
  return next;
}

function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

interface StoredProfilePatch {
  displayName?: string;
  phone?: string;
  bio?: string;
  avatarUrl?: string | null;
  creatorCreditOptIn?: boolean;
  creatorHandle?: string;
  communicationPrefs?: Partial<CustomerCommunicationPrefs>;
}

async function readProfileOverlayMap(
  customerIds?: string[]
): Promise<Map<string, StoredProfilePatch>> {
  const logs = await prisma.auditLog.findMany({
    where: {
      action: CUSTOMER_PROFILE_UPDATED_ACTION,
      ...(customerIds && customerIds.length > 0
        ? { entityId: { in: customerIds } }
        : {}),
    },
    orderBy: { createdAt: "asc" },
  });

  const map = new Map<string, StoredProfilePatch>();
  for (const log of logs) {
    const id = log.entityId;
    if (!id) continue;
    const prev = map.get(id) ?? {};
    const patch = safeJsonParse<StoredProfilePatch>(log.detailsJson, {});
    map.set(id, {
      ...prev,
      ...patch,
      communicationPrefs: {
        ...DEFAULT_COMMUNICATION_PREFS,
        ...(prev.communicationPrefs ?? {}),
        ...(patch.communicationPrefs ?? {}),
      },
    });
  }
  return map;
}

function mergeCustomerProfile(
  customer: {
    id: string;
    email: string;
    name: string;
    active: boolean;
    createdAt: Date;
    lastLoginAt: Date | null;
    updatedAt: Date;
  },
  overlay?: StoredProfilePatch
): CustomerProfileData {
  return {
    customerId: customer.id,
    email: customer.email,
    displayName: overlay?.displayName?.trim() || customer.name,
    phone: overlay?.phone ?? "",
    bio: overlay?.bio ?? "",
    avatarUrl: sanitizeAvatarUrl(overlay?.avatarUrl),
    creatorCreditOptIn: Boolean(overlay?.creatorCreditOptIn),
    creatorHandle: normalizeCreatorHandle(overlay?.creatorHandle),
    communicationPrefs: {
      ...DEFAULT_COMMUNICATION_PREFS,
      ...(overlay?.communicationPrefs ?? {}),
    },
    active: customer.active !== false,
    createdAt: customer.createdAt.toISOString(),
    lastLoginAt: customer.lastLoginAt ? customer.lastLoginAt.toISOString() : null,
    updatedAt: customer.updatedAt.toISOString(),
  };
}

export async function getCustomerProfile(
  customerId: string
): Promise<CustomerProfileData | null> {
  const customer = await prisma.customer.findUnique({
    where: { id: customerId },
    select: {
      id: true,
      email: true,
      name: true,
      active: true,
      createdAt: true,
      lastLoginAt: true,
      updatedAt: true,
    },
  });
  if (!customer) return null;
  const overlays = await readProfileOverlayMap([customer.id]);
  return mergeCustomerProfile(customer, overlays.get(customer.id));
}

export async function updateCustomerProfile(
  customerId: string,
  patch: StoredProfilePatch
): Promise<CustomerProfileData> {
  return withCxLock(async () => {
    const existing = await prisma.customer.findUnique({
      where: { id: customerId },
      select: { id: true, email: true, name: true },
    });
    if (!existing) throw new Error("Customer account not found.");

    const cleanPatch: StoredProfilePatch = {};
    if (patch.displayName !== undefined) {
      cleanPatch.displayName = patch.displayName.trim().slice(0, 80);
    }
    if (patch.phone !== undefined) {
      cleanPatch.phone = patch.phone.trim().slice(0, 24);
    }
    if (patch.bio !== undefined) {
      cleanPatch.bio = patch.bio.trim().slice(0, 240);
    }
    if (patch.avatarUrl !== undefined) {
      cleanPatch.avatarUrl = sanitizeAvatarUrl(patch.avatarUrl);
    }
    if (patch.creatorCreditOptIn !== undefined) {
      cleanPatch.creatorCreditOptIn = Boolean(patch.creatorCreditOptIn);
    }
    if (patch.creatorHandle !== undefined) {
      cleanPatch.creatorHandle = normalizeCreatorHandle(patch.creatorHandle);
    }
    if (patch.communicationPrefs !== undefined) {
      cleanPatch.communicationPrefs = {
        ...DEFAULT_COMMUNICATION_PREFS,
        ...patch.communicationPrefs,
      };
    }

    if (cleanPatch.displayName && cleanPatch.displayName.length >= 2) {
      await prisma.customer.update({
        where: { id: customerId },
        data: { name: cleanPatch.displayName },
      });
    }

    await prisma.auditLog.create({
      data: {
        actorId: customerId,
        actorEmail: existing.email,
        action: CUSTOMER_PROFILE_UPDATED_ACTION,
        entityType: "Customer",
        entityId: customerId,
        detailsJson: JSON.stringify(cleanPatch),
      },
    });

    const updated = await getCustomerProfile(customerId);
    if (!updated) throw new Error("Failed to reload updated profile.");
    return updated;
  });
}

export async function getPublicCreatorProfileByCustomerId(
  customerId: string | null | undefined
): Promise<PublicCreatorBadge | null> {
  if (!customerId) return null;
  const profile = await getCustomerProfile(customerId);
  if (!profile || !profile.active) return null;
  return buildPublicCreatorBadge(profile);
}

// ---------- REVIEWS ----------

async function readAllReviewRecords(): Promise<Map<string, ProductReviewRecord>> {
  const logs = await prisma.auditLog.findMany({
    where: {
      action: {
        in: [
          PRODUCT_REVIEW_SAVED_ACTION,
          PRODUCT_REVIEW_MODERATED_ACTION,
          PRODUCT_REVIEW_REPORTED_ACTION,
          PRODUCT_REVIEW_HELPFUL_ACTION,
        ],
      },
    },
    orderBy: { createdAt: "asc" },
  });

  const map = new Map<string, ProductReviewRecord>();

  for (const log of logs) {
    const id = log.entityId;
    if (!id) continue;
    const data = safeJsonParse<Record<string, unknown>>(log.detailsJson, {});

    if (log.action === PRODUCT_REVIEW_SAVED_ACTION) {
      const prev = map.get(id);
      const record: ProductReviewRecord = {
        id,
        productId: String(data.productId ?? prev?.productId ?? ""),
        productSlug: String(data.productSlug ?? prev?.productSlug ?? ""),
        customerId: String(data.customerId ?? prev?.customerId ?? ""),
        authorName: String(data.authorName ?? prev?.authorName ?? "Member"),
        authorInitials: String(
          data.authorInitials ?? prev?.authorInitials ?? getMemberInitials(String(data.authorName ?? "Member"))
        ),
        authorAvatarUrl: sanitizeAvatarUrl(
          (data.authorAvatarUrl as string | null | undefined) ?? prev?.authorAvatarUrl ?? null
        ),
        rating: Math.min(5, Math.max(1, Number(data.rating ?? prev?.rating ?? 5))),
        title: String(data.title ?? prev?.title ?? ""),
        body: String(data.body ?? prev?.body ?? ""),
        fitFeedback:
          data.fitFeedback === "RUNS_SMALL" ||
          data.fitFeedback === "TRUE_TO_SIZE" ||
          data.fitFeedback === "RUNS_LARGE"
            ? data.fitFeedback
            : (prev?.fitFeedback ?? null),
        verifiedPurchase: Boolean(data.verifiedPurchase ?? prev?.verifiedPurchase ?? false),
        verifiedOrderReference:
          (data.verifiedOrderReference as string | null | undefined) ??
          prev?.verifiedOrderReference ??
          null,
        status: (data.status as ReviewStatus) || prev?.status || "PUBLISHED",
        helpfulVoterIds: prev?.helpfulVoterIds ?? [],
        reportCount: prev?.reportCount ?? 0,
        moderationNote: prev?.moderationNote ?? "",
        createdAt: prev?.createdAt ?? log.createdAt.toISOString(),
        updatedAt: log.createdAt.toISOString(),
      };
      map.set(id, record);
    } else if (log.action === PRODUCT_REVIEW_MODERATED_ACTION) {
      const prev = map.get(id);
      if (!prev) continue;
      if (typeof data.status === "string") {
        prev.status = data.status as ReviewStatus;
      }
      if (typeof data.moderationNote === "string") {
        prev.moderationNote = data.moderationNote;
      }
      if (data.clearReports) {
        prev.reportCount = 0;
      }
      prev.updatedAt = log.createdAt.toISOString();
    } else if (log.action === PRODUCT_REVIEW_REPORTED_ACTION) {
      const prev = map.get(id);
      if (!prev) continue;
      prev.reportCount += 1;
      if (prev.reportCount >= 3 && prev.status === "PUBLISHED") {
        prev.status = "FLAGGED";
      }
      prev.updatedAt = log.createdAt.toISOString();
    } else if (log.action === PRODUCT_REVIEW_HELPFUL_ACTION) {
      const prev = map.get(id);
      if (!prev) continue;
      const voterId = String(data.voterId ?? "");
      if (!voterId) continue;
      if (data.active) {
        if (!prev.helpfulVoterIds.includes(voterId)) {
          prev.helpfulVoterIds.push(voterId);
        }
      } else {
        prev.helpfulVoterIds = prev.helpfulVoterIds.filter((v) => v !== voterId);
      }
    }
  }

  return map;
}

async function checkCustomerVerifiedPurchaseForProduct(
  customerEmail: string,
  productId: string
): Promise<{ verified: boolean; orderReference: string | null }> {
  const emailLower = customerEmail.trim().toLowerCase();
  if (!emailLower) return { verified: false, orderReference: null };

  const orders = await prisma.order.findMany({
    where: {
      customerEmail: emailLower,
    },
    include: { items: true },
    orderBy: { createdAt: "desc" },
  });

  // Fallback case-insensitive match if SQLite stored mixed case email
  const candidates =
    orders.length > 0
      ? orders
      : (
          await prisma.order.findMany({
            include: { items: true },
            orderBy: { createdAt: "desc" },
          })
        ).filter((o) => o.customerEmail.trim().toLowerCase() === emailLower);

  for (const order of candidates) {
    if (!isOrderEligibleForVerifiedPurchase(order)) continue;
    if (order.items.some((i) => i.productId === productId)) {
      return { verified: true, orderReference: order.reference };
    }
  }
  return { verified: false, orderReference: null };
}

export async function getProductReviewsPublic(params: {
  productId: string;
  viewerCustomerId?: string | null;
  sort?: ReviewSortOption;
  verifiedOnly?: boolean;
  starFilter?: number | null;
}): Promise<{
  summary: ProductRatingSummary;
  reviews: PublicProductReview[];
  viewerReview: PublicProductReview | null;
  viewerEligibleVerifiedPurchase: boolean;
}> {
  const all = await readAllReviewRecords();
  const productReviews = Array.from(all.values()).filter(
    (r) => r.productId === params.productId
  );

  // Enrich with latest member avatars/display names without leaking private fields
  const authorIds = Array.from(new Set(productReviews.map((r) => r.customerId)));
  const profiles = authorIds.length > 0 ? await readProfileOverlayMap(authorIds) : new Map();

  const publishedRecords = productReviews.filter((r) => r.status === "PUBLISHED");
  const summary = computeRatingSummary(publishedRecords);

  const mapToPublic = (r: ProductReviewRecord): PublicProductReview => {
    const overlay = profiles.get(r.customerId);
    const authorName = overlay?.displayName?.trim() || r.authorName;
    const avatarUrl = sanitizeAvatarUrl(overlay?.avatarUrl ?? r.authorAvatarUrl);
    return {
      id: r.id,
      productId: r.productId,
      productSlug: r.productSlug,
      authorName,
      authorInitials: getMemberInitials(authorName),
      authorAvatarUrl: avatarUrl,
      rating: r.rating,
      title: r.title,
      body: r.body,
      fitFeedback: r.fitFeedback,
      verifiedPurchase: r.verifiedPurchase,
      helpfulCount: r.helpfulVoterIds.length,
      viewerMarkedHelpful: Boolean(
        params.viewerCustomerId && r.helpfulVoterIds.includes(params.viewerCustomerId)
      ),
      viewerIsOwner: Boolean(
        params.viewerCustomerId && r.customerId === params.viewerCustomerId
      ),
      createdAt: r.createdAt,
      updatedAt: r.updatedAt,
    };
  };

  const publicReviews = sortAndFilterPublicReviews(publishedRecords.map(mapToPublic), {
    sort: params.sort,
    verifiedOnly: params.verifiedOnly,
    starFilter: params.starFilter,
  });

  let viewerReview: PublicProductReview | null = null;
  let viewerEligibleVerifiedPurchase = false;

  if (params.viewerCustomerId) {
    const own = productReviews.find((r) => r.customerId === params.viewerCustomerId);
    if (own) viewerReview = mapToPublic(own);
    const customer = await prisma.customer.findUnique({
      where: { id: params.viewerCustomerId },
      select: { email: true },
    });
    if (customer) {
      const check = await checkCustomerVerifiedPurchaseForProduct(
        customer.email,
        params.productId
      );
      viewerEligibleVerifiedPurchase = check.verified;
    }
  }

  return {
    summary,
    reviews: publicReviews,
    viewerReview,
    viewerEligibleVerifiedPurchase,
  };
}

export async function submitOrUpdateProductReview(input: {
  customerId: string;
  productId: string;
  productSlug: string;
  rating: number;
  title: string;
  body: string;
  fitFeedback?: "RUNS_SMALL" | "TRUE_TO_SIZE" | "RUNS_LARGE" | null;
  mode: "create" | "update";
  reviewId?: string;
}): Promise<{ review: ProductReviewRecord; created: boolean }> {
  return withCxLock(async () => {
    const profile = await getCustomerProfile(input.customerId);
    if (!profile || !profile.active) {
      throw new Error("Customer account not found or inactive.");
    }

    const all = await readAllReviewRecords();
    const existingForProduct = Array.from(all.values()).find(
      (r) => r.productId === input.productId && r.customerId === input.customerId
    );

    if (input.mode === "create" && existingForProduct) {
      const err = new Error(
        "You have already reviewed this product. You can edit your existing review instead."
      ) as Error & { status?: number };
      err.status = 409;
      throw err;
    }

    let targetId: string;
    let status: ReviewStatus = "PUBLISHED";
    if (input.mode === "update") {
      const target = input.reviewId ? all.get(input.reviewId) : existingForProduct;
      if (!target) {
        const err = new Error("Review not found.") as Error & { status?: number };
        err.status = 404;
        throw err;
      }
      if (target.customerId !== input.customerId) {
        const err = new Error("You can only edit your own review.") as Error & {
          status?: number;
        };
        err.status = 403;
        throw err;
      }
      targetId = target.id;
      status = target.status === "HIDDEN" ? "PENDING_MODERATION" : target.status;
    } else {
      targetId = generateReviewId();
    }

    const verifiedCheck = await checkCustomerVerifiedPurchaseForProduct(
      profile.email,
      input.productId
    );

    const payload = {
      productId: input.productId,
      productSlug: input.productSlug,
      customerId: input.customerId,
      authorName: profile.displayName,
      authorInitials: getMemberInitials(profile.displayName),
      authorAvatarUrl: profile.avatarUrl,
      rating: Math.min(5, Math.max(1, Math.round(input.rating))),
      title: input.title.trim().slice(0, 120),
      body: input.body.trim().slice(0, 2000),
      fitFeedback: input.fitFeedback ?? null,
      verifiedPurchase: verifiedCheck.verified,
      verifiedOrderReference: verifiedCheck.orderReference,
      status,
    };

    await prisma.auditLog.create({
      data: {
        actorId: input.customerId,
        actorEmail: profile.email,
        action: PRODUCT_REVIEW_SAVED_ACTION,
        entityType: "ProductReview",
        entityId: targetId,
        detailsJson: JSON.stringify(payload),
      },
    });

    const refreshed = await readAllReviewRecords();
    const saved = refreshed.get(targetId);
    if (!saved) throw new Error("Failed to persist product review.");
    return { review: saved, created: input.mode === "create" };
  });
}

export async function reportProductReview(input: {
  reviewId: string;
  reporterId: string | null;
  reporterEmail: string | null;
  reason: ReviewReportReason;
  note?: string;
}): Promise<{ reportCount: number; status: ReviewStatus }> {
  return withCxLock(async () => {
    const all = await readAllReviewRecords();
    const target = all.get(input.reviewId);
    if (!target) {
      const err = new Error("Review not found.") as Error & { status?: number };
      err.status = 404;
      throw err;
    }

    await prisma.auditLog.create({
      data: {
        actorId: input.reporterId,
        actorEmail: input.reporterEmail,
        action: PRODUCT_REVIEW_REPORTED_ACTION,
        entityType: "ProductReview",
        entityId: input.reviewId,
        detailsJson: JSON.stringify({
          reason: input.reason,
          note: (input.note ?? "").trim().slice(0, 400),
        }),
      },
    });

    const nextCount = target.reportCount + 1;
    const nextStatus: ReviewStatus =
      nextCount >= 3 && target.status === "PUBLISHED" ? "FLAGGED" : target.status;
    return { reportCount: nextCount, status: nextStatus };
  });
}

export async function toggleReviewHelpful(input: {
  reviewId: string;
  customerId: string;
  customerEmail: string;
}): Promise<{ helpfulCount: number; viewerMarkedHelpful: boolean }> {
  return withCxLock(async () => {
    const all = await readAllReviewRecords();
    const target = all.get(input.reviewId);
    if (!target || target.status !== "PUBLISHED") {
      const err = new Error("Review not found.") as Error & { status?: number };
      err.status = 404;
      throw err;
    }
    if (target.customerId === input.customerId) {
      const err = new Error("You cannot mark your own review as helpful.") as Error & {
        status?: number;
      };
      err.status = 400;
      throw err;
    }

    const alreadyVoted = target.helpfulVoterIds.includes(input.customerId);
    const active = !alreadyVoted;

    await prisma.auditLog.create({
      data: {
        actorId: input.customerId,
        actorEmail: input.customerEmail,
        action: PRODUCT_REVIEW_HELPFUL_ACTION,
        entityType: "ProductReview",
        entityId: input.reviewId,
        detailsJson: JSON.stringify({ voterId: input.customerId, active }),
      },
    });

    const nextCount = active
      ? target.helpfulVoterIds.length + 1
      : Math.max(0, target.helpfulVoterIds.length - 1);
    return { helpfulCount: nextCount, viewerMarkedHelpful: active };
  });
}

export async function listAdminReviews(params?: {
  status?: string;
  search?: string;
}): Promise<{
  reviews: Array<
    ProductReviewRecord & { productName: string; helpfulCount: number }
  >;
  counts: Record<string, number>;
}> {
  const [allMap, products] = await Promise.all([
    readAllReviewRecords(),
    prisma.product.findMany({ select: { id: true, name: true } }),
  ]);
  const productNames = new Map(products.map((p) => [p.id, p.name]));
  const all = Array.from(allMap.values()).sort((a, b) =>
    b.updatedAt.localeCompare(a.updatedAt)
  );

  const counts: Record<string, number> = {
    ALL: all.length,
    PUBLISHED: 0,
    PENDING_MODERATION: 0,
    FLAGGED: 0,
    HIDDEN: 0,
  };
  for (const r of all) {
    counts[r.status] = (counts[r.status] ?? 0) + 1;
  }

  const q = (params?.search ?? "").trim().toLowerCase();
  const filtered = all
    .filter((r) => !params?.status || params.status === "ALL" || r.status === params.status)
    .map((r) => ({
      ...r,
      productName: productNames.get(r.productId) ?? r.productSlug,
      helpfulCount: r.helpfulVoterIds.length,
    }))
    .filter(
      (r) =>
        !q ||
        r.title.toLowerCase().includes(q) ||
        r.body.toLowerCase().includes(q) ||
        r.authorName.toLowerCase().includes(q) ||
        r.productName.toLowerCase().includes(q)
    );

  return { reviews: filtered, counts };
}

export async function moderateProductReview(input: {
  reviewId: string;
  status: ReviewStatus;
  moderationNote?: string;
  clearReports?: boolean;
  adminId: string;
  adminEmail: string;
}): Promise<ProductReviewRecord> {
  return withCxLock(async () => {
    const all = await readAllReviewRecords();
    const target = all.get(input.reviewId);
    if (!target) {
      const err = new Error("Review not found.") as Error & { status?: number };
      err.status = 404;
      throw err;
    }

    await prisma.auditLog.create({
      data: {
        actorId: input.adminId,
        actorEmail: input.adminEmail,
        action: PRODUCT_REVIEW_MODERATED_ACTION,
        entityType: "ProductReview",
        entityId: input.reviewId,
        detailsJson: JSON.stringify({
          status: input.status,
          moderationNote: (input.moderationNote ?? "").trim().slice(0, 600),
          clearReports: Boolean(input.clearReports),
        }),
      },
    });

    const refreshed = await readAllReviewRecords();
    return refreshed.get(input.reviewId)!;
  });
}

// ---------- SUPPORT TICKETS ----------

async function readSupportMetaMap(): Promise<Map<string, SupportTicketMeta>> {
  const logs = await prisma.auditLog.findMany({
    where: {
      action: { in: [SUPPORT_REQUEST_CREATED_ACTION, SUPPORT_REQUEST_UPDATED_ACTION] },
    },
    orderBy: { createdAt: "asc" },
  });

  const map = new Map<string, SupportTicketMeta>();
  for (const log of logs) {
    const id = log.entityId;
    if (!id) continue;
    const data = safeJsonParse<Record<string, unknown>>(log.detailsJson, {});
    const prev = map.get(id);
    map.set(id, {
      enquiryId: id,
      ticketCode: String(data.ticketCode ?? prev?.ticketCode ?? ""),
      customerId:
        data.customerId !== undefined
          ? (data.customerId as string | null)
          : (prev?.customerId ?? null),
      topic: (data.topic as SupportTopic) || prev?.topic || "OTHER",
      orderReference:
        data.orderReference !== undefined
          ? (data.orderReference as string | null)
          : (prev?.orderReference ?? null),
      resolutionNote:
        data.resolutionNote !== undefined
          ? String(data.resolutionNote ?? "")
          : (prev?.resolutionNote ?? ""),
      updatedAt: log.createdAt.toISOString(),
    });
  }
  return map;
}

export async function createSupportRequest(input: {
  customerId: string | null;
  name: string;
  email: string;
  phone: string;
  topic: SupportTopic;
  orderReference?: string | null;
  message: string;
}) {
  const ticketCode = generateSupportTicketCode();
  const cleanRef = input.orderReference?.trim().toUpperCase() || null;

  const enquiry = await prisma.customerEnquiry.create({
    data: {
      type: "SUPPORT",
      name: input.name.trim(),
      email: input.email.trim().toLowerCase(),
      phone: input.phone.trim(),
      companyName: cleanRef ?? "",
      estimatedQty: null,
      message: input.message.trim(),
      status: "NEW",
      adminNotes: `[${ticketCode}] Topic: ${input.topic}`,
    },
  });

  await prisma.auditLog.create({
    data: {
      actorId: input.customerId,
      actorEmail: input.email.trim().toLowerCase(),
      action: SUPPORT_REQUEST_CREATED_ACTION,
      entityType: "CustomerEnquiry",
      entityId: enquiry.id,
      detailsJson: JSON.stringify({
        ticketCode,
        customerId: input.customerId,
        topic: input.topic,
        orderReference: cleanRef,
        resolutionNote: "",
      }),
    },
  });

  return {
    id: enquiry.id,
    ticketCode,
    topic: input.topic,
    orderReference: cleanRef,
    status: enquiry.status,
    createdAt: enquiry.createdAt.toISOString(),
  };
}

export async function listCustomerSupportRequests(customerId: string) {
  const customer = await prisma.customer.findUnique({
    where: { id: customerId },
    select: { id: true, email: true },
  });
  if (!customer) return [];

  const [enquiries, metaMap] = await Promise.all([
    prisma.customerEnquiry.findMany({
      where: { type: "SUPPORT" },
      orderBy: { createdAt: "desc" },
    }),
    readSupportMetaMap(),
  ]);

  const emailLower = customer.email.trim().toLowerCase();
  return enquiries
    .filter((e) => {
      const meta = metaMap.get(e.id);
      if (meta?.customerId === customer.id) return true;
      return e.email.trim().toLowerCase() === emailLower;
    })
    .map((e) => {
      const meta = metaMap.get(e.id);
      return {
        id: e.id,
        ticketCode: meta?.ticketCode || `VBS-${e.id.slice(-6).toUpperCase()}`,
        topic: meta?.topic || "OTHER",
        orderReference: meta?.orderReference || e.companyName || null,
        message: e.message,
        status: e.status,
        resolutionNote: meta?.resolutionNote || "",
        createdAt: e.createdAt.toISOString(),
        updatedAt: e.updatedAt.toISOString(),
      };
    });
}

export async function listAdminSupportRequests(params?: {
  status?: string;
  topic?: string;
  search?: string;
}) {
  const [enquiries, metaMap] = await Promise.all([
    prisma.customerEnquiry.findMany({
      where: { type: "SUPPORT" },
      orderBy: { createdAt: "desc" },
    }),
    readSupportMetaMap(),
  ]);

  const q = (params?.search ?? "").trim().toLowerCase();
  return enquiries
    .map((e) => {
      const meta = metaMap.get(e.id);
      return {
        id: e.id,
        ticketCode: meta?.ticketCode || `VBS-${e.id.slice(-6).toUpperCase()}`,
        customerId: meta?.customerId ?? null,
        name: e.name,
        email: e.email,
        phone: e.phone,
        topic: meta?.topic || "OTHER",
        orderReference: meta?.orderReference || e.companyName || null,
        message: e.message,
        status: e.status,
        adminNotes: e.adminNotes,
        resolutionNote: meta?.resolutionNote || "",
        createdAt: e.createdAt.toISOString(),
        updatedAt: e.updatedAt.toISOString(),
      };
    })
    .filter((t) => !params?.status || params.status === "ALL" || t.status === params.status)
    .filter((t) => !params?.topic || params.topic === "ALL" || t.topic === params.topic)
    .filter(
      (t) =>
        !q ||
        t.ticketCode.toLowerCase().includes(q) ||
        t.name.toLowerCase().includes(q) ||
        t.email.toLowerCase().includes(q) ||
        t.message.toLowerCase().includes(q) ||
        (t.orderReference ?? "").toLowerCase().includes(q)
    );
}

export async function updateAdminSupportRequest(input: {
  enquiryId: string;
  status: "NEW" | "IN_REVIEW" | "QUOTED" | "CLOSED";
  adminNotes: string;
  resolutionNote: string;
  adminId: string;
  adminEmail: string;
}) {
  const updated = await prisma.customerEnquiry.update({
    where: { id: input.enquiryId },
    data: {
      status: input.status,
      adminNotes: input.adminNotes.trim().slice(0, 2000),
    },
  });

  await prisma.auditLog.create({
    data: {
      actorId: input.adminId,
      actorEmail: input.adminEmail,
      action: SUPPORT_REQUEST_UPDATED_ACTION,
      entityType: "CustomerEnquiry",
      entityId: updated.id,
      detailsJson: JSON.stringify({
        resolutionNote: input.resolutionNote.trim().slice(0, 1000),
        status: input.status,
      }),
    },
  });

  return updated;
}

// ---------- CUSTOMER DASHBOARD & ADMIN DIRECTORY ----------

export async function getCustomerAccountDashboard(customerId: string) {
  const profile = await getCustomerProfile(customerId);
  if (!profile) return null;

  const emailLower = profile.email.trim().toLowerCase();

  const [allOrders, savedDesigns, allReviews, supportTickets, business] =
    await Promise.all([
      prisma.order.findMany({
        include: {
          items: true,
          statusHistory: { orderBy: { createdAt: "desc" } },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.savedDesign.findMany({
        where: { customerId },
        orderBy: { lastEditedAt: "desc" },
        select: {
          id: true,
          name: true,
          category: true,
          isFavorite: true,
          productSlug: true,
          colorCode: true,
          fitCode: true,
          sizeCode: true,
          shareEnabled: true,
          shareToken: true,
          previewFrontUrl: true,
          lastEditedAt: true,
        },
      }),
      readAllReviewRecords(),
      listCustomerSupportRequests(customerId),
      prisma.businessSetting.findUnique({ where: { id: "default" } }),
    ]);

  // Strict customer ownership scoping by authenticated customer email
  const customerOrders = allOrders.filter(
    (o) => o.customerEmail.trim().toLowerCase() === emailLower
  );

  const nonCancelled = customerOrders.filter((o) => o.status !== "CANCELLED");
  const confirmedPaidMinor = nonCancelled
    .filter((o) => o.paymentStatus === "PAID")
    .reduce((s, o) => s + o.totalMinor, 0);

  const myReviews = Array.from(allReviews.values())
    .filter((r) => r.customerId === customerId)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

  return {
    profile,
    retention: {
      isReturningCustomer: nonCancelled.length >= 2,
      totalOrders: customerOrders.length,
      activeOrders: nonCancelled.filter((o) => o.status !== "DELIVERED").length,
      deliveredOrders: nonCancelled.filter((o) => o.status === "DELIVERED").length,
      confirmedPaidSpendMinor: confirmedPaidMinor,
      savedDesignsCount: savedDesigns.length,
      reviewsWrittenCount: myReviews.length,
      openSupportTicketsCount: supportTickets.filter(
        (t) => t.status === "NEW" || t.status === "IN_REVIEW"
      ).length,
    },
    currencyCode: business?.currencyCode ?? "INR",
    currencySymbol: business?.currencySymbol ?? "₹",
    whatsappConfigured: Boolean(business?.whatsappNumber),
    orders: customerOrders.map((o) => ({
      id: o.id,
      reference: o.reference,
      status: o.status,
      paymentStatus: o.paymentStatus,
      totalMinor: o.totalMinor,
      currencyCode: o.currencyCode,
      city: o.city,
      state: o.state,
      whatsappUrl: o.whatsappUrl,
      createdAt: o.createdAt.toISOString(),
      verifiedPurchaseEligible: isOrderEligibleForVerifiedPurchase(o),
      items: o.items.map((i) => ({
        id: i.id,
        productId: i.productId,
        productName: i.productName,
        sku: i.sku,
        colorCode: i.colorCode,
        colorName: i.colorName,
        fitCode: i.fitCode,
        fitName: i.fitName,
        sizeCode: i.sizeCode,
        quantity: i.quantity,
        lineTotalMinor: i.lineTotalMinor,
        hasCustomFront: i.hasCustomFront,
        hasCustomBack: i.hasCustomBack,
      })),
      latestHistory: o.statusHistory[0]
        ? {
            status: o.statusHistory[0].status,
            note: o.statusHistory[0].note,
            createdAt: o.statusHistory[0].createdAt.toISOString(),
          }
        : null,
    })),
    savedDesigns: savedDesigns.map((d) => ({
      ...d,
      lastEditedAt: d.lastEditedAt.toISOString(),
    })),
    reviews: myReviews,
    supportTickets,
  };
}

export async function listAdminCustomers(params?: {
  search?: string;
  page?: number;
  pageSize?: number;
}) {
  const page = Math.max(1, params?.page ?? 1);
  const pageSize = Math.min(100, Math.max(5, params?.pageSize ?? 25));

  const [customers, overlays, orders, designs, reviewsMap, supportTickets] =
    await Promise.all([
      prisma.customer.findMany({ orderBy: { createdAt: "desc" } }),
      readProfileOverlayMap(),
      prisma.order.findMany({ select: { customerEmail: true, status: true, paymentStatus: true, totalMinor: true, createdAt: true } }),
      prisma.savedDesign.findMany({ select: { customerId: true } }),
      readAllReviewRecords(),
      listAdminSupportRequests(),
    ]);

  const designCounts = new Map<string, number>();
  for (const d of designs) {
    if (!d.customerId) continue;
    designCounts.set(d.customerId, (designCounts.get(d.customerId) ?? 0) + 1);
  }

  const reviewCounts = new Map<string, number>();
  for (const r of reviewsMap.values()) {
    reviewCounts.set(r.customerId, (reviewCounts.get(r.customerId) ?? 0) + 1);
  }

  const ticketCounts = new Map<string, number>();
  for (const t of supportTickets) {
    const key = t.customerId || t.email.trim().toLowerCase();
    ticketCounts.set(key, (ticketCounts.get(key) ?? 0) + 1);
  }

  const ordersByEmail = new Map<
    string,
    Array<{ status: string; paymentStatus: string; totalMinor: number; createdAt: Date }>
  >();
  for (const o of orders) {
    const key = o.customerEmail.trim().toLowerCase();
    if (!key) continue;
    const arr = ordersByEmail.get(key) ?? [];
    arr.push(o);
    ordersByEmail.set(key, arr);
  }

  const q = (params?.search ?? "").trim().toLowerCase();

  const rows = customers
    .map((c) => {
      const profile = mergeCustomerProfile(c, overlays.get(c.id));
      const emailKey = c.email.trim().toLowerCase();
      const custOrders = ordersByEmail.get(emailKey) ?? [];
      const nonCancelled = custOrders.filter((o) => o.status !== "CANCELLED");
      const confirmedPaidMinor = nonCancelled
        .filter((o) => o.paymentStatus === "PAID")
        .reduce((s, o) => s + o.totalMinor, 0);
      const grossOrderValueMinor = nonCancelled.reduce((s, o) => s + o.totalMinor, 0);
      const lastOrderAt =
        custOrders.length > 0
          ? custOrders
              .map((o) => o.createdAt.getTime())
              .reduce((a, b) => Math.max(a, b), 0)
          : null;

      return {
        customerId: c.id,
        email: c.email,
        displayName: profile.displayName,
        avatarUrl: profile.avatarUrl,
        initials: getMemberInitials(profile.displayName),
        creatorCreditOptIn: profile.creatorCreditOptIn,
        creatorHandle: profile.creatorHandle,
        active: c.active,
        isReturning: nonCancelled.length >= 2,
        totalOrders: custOrders.length,
        confirmedPaidMinor,
        grossOrderValueMinor,
        savedDesignsCount: designCounts.get(c.id) ?? 0,
        reviewsCount: reviewCounts.get(c.id) ?? 0,
        supportTicketsCount:
          (ticketCounts.get(c.id) ?? 0) +
          (ticketCounts.get(emailKey) ?? 0),
        lastOrderAt: lastOrderAt ? new Date(lastOrderAt).toISOString() : null,
        createdAt: c.createdAt.toISOString(),
        lastLoginAt: c.lastLoginAt ? c.lastLoginAt.toISOString() : null,
      };
    })
    .filter(
      (r) =>
        !q ||
        r.displayName.toLowerCase().includes(q) ||
        r.email.toLowerCase().includes(q) ||
        r.creatorHandle.toLowerCase().includes(q)
    );

  const total = rows.length;
  const start = (page - 1) * pageSize;

  return {
    customers: rows.slice(start, start + pageSize),
    pagination: {
      page,
      pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    },
    totals: {
      totalCustomers: customers.length,
      returningCustomers: rows.filter((r) => r.isReturning).length,
      creatorOptIns: rows.filter((r) => r.creatorCreditOptIn).length,
    },
  };
}
