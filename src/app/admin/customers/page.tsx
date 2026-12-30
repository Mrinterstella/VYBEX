"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  LifeBuoy,
  Search,
  ShieldAlert,
  Star,
  Users,
} from "lucide-react";
import { MemberAvatar } from "@/components/customer/MemberAvatar";
import { ENQUIRY_STATUSES } from "@/lib/constants";
import {
  REVIEW_STATUSES,
  SUPPORT_STATUS_LABELS,
  SUPPORT_TOPICS,
  SUPPORT_TOPIC_LABELS,
  type ReviewStatus,
  type SupportTopic,
} from "@/lib/customer-experience";

type Tab = "customers" | "reviews" | "support";

interface CustomerRow {
  customerId: string;
  email: string;
  displayName: string;
  avatarUrl: string | null;
  initials: string;
  creatorCreditOptIn: boolean;
  creatorHandle: string;
  active: boolean;
  isReturning: boolean;
  totalOrders: number;
  confirmedPaidMinor: number;
  grossOrderValueMinor: number;
  savedDesignsCount: number;
  reviewsCount: number;
  supportTicketsCount: number;
  lastOrderAt: string | null;
  createdAt: string;
}

interface ReviewRow {
  id: string;
  productSlug: string;
  productName: string;
  authorName: string;
  authorInitials: string;
  authorAvatarUrl: string | null;
  rating: number;
  title: string;
  body: string;
  verifiedPurchase: boolean;
  status: ReviewStatus;
  helpfulCount: number;
  reportCount: number;
  moderationNote: string;
  createdAt: string;
}

interface SupportRow {
  id: string;
  ticketCode: string;
  name: string;
  email: string;
  phone: string;
  topic: SupportTopic;
  orderReference: string | null;
  message: string;
  status: "NEW" | "IN_REVIEW" | "QUOTED" | "CLOSED";
  adminNotes: string;
  resolutionNote: string;
  createdAt: string;
}

