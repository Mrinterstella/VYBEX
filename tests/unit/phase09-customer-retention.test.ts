import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import {
  buildPublicCreatorBadge,
  computeRatingSummary,
  generateSupportTicketCode,
  getMemberInitials,
  isOrderEligibleForVerifiedPurchase,
  isValidAvatarInput,
  normalizeCreatorHandle,
  sanitizeAvatarUrl,
  sortAndFilterPublicReviews,
  type PublicProductReview,
} from "@/lib/customer-experience";
import {
  createSupportRequest,
  getCustomerProfile,
  getProductReviewsPublic,
  getPublicCreatorProfileByCustomerId,
  listCustomerSupportRequests,
  moderateProductReview,
  reportProductReview,
  submitOrUpdateProductReview,
  toggleReviewHelpful,
  updateCustomerProfile,
} from "@/lib/customer-experience-store";
import { prisma } from "@/lib/db";

describe("Phase 09 — Pure Customer Experience, Reviews & Support Logic", () => {
  it("computes genuine monogram initials and sanitizes avatar URLs safely", () => {
    expect(getMemberInitials("Akhil Goud")).toBe("AG");
    expect(getMemberInitials("Nova")).toBe("NO");
    expect(getMemberInitials("   ")).toBe("VX");

    const safePng = "data:image/png;base64,iVBORw0KGgo=";
    expect(sanitizeAvatarUrl(safePng)).toBe(safePng);
    expect(sanitizeAvatarUrl("https://cdn.vybex.example/avatar.webp")).toBe(
      "https://cdn.vybex.example/avatar.webp"
    );
    expect(sanitizeAvatarUrl("/avatars/member.png")).toBe("/avatars/member.png");

    // Block unsafe schemes and SVG XSS vectors
    expect(sanitizeAvatarUrl("javascript:alert(1)")).toBeNull();
    expect(sanitizeAvatarUrl("data:image/svg+xml;base64,PHN2Zz4=")).toBeNull();
    expect(sanitizeAvatarUrl("data:text/html;base64,PHNjcmlwdD4=")).toBeNull();
    expect(sanitizeAvatarUrl("http://insecure.example/a.png")).toBeNull();
    expect(sanitizeAvatarUrl("//protocol-relative.example/a.png")).toBeNull();
    expect(isValidAvatarInput("javascript:alert(1)")).toBe(false);
    expect(isValidAvatarInput(null)).toBe(true);
  });

  it("normalizes creator handles and enforces opt-in privacy with zero PII", () => {
    expect(normalizeCreatorHandle("  @Nova_Prints!! ")).toBe("nova_prints");

    const optedOut = buildPublicCreatorBadge({
      displayName: "Asha Rao",
      creatorHandle: "asharao",
      avatarUrl: null,
      bio: "Printmaker",
      creatorCreditOptIn: false,
    });
    expect(optedOut).toBeNull();

    const optedIn = buildPublicCreatorBadge({
      displayName: "Asha Rao",
      creatorHandle: "asharao",
      avatarUrl: null,
      bio: "Printmaker",
      creatorCreditOptIn: true,
    });
    expect(optedIn).toEqual({
      displayName: "Asha Rao",
      creatorHandle: "@asharao",
      avatarUrl: null,
      initials: "AR",
      bio: "Printmaker",
      verifiedMember: true,
    });
    expect(Object.keys(optedIn!)).not.toContain("email");
    expect(Object.keys(optedIn!)).not.toContain("phone");
  });

  it("enforces strict verified-purchase eligibility matching manual WhatsApp workflow", () => {
    expect(
      isOrderEligibleForVerifiedPurchase({ status: "RECEIVED", paymentStatus: "UNPAID" })
    ).toBe(false);
    expect(
      isOrderEligibleForVerifiedPurchase({
        status: "RECEIVED",
        paymentStatus: "PENDING_CONFIRMATION",
      })
    ).toBe(false);
    expect(
      isOrderEligibleForVerifiedPurchase({ status: "CANCELLED", paymentStatus: "PAID" })
    ).toBe(false);
    expect(
      isOrderEligibleForVerifiedPurchase({ status: "PROCESSING", paymentStatus: "PAID" })
    ).toBe(true);
    expect(
      isOrderEligibleForVerifiedPurchase({ status: "DELIVERED", paymentStatus: "UNPAID" })
    ).toBe(true);
  });

  it("calculates rating summary, distribution, and sorting accurately without fake fallbacks", () => {
    const empty = computeRatingSummary([]);
    expect(empty.averageRating).toBeNull();
    expect(empty.totalCount).toBe(0);

    const summary = computeRatingSummary([
      { rating: 5, verifiedPurchase: true, status: "PUBLISHED" },
      { rating: 4, verifiedPurchase: false, status: "PUBLISHED" },
      { rating: 5, verifiedPurchase: true, status: "PUBLISHED" },
      { rating: 1, verifiedPurchase: false, status: "HIDDEN" },
      { rating: 1, verifiedPurchase: false, status: "FLAGGED" },
    ]);
    expect(summary.totalCount).toBe(3);
    expect(summary.verifiedPurchaseCount).toBe(2);
    expect(summary.averageRating).toBe(4.7);
    expect(summary.distribution[5]).toBe(2);
    expect(summary.distribution[4]).toBe(1);
    expect(summary.distribution[1]).toBe(0);

    const sample: PublicProductReview[] = [
      {
        id: "r1",
        productId: "p1",
        productSlug: "tee",
        authorName: "One",
        authorInitials: "ON",
        authorAvatarUrl: null,
        rating: 3,
        title: "Decent",
        body: "Decent heavyweight fit.",
        fitFeedback: "TRUE_TO_SIZE",
        verifiedPurchase: false,
        helpfulCount: 5,
        viewerMarkedHelpful: false,
        viewerIsOwner: false,
        createdAt: "2026-12-01T00:00:00Z",
        updatedAt: "2026-12-01T00:00:00Z",
      },
      {
        id: "r2",
        productId: "p1",
        productSlug: "tee",
        authorName: "Two",
        authorInitials: "TW",
        authorAvatarUrl: null,
        rating: 5,
        title: "Great",
        body: "Crisp DTF print.",
        fitFeedback: null,
        verifiedPurchase: true,
        helpfulCount: 1,
        viewerMarkedHelpful: false,
        viewerIsOwner: false,
        createdAt: "2026-12-10T00:00:00Z",
        updatedAt: "2026-12-10T00:00:00Z",
      },
    ];

    expect(sortAndFilterPublicReviews(sample, { sort: "highest" })[0].id).toBe("r2");
    expect(sortAndFilterPublicReviews(sample, { sort: "lowest" })[0].id).toBe("r1");
    expect(sortAndFilterPublicReviews(sample, { sort: "helpful" })[0].id).toBe("r1");
    expect(
      sortAndFilterPublicReviews(sample, { verifiedOnly: true }).map((r) => r.id)
    ).toEqual(["r2"]);
    expect(
      sortAndFilterPublicReviews(sample, { starFilter: 3 }).map((r) => r.id)
    ).toEqual(["r1"]);

    expect(generateSupportTicketCode(new Date("2026-12-30T00:00:00Z"))).toMatch(
      /^VBS-20261230-[A-F0-9]{4}$/
    );
  });
});

