"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Flag,
  Pencil,
  ShieldCheck,
  Star,
  ThumbsUp,
} from "lucide-react";
import { MemberAvatar } from "@/components/customer/MemberAvatar";
import {
  REVIEW_REPORT_REASONS,
  type ProductRatingSummary,
  type PublicProductReview,
  type ReviewReportReason,
  type ReviewSortOption,
} from "@/lib/customer-experience";

interface ReviewsApiResponse {
  summary: ProductRatingSummary;
  reviews: PublicProductReview[];
  viewerReview: PublicProductReview | null;
  viewerEligibleVerifiedPurchase: boolean;
}

const FIT_LABELS: Record<string, string> = {
  RUNS_SMALL: "Runs Small",
  TRUE_TO_SIZE: "True to Size",
  RUNS_LARGE: "Runs Large",
};

export function ProductReviewsSection({
  productSlug,
  productName,
  initialAuthenticated,
}: {
  productSlug: string;
  productName: string;
  initialAuthenticated: boolean;
}) {
  const [data, setData] = useState<ReviewsApiResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [sort, setSort] = useState<ReviewSortOption>("newest");
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [starFilter, setStarFilter] = useState<number | null>(null);

  // Composer state
  const [composerOpen, setComposerOpen] = useState(false);
  const [editingMode, setEditingMode] = useState(false);
  const [rating, setRating] = useState(5);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [fitFeedback, setFitFeedback] = useState<
    "RUNS_SMALL" | "TRUE_TO_SIZE" | "RUNS_LARGE" | ""
  >("");
  const [submitting, setSubmitting] = useState(false);
  const [formMsg, setFormMsg] = useState<string | null>(null);
  const [formErr, setFormErr] = useState<string | null>(null);

  // Report modal state
  const [reportTargetId, setReportTargetId] = useState<string | null>(null);
  const [reportReason, setReportReason] = useState<ReviewReportReason>("SPAM");
  const [reportNote, setReportNote] = useState("");
  const [reportStatus, setReportStatus] = useState<string | null>(null);

  const loadReviews = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ sort });
      if (verifiedOnly) qs.set("verified", "true");
      if (starFilter) qs.set("stars", String(starFilter));
      const res = await fetch(
        `/api/products/${encodeURIComponent(productSlug)}/reviews?${qs.toString()}`,
        { cache: "no-store" }
      );
      const json = await res.json();
      if (res.ok && json.ok) {
        setData(json.data);
      }
    } finally {
      setLoading(false);
    }
  }, [productSlug, sort, verifiedOnly, starFilter]);

  useEffect(() => {
    loadReviews();
  }, [loadReviews]);

  function openNewReview() {
    setEditingMode(false);
    setRating(5);
    setTitle("");
    setBody("");
    setFitFeedback("");
    setFormErr(null);
    setFormMsg(null);
    setComposerOpen(true);
  }

  function openEditReview(existing: PublicProductReview) {
    setEditingMode(true);
    setRating(existing.rating);
    setTitle(existing.title);
    setBody(existing.body);
    setFitFeedback(existing.fitFeedback ?? "");
    setFormErr(null);
    setFormMsg(null);
    setComposerOpen(true);
  }

  async function handleSubmitReview(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setFormErr(null);
    setFormMsg(null);
    try {
      const res = await fetch(
        `/api/products/${encodeURIComponent(productSlug)}/reviews`,
        {
          method: editingMode ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            reviewId: editingMode ? data?.viewerReview?.id : undefined,
            rating,
            title,
            body,
            fitFeedback: fitFeedback || null,
          }),
        }
      );
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setFormErr(json.error || "Could not save your review.");
        return;
      }
      setFormMsg(editingMode ? "Your review has been updated." : "Thank you — your review is saved.");
      setComposerOpen(false);
      await loadReviews();
    } catch {
      setFormErr("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleHelpful(reviewId: string) {
    if (!initialAuthenticated) {
      setFormErr("Sign in on My Account to mark reviews as helpful.");
      return;
    }
    const res = await fetch(`/api/reviews/${encodeURIComponent(reviewId)}/helpful`, {
      method: "POST",
    });
    if (res.ok) {
      await loadReviews();
    }
  }

  async function handleReportSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!reportTargetId) return;
    const res = await fetch(
      `/api/reviews/${encodeURIComponent(reportTargetId)}/report`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: reportReason, note: reportNote }),
      }
    );
    const json = await res.json();
    if (res.ok && json.ok) {
      setReportStatus("Report submitted for moderation review.");
      setReportTargetId(null);
      setReportNote("");
    }
  }

  const summary = data?.summary;

  return (
    <section
      id="reviews"
      aria-labelledby="product-reviews-heading"
      className="mt-16 pt-12 border-t border-vx-divider space-y-8"
    >
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="font-mono text-[11px] uppercase tracking-[0.2em] text-vx-muted">
            Verified Customer Feedback
          </div>
          <h2
            id="product-reviews-heading"
            className="font-display text-3xl font-bold text-vx-heading mt-1"
          >
            Reviews for {productName}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!initialAuthenticated ? (
            <Link
              href="/account"
              className="px-5 py-2.5 rounded-xl bg-vx-accent text-vx-accent-ink font-mono text-xs font-bold uppercase tracking-wider hover:opacity-95"
            >
              Sign In to Write a Review
            </Link>
          ) : data?.viewerReview ? (
            <button
              type="button"
              onClick={() => openEditReview(data.viewerReview!)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-vx-input-border bg-vx-surface text-vx-text font-mono text-xs font-bold uppercase tracking-wider hover:bg-vx-surface-elevated"
            >
              <Pencil className="w-3.5 h-3.5" /> Edit Your Review
            </button>
          ) : (
            <button
              type="button"
              onClick={openNewReview}
              className="px-5 py-2.5 rounded-xl bg-vx-accent text-vx-accent-ink font-mono text-xs font-bold uppercase tracking-wider hover:opacity-95"
            >
              Write a Review
            </button>
          )}
        </div>
      </div>

      {/* Summary Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 bg-vx-surface border border-vx-divider rounded-2xl p-6">
        <div className="lg:col-span-4 flex flex-col justify-center space-y-2 border-b lg:border-b-0 lg:border-r border-vx-divider pb-5 lg:pb-0 lg:pr-6">
          <div className="flex items-baseline gap-3">
            <span className="font-display text-5xl font-bold text-vx-heading">
              {summary?.averageRating !== null && summary?.averageRating !== undefined
                ? summary.averageRating.toFixed(1)
                : "—"}
            </span>
            <span className="font-mono text-xs text-vx-muted uppercase">
              / 5.0
            </span>
          </div>
          <div className="flex items-center gap-1 text-amber-500">
            {Array.from({ length: 5 }).map((_, i) => (
              <Star
                key={i}
                className={`w-4 h-4 ${
                  summary?.averageRating && i < Math.round(summary.averageRating)
                    ? "fill-current"
                    : "opacity-30"
                }`}
              />
            ))}
          </div>
          <p className="font-mono text-xs text-vx-muted">
            {summary?.totalCount
              ? `${summary.totalCount} published review${summary.totalCount === 1 ? "" : "s"} · ${summary.verifiedPurchaseCount} verified purchase${summary.verifiedPurchaseCount === 1 ? "" : "s"}`
              : "No customer reviews yet. Ratings appear only after genuine member submissions."}
          </p>
        </div>

        <div className="lg:col-span-8 space-y-2">
          {([5, 4, 3, 2, 1] as const).map((star) => {
            const count = summary?.distribution[star] ?? 0;
            const pct =
              summary && summary.totalCount > 0
                ? Math.round((count / summary.totalCount) * 100)
                : 0;
            const active = starFilter === star;
            return (
              <button
                key={star}
                type="button"
                onClick={() => setStarFilter(active ? null : star)}
                className={`w-full flex items-center gap-3 text-left font-mono text-xs rounded-lg px-2 py-1 transition-colors ${
                  active ? "bg-vx-surface-elevated text-vx-heading font-bold" : "text-vx-muted hover:text-vx-text"
                }`}
              >
                <span className="w-12 shrink-0 flex items-center gap-1">
                  {star} <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
                </span>
                <span className="flex-1 h-2 rounded-full bg-vx-bg overflow-hidden border border-vx-divider/60">
                  <span
                    className="block h-full bg-vx-accent transition-all"
                    style={{ width: `${pct}%` }}
                  />
                </span>
                <span className="w-10 text-right shrink-0">{count}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Review Composer */}
      {composerOpen && (
        <form
          onSubmit={handleSubmitReview}
          className="bg-vx-surface border border-vx-accent rounded-2xl p-6 space-y-4"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="font-display text-lg font-bold text-vx-heading">
                {editingMode ? "Update Your Review" : "Share Your Review"}
              </h3>
              {data?.viewerEligibleVerifiedPurchase ? (
                <p className="text-xs font-mono text-emerald-700 dark:text-emerald-300 mt-1 flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5" /> Your qualifying paid/delivered order will display a Verified Purchase badge.
                </p>
              ) : (
                <p className="text-xs font-mono text-vx-muted mt-1">
                  No qualifying paid/delivered order found for this account yet — your review will post without a Verified Purchase badge.
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => setComposerOpen(false)}
              className="font-mono text-xs text-vx-muted hover:text-vx-text"
            >
              Cancel
            </button>
          </div>

          <div className="space-y-1.5">
            <label className="block font-mono text-[11px] uppercase tracking-wider text-vx-muted">
              Star Rating
            </label>
            <div className="flex items-center gap-1.5">
              {[1, 2, 3, 4, 5].map((s) => (
                <button
                  key={s}
                  type="button"
                  aria-label={`${s} star${s > 1 ? "s" : ""}`}
                  onClick={() => setRating(s)}
                  className="p-1.5 rounded-lg border border-vx-divider bg-vx-bg hover:border-vx-accent"
                >
                  <Star
                    className={`w-5 h-5 ${
                      s <= rating ? "fill-amber-500 text-amber-500" : "text-vx-muted"
                    }`}
                  />
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block font-mono text-[11px] uppercase tracking-wider text-vx-muted">
                Headline
              </label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={120}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Summary of fabric, print, or fit"
                className="w-full px-3.5 py-2.5 rounded-xl bg-vx-bg border border-vx-input-border text-vx-text text-sm"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block font-mono text-[11px] uppercase tracking-wider text-vx-muted">
                Fit Feedback (Optional)
              </label>
              <select
                value={fitFeedback}
                onChange={(e) =>
                  setFitFeedback(
                    e.target.value as "RUNS_SMALL" | "TRUE_TO_SIZE" | "RUNS_LARGE" | ""
                  )
                }
                className="w-full px-3.5 py-2.5 rounded-xl bg-vx-bg border border-vx-input-border text-vx-text text-sm"
              >
                <option value="">Not specified</option>
                <option value="RUNS_SMALL">Runs Small</option>
                <option value="TRUE_TO_SIZE">True to Size</option>
                <option value="RUNS_LARGE">Runs Large</option>
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block font-mono text-[11px] uppercase tracking-wider text-vx-muted">
              Written Review
            </label>
            <textarea
              required
              minLength={10}
              maxLength={2000}
              rows={4}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Share honest impressions of the garment quality, sizing, and DTF print finish."
              className="w-full px-3.5 py-2.5 rounded-xl bg-vx-bg border border-vx-input-border text-vx-text text-sm resize-none"
            />
          </div>

          {formErr && (
            <p className="text-xs font-mono text-red-600 dark:text-red-400">{formErr}</p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="px-6 py-2.5 rounded-xl bg-vx-accent text-vx-accent-ink font-mono text-xs font-bold uppercase tracking-wider hover:opacity-95 disabled:opacity-60"
          >
            {submitting
              ? "Saving…"
              : editingMode
                ? "Save Changes"
                : "Publish Review"}
          </button>
        </form>
      )}

      {formMsg && (
        <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs font-mono flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" /> {formMsg}
        </div>
      )}
      {reportStatus && (
        <div className="p-3 rounded-xl bg-vx-surface border border-vx-divider text-vx-text text-xs font-mono">
          {reportStatus}
        </div>
      )}

      {/* Sort & Filter Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setVerifiedOnly((v) => !v)}
            className={`px-3 py-1.5 rounded-lg border font-mono text-xs ${
              verifiedOnly
                ? "bg-vx-accent text-vx-accent-ink border-vx-accent font-bold"
                : "bg-vx-surface border-vx-divider text-vx-muted hover:text-vx-text"
            }`}
          >
            Verified Purchases Only
          </button>
          {starFilter && (
            <button
              type="button"
              onClick={() => setStarFilter(null)}
              className="px-3 py-1.5 rounded-lg border border-vx-divider bg-vx-surface-elevated font-mono text-xs text-vx-heading"
            >
              {starFilter}-Star Filter ×
            </button>
          )}
        </div>

        <select
          aria-label="Sort reviews"
          value={sort}
          onChange={(e) => setSort(e.target.value as ReviewSortOption)}
          className="px-3 py-1.5 rounded-lg border border-vx-input-border bg-vx-surface text-vx-text font-mono text-xs"
        >
          <option value="newest">Sort: Newest</option>
          <option value="highest">Sort: Highest Rating</option>
          <option value="lowest">Sort: Lowest Rating</option>
          <option value="helpful">Sort: Most Helpful</option>
        </select>
      </div>

      {/* Reviews List */}
      {loading ? (
        <p className="font-mono text-xs text-vx-muted py-6">Loading reviews…</p>
      ) : !data || data.reviews.length === 0 ? (
        <div className="bg-vx-surface border border-vx-divider rounded-2xl p-10 text-center space-y-2">
          <Star className="w-7 h-7 text-vx-muted mx-auto opacity-50" />
          <p className="font-display font-bold text-vx-heading">
            No matching reviews yet
          </p>
          <p className="text-sm text-vx-muted max-w-md mx-auto">
            VYBEX never displays fabricated ratings or placeholder testimonials. Be the first member to share an authentic review.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {data.reviews.map((rev) => (
            <article
              key={rev.id}
              className="bg-vx-surface border border-vx-divider rounded-2xl p-5 sm:p-6 space-y-3"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <MemberAvatar
                    name={rev.authorName}
                    avatarUrl={rev.authorAvatarUrl}
                    initials={rev.authorInitials}
                    size="md"
                    showVerifiedRing={rev.verifiedPurchase}
                  />
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-sm text-vx-heading">
                        {rev.authorName}
                      </span>
                      {rev.verifiedPurchase && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 font-mono text-[10px] uppercase">
                          <CheckCircle2 className="w-3 h-3" /> Verified Purchase
                        </span>
                      )}
                      {rev.fitFeedback && (
                        <span className="px-2 py-0.5 rounded-full bg-vx-surface-elevated border border-vx-divider font-mono text-[10px] text-vx-muted">
                          {FIT_LABELS[rev.fitFeedback]}
                        </span>
                      )}
                    </div>
                    <div className="font-mono text-[10px] text-vx-muted mt-0.5">
                      {new Date(rev.createdAt).toLocaleDateString("en-IN")}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-0.5 text-amber-500">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star
                      key={i}
                      className={`w-4 h-4 ${i < rev.rating ? "fill-current" : "opacity-25"}`}
                    />
                  ))}
                </div>
              </div>

              <h3 className="font-display font-bold text-base text-vx-text">
                {rev.title}
              </h3>
              <p className="text-sm text-vx-text/85 leading-relaxed whitespace-pre-line">
                {rev.body}
              </p>

              <div className="pt-3 border-t border-vx-divider flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
                <div className="flex items-center gap-3">
                  {!rev.viewerIsOwner && (
                    <button
                      type="button"
                      onClick={() => handleHelpful(rev.id)}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border transition-colors ${
                        rev.viewerMarkedHelpful
                          ? "bg-vx-accent text-vx-accent-ink border-vx-accent font-bold"
                          : "border-vx-divider text-vx-muted hover:text-vx-text"
                      }`}
                    >
                      <ThumbsUp className="w-3 h-3" /> Helpful ({rev.helpfulCount})
                    </button>
                  )}
                  {rev.viewerIsOwner && (
                    <button
                      type="button"
                      onClick={() => openEditReview(rev)}
                      className="inline-flex items-center gap-1 text-vx-heading hover:underline"
                    >
                      <Pencil className="w-3 h-3" /> Edit
                    </button>
                  )}
                </div>

                {!rev.viewerIsOwner && (
                  <button
                    type="button"
                    onClick={() => {
                      setReportTargetId(rev.id);
                      setReportStatus(null);
                    }}
                    className="inline-flex items-center gap-1 text-vx-muted hover:text-red-600 dark:hover:text-red-400"
                  >
                    <Flag className="w-3 h-3" /> Report
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Report Review Modal */}
      {reportTargetId && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
          onClick={() => setReportTargetId(null)}
        >
          <form
            onSubmit={handleReportSubmit}
            onClick={(e) => e.stopPropagation()}
            className="bg-vx-surface border border-vx-divider rounded-2xl p-6 max-w-md w-full space-y-4"
          >
            <h3 className="font-display text-lg font-bold text-vx-heading">
              Report Review
            </h3>
            <div className="space-y-1.5">
              <label className="block font-mono text-[11px] uppercase text-vx-muted">
                Reason
              </label>
              <select
                value={reportReason}
                onChange={(e) => setReportReason(e.target.value as ReviewReportReason)}
                className="w-full px-3 py-2 rounded-xl bg-vx-bg border border-vx-input-border text-vx-text text-sm"
              >
                {REVIEW_REPORT_REASONS.map((r) => (
                  <option key={r} value={r}>
                    {r.replace(/_/g, " ")}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="block font-mono text-[11px] uppercase text-vx-muted">
                Details (Optional)
              </label>
              <textarea
                rows={3}
                maxLength={400}
                value={reportNote}
                onChange={(e) => setReportNote(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-vx-bg border border-vx-input-border text-vx-text text-sm resize-none"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReportTargetId(null)}
                className="px-4 py-2 rounded-xl border border-vx-divider font-mono text-xs text-vx-muted"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-vx-accent text-vx-accent-ink font-mono text-xs font-bold uppercase"
              >
                Submit Report
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}