function fmtMoney(minor: number) {
  return `₹${(minor / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
}

export default function AdminCustomersPage() {
  const [tab, setTab] = useState<Tab>("customers");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Customers state
  const [customers, setCustomers] = useState<CustomerRow[]>([]);
  const [customerTotals, setCustomerTotals] = useState({
    totalCustomers: 0,
    returningCustomers: 0,
    creatorOptIns: 0,
  });
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  // Reviews state
  const [reviews, setReviews] = useState<ReviewRow[]>([]);
  const [reviewCounts, setReviewCounts] = useState<Record<string, number>>({});
  const [reviewStatusFilter, setReviewStatusFilter] = useState("ALL");
  const [modReview, setModReview] = useState<ReviewRow | null>(null);
  const [modStatus, setModStatus] = useState<ReviewStatus>("PUBLISHED");
  const [modNote, setModNote] = useState("");
  const [modClearReports, setModClearReports] = useState(false);

  // Support state
  const [tickets, setTickets] = useState<SupportRow[]>([]);
  const [supportStatusFilter, setSupportStatusFilter] = useState("ALL");
  const [supportTopicFilter, setSupportTopicFilter] = useState("ALL");
  const [activeTicket, setActiveTicket] = useState<SupportRow | null>(null);
  const [ticketStatus, setTicketStatus] = useState<"NEW" | "IN_REVIEW" | "QUOTED" | "CLOSED">("NEW");
  const [ticketAdminNotes, setTicketAdminNotes] = useState("");
  const [ticketResolutionNote, setTicketResolutionNote] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      if (tab === "customers") {
        const qs = new URLSearchParams({ page: String(page), pageSize: "20" });
        if (search.trim()) qs.set("search", search.trim());
        const res = await fetch(`/api/admin/customers?${qs.toString()}`, { cache: "no-store" });
        const json = await res.json();
        if (res.ok && json.ok) {
          setCustomers(json.data.customers ?? []);
          setTotalPages(json.data.pagination?.totalPages ?? 1);
          setCustomerTotals(
            json.data.totals ?? { totalCustomers: 0, returningCustomers: 0, creatorOptIns: 0 }
          );
        }
      } else if (tab === "reviews") {
        const qs = new URLSearchParams({ status: reviewStatusFilter });
        if (search.trim()) qs.set("search", search.trim());
        const res = await fetch(`/api/admin/reviews?${qs.toString()}`, { cache: "no-store" });
        const json = await res.json();
        if (res.ok && json.ok) {
          setReviews(json.data.reviews ?? []);
          setReviewCounts(json.data.counts ?? {});
        }
      } else {
        const qs = new URLSearchParams({
          status: supportStatusFilter,
          topic: supportTopicFilter,
        });
        if (search.trim()) qs.set("search", search.trim());
        const res = await fetch(`/api/admin/support?${qs.toString()}`, { cache: "no-store" });
        const json = await res.json();
        if (res.ok && json.ok) {
          setTickets(json.data.tickets ?? []);
        }
      }
    } finally {
      setLoading(false);
    }
  }, [tab, page, search, reviewStatusFilter, supportStatusFilter, supportTopicFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function saveModeration() {
    if (!modReview) return;
    const res = await fetch("/api/admin/reviews", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        reviewId: modReview.id,
        status: modStatus,
        moderationNote: modNote,
        clearReports: modClearReports,
      }),
    });
    if (res.ok) {
      setFeedback("Review moderation status updated.");
      setModReview(null);
      await loadData();
    }
  }

  async function saveTicket() {
    if (!activeTicket) return;
    const res = await fetch("/api/admin/support", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        enquiryId: activeTicket.id,
        status: ticketStatus,
        adminNotes: ticketAdminNotes,
        resolutionNote: ticketResolutionNote,
      }),
    });
    if (res.ok) {
      setFeedback("Support ticket updated.");
      setActiveTicket(null);
      await loadData();
    }
  }

  return (
    <div className="p-6 sm:p-8 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-vx-muted">
            Phase 09 · Customer Retention &amp; Support
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-vx-heading mt-1">
            Customers, Reviews &amp; Support
          </h1>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-vx-muted absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setPage(1);
              setSearch(e.target.value);
            }}
            placeholder="Search name, email, ticket…"
            className="w-full pl-9 pr-3 py-2 rounded-xl bg-vx-surface border border-vx-input-border text-vx-text text-xs font-mono"
          />
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            { id: "customers", label: `Customers (${customerTotals.totalCustomers})`, icon: Users },
            { id: "reviews", label: `Review Moderation (${reviewCounts.ALL ?? reviews.length})`, icon: Star },
            { id: "support", label: `Support Requests (${tickets.length})`, icon: LifeBuoy },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setTab(item.id);
                setFeedback(null);
              }}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border font-mono text-xs uppercase tracking-wider transition-colors ${
                active
                  ? "bg-vx-accent text-vx-accent-ink border-vx-accent font-bold"
                  : "bg-vx-surface border-vx-divider text-vx-muted hover:text-vx-text"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {item.label}
            </button>
          );
        })}
      </div>

      {feedback && (
        <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs font-mono flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" /> {feedback}
        </div>
      )}

      {/* CUSTOMERS TAB */}
      {tab === "customers" && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {[
              { label: "Total Registered Members", value: customerTotals.totalCustomers },
              { label: "Returning Buyers (2+ Orders)", value: customerTotals.returningCustomers },
              { label: "Creator Credit Opt-Ins", value: customerTotals.creatorOptIns },
            ].map((s) => (
              <div key={s.label} className="bg-vx-surface border border-vx-divider rounded-2xl p-4">
                <div className="font-mono text-[10px] uppercase tracking-wider text-vx-muted">
                  {s.label}
                </div>
                <div className="font-display text-2xl font-bold text-vx-heading mt-1">
                  {s.value}
                </div>
              </div>
            ))}
          </div>

          <div className="bg-vx-surface border border-vx-divider rounded-2xl overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-vx-divider font-mono text-[11px] uppercase tracking-wider text-vx-muted">
                  <th className="text-left px-4 py-3">Member</th>
                  <th className="text-left px-4 py-3">Orders</th>
                  <th className="text-left px-4 py-3">Confirmed Paid</th>
                  <th className="text-left px-4 py-3">Designs / Reviews</th>
                  <th className="text-left px-4 py-3">Creator Credit</th>
                  <th className="text-left px-4 py-3">Joined</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-vx-divider">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="text-center py-10 font-mono text-xs text-vx-muted">
                      Loading members…
                    </td>
                  </tr>
                ) : customers.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="text-center py-10 font-mono text-xs text-vx-muted">
                      No registered customer accounts yet.
                    </td>
                  </tr>
                ) : (
                  customers.map((c) => (
                    <tr key={c.customerId} className="hover:bg-vx-surface-elevated">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <MemberAvatar
                            name={c.displayName}
                            avatarUrl={c.avatarUrl}
                            initials={c.initials}
                            size="sm"
                            showVerifiedRing={c.isReturning}
                          />
                          <div>
                            <div className="font-semibold text-vx-heading flex items-center gap-2">
                              {c.displayName}
                              {c.isReturning && (
                                <span className="font-mono text-[9px] uppercase px-1.5 py-0.5 rounded bg-vx-accent text-vx-accent-ink">
                                  Returning
                                </span>
                              )}
                            </div>
                            <div className="font-mono text-[11px] text-vx-muted">{c.email}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-vx-text">
                        {c.totalOrders}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-vx-text">
                        <div>{fmtMoney(c.confirmedPaidMinor)}</div>
                        <div className="text-[10px] text-vx-muted">
                          Gross: {fmtMoney(c.grossOrderValueMinor)}
                        </div>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-vx-muted">
                        {c.savedDesignsCount} designs · {c.reviewsCount} reviews
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-vx-muted">
                        {c.creatorCreditOptIn
                          ? c.creatorHandle
                            ? `@${c.creatorHandle}`
                            : "Opted In"
                          : "Private"}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-vx-muted">
                        {new Date(c.createdAt).toLocaleDateString("en-IN")}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-end gap-2 font-mono text-xs">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                className="px-3 py-1.5 rounded-lg border border-vx-divider disabled:opacity-40"
              >
                Prev
              </button>
              <span className="text-vx-muted">
                Page {page} / {totalPages}
              </span>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="px-3 py-1.5 rounded-lg border border-vx-divider disabled:opacity-40"
              >
                Next
              </button>
            </div>
          )}
        </div>
      )}

      {/* REVIEWS TAB */}
      {tab === "reviews" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            {(["ALL", ...REVIEW_STATUSES] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setReviewStatusFilter(s)}
                className={`px-3 py-1.5 rounded-lg border font-mono text-xs uppercase ${
                  reviewStatusFilter === s
                    ? "bg-vx-accent text-vx-accent-ink border-vx-accent font-bold"
                    : "bg-vx-surface border-vx-divider text-vx-muted"
                }`}
              >
                {s.replace(/_/g, " ")} ({reviewCounts[s] ?? 0})
              </button>
            ))}
          </div>

          <div className="space-y-3">
            {loading ? (
              <p className="font-mono text-xs text-vx-muted py-6">Loading reviews…</p>
            ) : reviews.length === 0 ? (
              <div className="bg-vx-surface border border-vx-divider rounded-2xl p-10 text-center text-sm text-vx-muted">
                No product reviews match this filter.
              </div>
            ) : (
              reviews.map((r) => (
                <div
                  key={r.id}
                  className="bg-vx-surface border border-vx-divider rounded-2xl p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4"
                >
                  <div className="space-y-2 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <MemberAvatar
                        name={r.authorName}
                        avatarUrl={r.authorAvatarUrl}
                        initials={r.authorInitials}
                        size="xs"
                      />
                      <span className="font-semibold text-sm text-vx-heading">
                        {r.authorName}
                      </span>
                      <span className="font-mono text-xs text-vx-muted">
                        on {r.productName}
                      </span>
                      <span className="inline-flex items-center gap-0.5 text-amber-500">
                        <Star className="w-3.5 h-3.5 fill-current" />
                        <span className="font-mono text-xs text-vx-text">{r.rating}</span>
                      </span>
                      {r.verifiedPurchase && (
                        <span className="font-mono text-[10px] uppercase px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                          Verified
                        </span>
                      )}
                      {r.reportCount > 0 && (
                        <span className="inline-flex items-center gap-1 font-mono text-[10px] uppercase px-2 py-0.5 rounded-full bg-red-500/15 text-red-700 dark:text-red-300">
                          <ShieldAlert className="w-3 h-3" /> {r.reportCount} report(s)
                        </span>
                      )}
                    </div>
                    <div className="font-display font-bold text-vx-text">{r.title}</div>
                    <p className="text-sm text-vx-muted">{r.body}</p>
                  </div>

                  <div className="flex flex-col items-end gap-2 shrink-0">
                    <span className="font-mono text-[10px] uppercase px-2.5 py-0.5 rounded-full border border-vx-divider text-vx-heading">
                      {r.status.replace(/_/g, " ")}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setModReview(r);
                        setModStatus(r.status);
                        setModNote(r.moderationNote ?? "");
                        setModClearReports(false);
                      }}
                      className="px-3 py-1.5 rounded-lg border border-vx-input-border font-mono text-xs text-vx-text hover:bg-vx-surface-elevated"
                    >
                      Moderate
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* SUPPORT TAB */}
      {tab === "support" && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <select
              value={supportStatusFilter}
              onChange={(e) => setSupportStatusFilter(e.target.value)}
              className="px-3 py-2 rounded-xl bg-vx-surface border border-vx-input-border text-vx-text font-mono text-xs"
            >
              <option value="ALL">All Statuses</option>
              {ENQUIRY_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {SUPPORT_STATUS_LABELS[s] ?? s}
                </option>
              ))}
            </select>
            <select
              value={supportTopicFilter}
              onChange={(e) => setSupportTopicFilter(e.target.value)}
              className="px-3 py-2 rounded-xl bg-vx-surface border border-vx-input-border text-vx-text font-mono text-xs"
            >
              <option value="ALL">All Topics</option>
              {SUPPORT_TOPICS.map((t) => (
                <option key={t} value={t}>
                  {SUPPORT_TOPIC_LABELS[t]}
                </option>
              ))}
            </select>
          </div>

          <div className="bg-vx-surface border border-vx-divider rounded-2xl overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-vx-divider font-mono text-[11px] uppercase tracking-wider text-vx-muted">
                  <th className="text-left px-4 py-3">Ticket</th>
                  <th className="text-left px-4 py-3">Customer</th>
                  <th className="text-left px-4 py-3">Topic / Ref</th>
                  <th className="text-left px-4 py-3">Status</th>
                  <th className="text-left px-4 py-3">Date</th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-vx-divider">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="text-center py-10 font-mono text-xs text-vx-muted">
                      Loading support requests…
                    </td>
                  </tr>
                ) : tickets.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="text-center py-10 font-mono text-xs text-vx-muted">
                      No support requests found.
                    </td>
                  </tr>
                ) : (
                  tickets.map((t) => (
                    <tr key={t.id} className="hover:bg-vx-surface-elevated">
                      <td className="px-4 py-3 font-mono text-xs font-bold text-vx-heading">
                        {t.ticketCode}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-vx-text">{t.name}</div>
                        <div className="font-mono text-[11px] text-vx-muted">
                          {t.email} · {t.phone}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-vx-muted">
                        <div>{SUPPORT_TOPIC_LABELS[t.topic] ?? t.topic}</div>
                        {t.orderReference && (
                          <div className="font-mono text-[10px]">Ref: {t.orderReference}</div>
                        )}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-vx-heading">
                        {SUPPORT_STATUS_LABELS[t.status] ?? t.status}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-vx-muted">
                        {new Date(t.createdAt).toLocaleDateString("en-IN")}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            setActiveTicket(t);
                            setTicketStatus(t.status);
                            setTicketAdminNotes(t.adminNotes ?? "");
                            setTicketResolutionNote(t.resolutionNote ?? "");
                          }}
                          className="font-mono text-xs text-vx-heading font-bold hover:underline"
                        >
                          Manage →
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Review Moderation Modal */}
      {modReview && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
          onClick={() => setModReview(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-vx-surface border border-vx-divider rounded-2xl p-6 max-w-lg w-full space-y-4"
          >
            <h2 className="font-display text-lg font-bold text-vx-heading">
              Moderate Review by {modReview.authorName}
            </h2>
            <p className="text-sm text-vx-muted bg-vx-bg p-3 rounded-xl border border-vx-divider">
              {modReview.body}
            </p>
            <div className="space-y-1">
              <label className="block font-mono text-[11px] uppercase text-vx-muted">
                Status
              </label>
              <select
                value={modStatus}
                onChange={(e) => setModStatus(e.target.value as ReviewStatus)}
                className="w-full px-3 py-2 rounded-xl bg-vx-bg border border-vx-input-border text-vx-text text-sm"
              >
                {REVIEW_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s.replace(/_/g, " ")}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="block font-mono text-[11px] uppercase text-vx-muted">
                Moderation Note (Internal)
              </label>
              <textarea
                rows={2}
                value={modNote}
                onChange={(e) => setModNote(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-vx-bg border border-vx-input-border text-vx-text text-sm resize-none"
              />
            </div>
            {modReview.reportCount > 0 && (
              <label className="flex items-center gap-2 text-xs font-mono text-vx-text">
                <input
                  type="checkbox"
                  checked={modClearReports}
                  onChange={(e) => setModClearReports(e.target.checked)}
                />
                Clear {modReview.reportCount} report flag(s)
              </label>
            )}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setModReview(null)}
                className="px-4 py-2 rounded-xl border border-vx-divider font-mono text-xs text-vx-muted"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={saveModeration}
                className="px-5 py-2 rounded-xl bg-vx-accent text-vx-accent-ink font-mono text-xs font-bold uppercase"
              >
                Save Moderation
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Support Ticket Modal */}
      {activeTicket && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
          onClick={() => setActiveTicket(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-vx-surface border border-vx-divider rounded-2xl p-6 max-w-lg w-full max-h-[85vh] overflow-y-auto space-y-4"
          >
            <div>
              <div className="font-mono text-xs text-vx-heading font-bold">
                {activeTicket.ticketCode} · {SUPPORT_TOPIC_LABELS[activeTicket.topic]}
              </div>
              <h2 className="font-display text-lg font-bold text-vx-text mt-0.5">
                {activeTicket.name}
              </h2>
              <p className="font-mono text-xs text-vx-muted">
                {activeTicket.email} · {activeTicket.phone}
              </p>
            </div>
            <div className="bg-vx-bg border border-vx-divider rounded-xl p-3 text-sm text-vx-text whitespace-pre-line">
              {activeTicket.message}
            </div>
            <div className="space-y-1">
              <label className="block font-mono text-[11px] uppercase text-vx-muted">
                Status
              </label>
              <select
                value={ticketStatus}
                onChange={(e) =>
                  setTicketStatus(e.target.value as "NEW" | "IN_REVIEW" | "QUOTED" | "CLOSED")
                }
                className="w-full px-3 py-2 rounded-xl bg-vx-bg border border-vx-input-border text-vx-text text-sm"
              >
                {ENQUIRY_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {SUPPORT_STATUS_LABELS[s] ?? s}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="block font-mono text-[11px] uppercase text-vx-muted">
                Customer-Visible Studio Update
              </label>
              <textarea
                rows={2}
                value={ticketResolutionNote}
                onChange={(e) => setTicketResolutionNote(e.target.value)}
                placeholder="Shown on the customer's My Account → Support page."
                className="w-full px-3 py-2 rounded-xl bg-vx-bg border border-vx-input-border text-vx-text text-sm resize-none"
              />
            </div>
            <div className="space-y-1">
              <label className="block font-mono text-[11px] uppercase text-vx-muted">
                Internal Admin Notes
              </label>
              <textarea
                rows={2}
                value={ticketAdminNotes}
                onChange={(e) => setTicketAdminNotes(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-vx-bg border border-vx-input-border text-vx-text text-sm resize-none"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setActiveTicket(null)}
                className="px-4 py-2 rounded-xl border border-vx-divider font-mono text-xs text-vx-muted"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={saveTicket}
                className="px-5 py-2 rounded-xl bg-vx-accent text-vx-accent-ink font-mono text-xs font-bold uppercase"
              >
                Save Update
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