describe("Phase 09 — Customer Store, Ownership, Moderation & Support Integration", () => {
  it("persists profile updates, enforces review uniqueness/ownership/moderation, and scopes support tickets", async () => {
    const suffix = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const c1 = await prisma.customer.create({
      data: {
        email: `member1_${suffix}@vybex.test`,
        name: "Member One",
        passwordHash: "hashed-pw-1",
      },
    });
    const c2 = await prisma.customer.create({
      data: {
        email: `member2_${suffix}@vybex.test`,
        name: "Member Two",
        passwordHash: "hashed-pw-2",
      },
    });

    // Creator opt-out by default
    expect(await getPublicCreatorProfileByCustomerId(c1.id)).toBeNull();

    await updateCustomerProfile(c1.id, {
      displayName: "Maya Lin",
      bio: "Studio graphic designer",
      creatorCreditOptIn: true,
      creatorHandle: "maya.studio",
      avatarUrl: "data:image/png;base64,iVBORw0KGgo=",
      communicationPrefs: { orderUpdates: true, studioReleases: true },
    });

    const loaded = await getCustomerProfile(c1.id);
    expect(loaded?.displayName).toBe("Maya Lin");
    expect(loaded?.creatorCreditOptIn).toBe(true);
    expect(loaded?.creatorHandle).toBe("maya.studio");
    expect(loaded?.communicationPrefs.studioReleases).toBe(true);

    const creatorBadge = await getPublicCreatorProfileByCustomerId(c1.id);
    expect(creatorBadge?.displayName).toBe("Maya Lin");
    expect(creatorBadge?.creatorHandle).toBe("@maya.studio");
    expect(JSON.stringify(creatorBadge)).not.toContain(c1.email);

    // Product review creation & duplicate prevention
    const product = await prisma.product.findFirst();
    const productId = product?.id ?? `prod_${suffix}`;
    const productSlug = product?.slug ?? `tee-${suffix}`;

    const created = await submitOrUpdateProductReview({
      customerId: c1.id,
      productId,
      productSlug,
      rating: 5,
      title: "Sharp print finish",
      body: "Really pleased with how clean the transparent PNG came out on Black.",
      fitFeedback: "TRUE_TO_SIZE",
      mode: "create",
    });
    expect(created.created).toBe(true);
    expect(created.review.verifiedPurchase).toBe(false);

    // Second review by same customer on same product rejected with 409
    await expect(
      submitOrUpdateProductReview({
        customerId: c1.id,
        productId,
        productSlug,
        rating: 4,
        title: "Duplicate try",
        body: "Trying to submit another review for the exact same product.",
        mode: "create",
      })
    ).rejects.toMatchObject({ status: 409 });

    // Editing another member's review rejected with 403
    await expect(
      submitOrUpdateProductReview({
        customerId: c2.id,
        productId,
        productSlug,
        rating: 1,
        title: "Tampered",
        body: "Should be blocked by server ownership checks.",
        mode: "update",
        reviewId: created.review.id,
      })
    ).rejects.toMatchObject({ status: 403 });

    // Helpful toggle: self rejected, other member toggles on then off
    await expect(
      toggleReviewHelpful({
        reviewId: created.review.id,
        customerId: c1.id,
        customerEmail: c1.email,
      })
    ).rejects.toMatchObject({ status: 400 });

    const voteOn = await toggleReviewHelpful({
      reviewId: created.review.id,
      customerId: c2.id,
      customerEmail: c2.email,
    });
    expect(voteOn.viewerMarkedHelpful).toBe(true);
    expect(voteOn.helpfulCount).toBe(1);

    const voteOff = await toggleReviewHelpful({
      reviewId: created.review.id,
      customerId: c2.id,
      customerEmail: c2.email,
    });
    expect(voteOff.viewerMarkedHelpful).toBe(false);
    expect(voteOff.helpfulCount).toBe(0);

    // 3 reports auto-flag review; admin moderation restores & clears reports
    await reportProductReview({
      reviewId: created.review.id,
      reporterId: c2.id,
      reporterEmail: c2.email,
      reason: "SPAM",
    });
    await reportProductReview({
      reviewId: created.review.id,
      reporterId: c2.id,
      reporterEmail: c2.email,
      reason: "SPAM",
    });
    const r3 = await reportProductReview({
      reviewId: created.review.id,
      reporterId: c2.id,
      reporterEmail: c2.email,
      reason: "SPAM",
    });
    expect(r3.status).toBe("FLAGGED");

    const publicWhileFlagged = await getProductReviewsPublic({ productId });
    expect(
      publicWhileFlagged.reviews.find((r) => r.id === created.review.id)
    ).toBeUndefined();

    const moderated = await moderateProductReview({
      reviewId: created.review.id,
      status: "PUBLISHED",
      moderationNote: "Verified legitimate feedback.",
      clearReports: true,
      adminId: "admin-1",
      adminEmail: "admin@vybex.test",
    });
    expect(moderated.status).toBe("PUBLISHED");
    expect(moderated.reportCount).toBe(0);

    // Support request creation & strict customer scoping
    const ticket = await createSupportRequest({
      customerId: c1.id,
      name: "Maya Lin",
      email: c1.email,
      phone: "+919999900001",
      topic: "DESIGN_ARTWORK",
      orderReference: "VYBEX-TEST-001",
      message: "Can you verify my back print DPI before sending to film?",
    });
    expect(ticket.ticketCode).toMatch(/^VBS-\d{8}-[A-F0-9]{4}$/);

    const c1Tickets = await listCustomerSupportRequests(c1.id);
    const c2Tickets = await listCustomerSupportRequests(c2.id);
    expect(c1Tickets.some((t) => t.id === ticket.id)).toBe(true);
    expect(c2Tickets.some((t) => t.id === ticket.id)).toBe(false);
  });
});

