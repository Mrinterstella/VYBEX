import crypto from "crypto";

// Zero-schema-change AuditLog persistence keys (compatible with both real SQLite & mock DB)
export const CUSTOMER_PROFILE_UPDATED_ACTION = "CUSTOMER_PROFILE_UPDATED";
export const PRODUCT_REVIEW_SAVED_ACTION = "PRODUCT_REVIEW_SAVED";
export const PRODUCT_REVIEW_MODERATED_ACTION = "PRODUCT_REVIEW_MODERATED";
export const PRODUCT_REVIEW_REPORTED_ACTION = "PRODUCT_REVIEW_REPORTED";
export const PRODUCT_REVIEW_HELPFUL_ACTION = "PRODUCT_REVIEW_HELPFUL";
export const SUPPORT_REQUEST_CREATED_ACTION = "SUPPORT_REQUEST_CREATED";
export const SUPPORT_REQUEST_UPDATED_ACTION = "SUPPORT_REQUEST_UPDATED";

export const REVIEW_STATUSES = [
  "PUBLISHED",
  "PENDING_MODERATION",
  "FLAGGED",
  "HIDDEN",
] as const;
export type ReviewStatus = (typeof REVIEW_STATUSES)[number];

export const REVIEW_REPORT_REASONS = [
  "SPAM",
  "INAPPROPRIATE",
  "MISLEADING",
  "OFF_TOPIC",
  "OTHER",
] as const;
export type ReviewReportReason = (typeof REVIEW_REPORT_REASONS)[number];

export const REVIEW_SORT_OPTIONS = [
  "newest",
  "highest",
  "lowest",
  "helpful",
] as const;
export type ReviewSortOption = (typeof REVIEW_SORT_OPTIONS)[number];

export const SUPPORT_TOPICS = [
  "ORDER_HELP",
  "PAYMENT_CONFIRMATION",
  "DESIGN_ARTWORK",
  "BULK_ORDER",
  "SIZING_QUALITY",
  "SHIPPING_DELIVERY",
  "RETURNS_REPLACEMENT",
  "ACCOUNT_PRIVACY",
  "OTHER",
] as const;
export type SupportTopic = (typeof SUPPORT_TOPICS)[number];

export const SUPPORT_TOPIC_LABELS: Record<SupportTopic, string> = {
  ORDER_HELP: "Order Status & Changes",
  PAYMENT_CONFIRMATION: "WhatsApp Payment Confirmation",
  DESIGN_ARTWORK: "3D Studio & Artwork Prep",
  BULK_ORDER: "Bulk & Team Orders (10+)",
  SIZING_QUALITY: "Sizing & Garment Details",
  SHIPPING_DELIVERY: "Shipping & Delivery",
  RETURNS_REPLACEMENT: "Returns & Replacements",
  ACCOUNT_PRIVACY: "Account & Privacy",
  OTHER: "General Support",
};

export const SUPPORT_STATUS_LABELS: Record<string, string> = {
  NEW: "Open",
  IN_REVIEW: "In Progress",
  QUOTED: "Resolved",
  CLOSED: "Closed",
};

export interface CustomerCommunicationPrefs {
  orderUpdates: boolean;
  supportReplies: boolean;
  bulkQuoteFollowups: boolean;
  studioReleases: boolean;
}

export interface CustomerProfileData {
  customerId: string;
  email: string;
  displayName: string;
  phone: string;
  bio: string;
  avatarUrl: string | null;
  creatorCreditOptIn: boolean;
  creatorHandle: string;
  communicationPrefs: CustomerCommunicationPrefs;
  active: boolean;
  createdAt: string;
  lastLoginAt: string | null;
  updatedAt: string;
}

export interface PublicCreatorBadge {
  displayName: string;
  creatorHandle: string | null;
  avatarUrl: string | null;
  initials: string;
  bio: string | null;
  verifiedMember: boolean;
}

export interface ProductReviewRecord {
  id: string;
  productId: string;
  productSlug: string;
  customerId: string;
  authorName: string;
  authorInitials: string;
  authorAvatarUrl: string | null;
  rating: number;
  title: string;
  body: string;
  fitFeedback: "RUNS_SMALL" | "TRUE_TO_SIZE" | "RUNS_LARGE" | null;
  verifiedPurchase: boolean;
  verifiedOrderReference: string | null;
  status: ReviewStatus;
  helpfulVoterIds: string[];
  reportCount: number;
  moderationNote: string;
  createdAt: string;
  updatedAt: string;
}

export interface PublicProductReview {
  id: string;
  productId: string;
  productSlug: string;
  authorName: string;
  authorInitials: string;
  authorAvatarUrl: string | null;
  rating: number;
  title: string;
  body: string;
  fitFeedback: "RUNS_SMALL" | "TRUE_TO_SIZE" | "RUNS_LARGE" | null;
  verifiedPurchase: boolean;
  helpfulCount: number;
  viewerMarkedHelpful: boolean;
  viewerIsOwner: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ProductRatingSummary {
  averageRating: number | null;
  totalCount: number;
  verifiedPurchaseCount: number;
  distribution: Record<1 | 2 | 3 | 4 | 5, number>;
}

export interface SupportTicketMeta {
  enquiryId: string;
  ticketCode: string;
  customerId: string | null;
  topic: SupportTopic;
  orderReference: string | null;
  resolutionNote: string;
  updatedAt: string;
}

export const DEFAULT_COMMUNICATION_PREFS: CustomerCommunicationPrefs = {
  orderUpdates: true,
  supportReplies: true,
  bulkQuoteFollowups: true,
  studioReleases: false,
};

export function getMemberInitials(name: string): string {
  const cleaned = name.trim().replace(/\s+/g, " ");
  if (!cleaned) return "VX";
  const parts = cleaned.split(" ").filter(Boolean);
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return `${parts[0][0] ?? ""}${parts[parts.length - 1][0] ?? ""}`.toUpperCase();
}

export function sanitizeAvatarUrl(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // Allow safe raster data URIs (PNG/JPEG/WebP only — strictly block SVG/HTML/JS)
  if (trimmed.startsWith("data:")) {
    if (/^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)) {
      if (trimmed.length <= 450_000) return trimmed;
    }
    return null;
  }

  // Allow app-local absolute paths (excluding protocol-relative //)
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) {
    return trimmed;
  }

  // Allow standard https URLs only
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:") {
      return parsed.toString();
    }
  } catch {
    return null;
  }
  return null;
}

export function isValidAvatarInput(raw: string | null | undefined): boolean {
  if (raw === null || raw === undefined || raw.trim() === "") return true;
  return sanitizeAvatarUrl(raw) !== null;
}

export function normalizeCreatorHandle(raw: string | null | undefined): string {
  if (!raw) return "";
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, "")
    .slice(0, 32);
}

/**
 * Strictly determines whether an order qualifies for a "Verified Purchase" badge.
 * Preserves VYBEX's manual WhatsApp payment workflow: an order merely existing
 * (UNPAID / PENDING_CONFIRMATION) or CANCELLED NEVER grants verified-purchase status.
 */
export function isOrderEligibleForVerifiedPurchase(order: {
  status: string;
  paymentStatus: string;
}): boolean {
  if (order.status === "CANCELLED") return false;
  if (order.status === "DELIVERED") return true;
  return order.paymentStatus === "PAID";
}

export function computeRatingSummary(
  reviews: Array<{ rating: number; verifiedPurchase: boolean; status?: ReviewStatus }>
): ProductRatingSummary {
  const distribution: Record<1 | 2 | 3 | 4 | 5, number> = {
    1: 0,
    2: 0,
    3: 0,
    4: 0,
    5: 0,
  };
  let sum = 0;
  let totalCount = 0;
  let verifiedPurchaseCount = 0;

  for (const r of reviews) {
    if (r.status && r.status !== "PUBLISHED") continue;
    const star = Math.round(r.rating);
    if (star < 1 || star > 5) continue;
    const key = star as 1 | 2 | 3 | 4 | 5;
    distribution[key] += 1;
    sum += star;
    totalCount += 1;
    if (r.verifiedPurchase) verifiedPurchaseCount += 1;
  }

  return {
    averageRating: totalCount > 0 ? Math.round((sum / totalCount) * 10) / 10 : null,
    totalCount,
    verifiedPurchaseCount,
    distribution,
  };
}

export function sortAndFilterPublicReviews(
  reviews: PublicProductReview[],
  options: {
    sort?: ReviewSortOption;
    verifiedOnly?: boolean;
    starFilter?: number | null;
  }
): PublicProductReview[] {
  let out = reviews.slice();
  if (options.verifiedOnly) {
    out = out.filter((r) => r.verifiedPurchase);
  }
  if (options.starFilter && options.starFilter >= 1 && options.starFilter <= 5) {
    out = out.filter((r) => Math.round(r.rating) === options.starFilter);
  }

  const sort = options.sort ?? "newest";
  if (sort === "highest") {
    out.sort((a, b) => b.rating - a.rating || b.createdAt.localeCompare(a.createdAt));
  } else if (sort === "lowest") {
    out.sort((a, b) => a.rating - b.rating || b.createdAt.localeCompare(a.createdAt));
  } else if (sort === "helpful") {
    out.sort(
      (a, b) => b.helpfulCount - a.helpfulCount || b.createdAt.localeCompare(a.createdAt)
    );
  } else {
    out.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }
  return out;
}

export function buildPublicCreatorBadge(profile: {
  displayName: string;
  creatorHandle: string;
  avatarUrl: string | null;
  bio: string;
  creatorCreditOptIn: boolean;
}): PublicCreatorBadge | null {
  if (!profile.creatorCreditOptIn) return null;
  const cleanName = profile.displayName.trim();
  if (!cleanName) return null;
  return {
    displayName: cleanName,
    creatorHandle: profile.creatorHandle ? `@${profile.creatorHandle}` : null,
    avatarUrl: sanitizeAvatarUrl(profile.avatarUrl),
    initials: getMemberInitials(cleanName),
    bio: profile.bio.trim() ? profile.bio.trim().slice(0, 180) : null,
    verifiedMember: true,
  };
}

export function generateSupportTicketCode(date = new Date()): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  const suffix = crypto.randomBytes(2).toString("hex").toUpperCase();
  return `VBS-${y}${m}${d}-${suffix}`;
}

export function generateReviewId(): string {
  return `rev_${crypto.randomBytes(8).toString("hex")}`;
}

export function maskEmail(email: string): string {
  const trimmed = email.trim();
  const atIdx = trimmed.indexOf("@");
  if (atIdx <= 1) return "***";
  const local = trimmed.slice(0, atIdx);
  const domain = trimmed.slice(atIdx);
  return `${local[0]}***${local[local.length - 1]}${domain}`;
}