describe("Phase 09 — Theme Tokens, Navigation & Security Static Checks", () => {
  it("enforces semantic vx-* tokens, zero #FF9FFC leaks, and no Sign Up button in Navbar", () => {
    const files = [
      "src/components/customer/MemberAvatar.tsx",
      "src/components/account/CustomerAccountClient.tsx",
      "src/components/reviews/ProductReviewsSection.tsx",
      "src/components/support/SupportCentreClient.tsx",
      "src/app/admin/customers/page.tsx",
      "src/app/admin/enquiries/page.tsx",
    ];
    for (const rel of files) {
      const content = fs.readFileSync(path.join(process.cwd(), rel), "utf8");
      expect(content).toContain("vx-");
      expect(content).not.toMatch(/bg-black(?!\/)|bg-zinc-900|bg-neutral-900|bg-obsidian/);
      expect(content.toLowerCase()).not.toContain("#ff9ffc");
    }

    const navbar = fs.readFileSync(path.join(process.cwd(), "src/components/Navbar.tsx"), "utf8");
    expect(navbar).toContain('href="/account"');
    expect(navbar.toLowerCase()).not.toContain("sign up");

    const chrome = fs.readFileSync(
      path.join(process.cwd(), "src/app/admin/AdminChrome.tsx"),
      "utf8"
    );
    expect(chrome).toContain('href: "/admin/customers"');
    expect(chrome).toContain("Customers & Reviews");
  });
});
