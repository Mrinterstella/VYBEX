"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Calculator,
  Plus,
  RefreshCw,
  Save,
  Trash2,
  X,
} from "lucide-react";
import type { BulkQuoteBreakdown, BulkVolumeTier } from "@/lib/bulk-quote";
import { CUSTOM_BULK_MIN_SHIRTS, ENQUIRY_STATUSES } from "@/lib/constants";
import { formatMoney } from "@/lib/pricing";

interface AdminQuoteRow {
  id: string;
  reference: string;
  name: string;
  email: string;
  phone: string;
  companyName: string;
  estimatedQty: number | null;
  status: string;
  adminNotes: string;
  message: string;
  createdAt: string;
  breakdown: BulkQuoteBreakdown | null;
  availability?: {
    overallStatus: string;
    note: string;
    lines: Array<{
      color: string;
      fit: string;
      size: string;
      requestedQty: number;
      status: string;
      availableQty?: number;
    }>;
  } | null;
}

interface PricingSummary {
  baseBlankPriceMinor: number;
  oversizedDeltaMinor: number;
  dualSidePrintFeeMinor: number;
  shippingFlatMinor: number;
  freeShippingThresholdMinor: number;
  currencyCode: string;
  currencySymbol: string;
  rollWidthConfigured: boolean;
  rollWidthCm: number | null;
  pricingIsPlaceholder: boolean;
}

export default function AdminQuotesPage() {
  const [quotes, setQuotes] = useState<AdminQuoteRow[]>([]);
  const [tiers, setTiers] = useState<BulkVolumeTier[]>([]);
  const [pricing, setPricing] = useState<PricingSummary | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [savingTiers, setSavingTiers] = useState(false);

  const [selectedQuote, setSelectedQuote] = useState<AdminQuoteRow | null>(null);
  const [draftStatus, setDraftStatus] = useState("NEW");
  const [draftNotes, setDraftNotes] = useState("");
  const [savingQuote, setSavingQuote] = useState(false);

  const loadQuotes = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = statusFilter !== "ALL" ? `?status=${encodeURIComponent(statusFilter)}` : "";
      const res = await fetch(`/api/admin/quotes${qs}`, { cache: "no-store" });
      const json = await res.json();
      if (!json?.ok) {
        setError(json?.error || "Failed to load bulk quotes.");
      } else {
        setQuotes(json.data.quotes ?? []);
        setTiers(json.data.tiers ?? []);
        setPricing(json.data.pricingSummary ?? null);
      }
    } catch {
      setError("Network error while loading bulk quotes.");
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    loadQuotes();
  }, [loadQuotes]);

  const money = useCallback(
    (minor: number) =>
      formatMoney(
        minor,
        pricing?.currencySymbol ?? "₹",
        pricing?.currencyCode ?? "INR"
      ),
    [pricing]
  );

  const metrics = useMemo(() => {
    const total = quotes.length;
    const newCount = quotes.filter((q) => q.status === "NEW").length;
    const quotedCount = quotes.filter((q) => q.status === "QUOTED").length;
    const totalShirts = quotes.reduce(
      (sum, q) => sum + (q.breakdown?.totalShirts ?? q.estimatedQty ?? 0),
      0
    );
    return { total, newCount, quotedCount, totalShirts };
  }, [quotes]);

  function updateTier(index: number, patch: Partial<BulkVolumeTier>) {
    setTiers((prev) =>
      prev.map((tier, idx) => (idx === index ? { ...tier, ...patch } : tier))
    );
  }

  function addTier() {
    const last = tiers[tiers.length - 1];
    const nextMin = last ? (last.maxQty ?? last.minQty + 50) + 1 : CUSTOM_BULK_MIN_SHIRTS;
    setTiers((prev) => [
      ...prev,
      {
        minQty: Math.max(CUSTOM_BULK_MIN_SHIRTS, nextMin),
        maxQty: null,
        discountPercent: Math.min(60, (last?.discountPercent ?? 0) + 5),
        label: `Tier ${nextMin}+`,
      },
    ]);
  }

  function removeTier(index: number) {
    if (tiers.length <= 1) return;
    setTiers((prev) => prev.filter((_, idx) => idx !== index));
  }

  async function handleSaveTiers() {
    setSavingTiers(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/admin/quotes", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tiers }),
      });
      const json = await res.json();
      if (!json?.ok) {
        setError(json?.error || "Could not save volume tiers.");
      } else {
        setTiers(json.data.tiers);
        setNotice("Volume discount tiers saved and live on the calculator.");
      }
    } catch {
      setError("Network error while saving tiers.");
    } finally {
      setSavingTiers(false);
    }
  }

  function openQuote(q: AdminQuoteRow) {
    setSelectedQuote(q);
    setDraftStatus(q.status);
    setDraftNotes(q.adminNotes || "");
  }

  async function handleSaveQuote() {
    if (!selectedQuote) return;
    setSavingQuote(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/admin/quotes", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          enquiryId: selectedQuote.id,
          status: draftStatus,
          adminNotes: draftNotes,
        }),
      });
      const json = await res.json();
      if (!json?.ok) {
        setError(json?.error || "Could not update quote.");
      } else {
        setNotice(`Updated ${selectedQuote.reference} to ${draftStatus}.`);
        setSelectedQuote(null);
        await loadQuotes();
      }
    } catch {
      setError("Network error while updating quote.");
    } finally {
      setSavingQuote(false);
    }
  }

  return (
    <div className="p-6 lg:p-8 space-y-6 text-vx-text">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-vx-divider pb-5">
        <div>
          <div className="inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.2em] text-vx-muted">
            <Calculator className="w-3.5 h-3.5" /> Phase 06 · Pricing Engine
          </div>
          <h1 className="font-display text-3xl font-bold text-vx-heading mt-1">
            Smart Bulk Quotes
          </h1>
          <p className="text-sm text-vx-muted mt-1">
            Manage volume discount tiers (minimum {CUSTOM_BULK_MIN_SHIRTS} mixed shirts) and review customer quotes.
          </p>
        </div>
        <button
          type="button"
          onClick={loadQuotes}
          className="inline-flex items-center gap-2 px-4 py-2 border border-vx-input-border bg-vx-surface-elevated text-vx-heading font-mono text-xs uppercase tracking-wider hover:bg-vx-accent hover:text-vx-accent-ink transition-colors"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      {error && (
        <div className="p-3 border border-red-500/60 bg-vx-surface text-red-700 dark:text-red-300 text-sm">
          {error}
        </div>
      )}
      {notice && (
        <div className="p-3 border border-vx-accent bg-vx-surface-elevated text-vx-heading text-sm font-mono">
          {notice}
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: "Total Bulk Quotes", value: metrics.total },
          { label: "Awaiting Review", value: metrics.newCount },
          { label: "Quoted", value: metrics.quotedCount },
          { label: "Total Shirts Quoted", value: metrics.totalShirts },
        ].map((card) => (
          <div
            key={card.label}
            className="border border-vx-divider bg-vx-surface p-4"
          >
            <div className="font-mono text-[10px] uppercase tracking-wider text-vx-muted">
              {card.label}
            </div>
            <div className="font-display text-3xl font-bold text-vx-heading mt-1">
              {card.value}
            </div>
          </div>
        ))}
      </div>

      {/* Pricing Summary & Editable Tiers */}
      <div className="border border-vx-divider bg-vx-surface p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-bold text-vx-heading">
              Volume Discount Tiers
            </h2>
            {pricing && (
              <p className="text-xs text-vx-muted font-mono mt-1">
                Base Blank: {money(pricing.baseBlankPriceMinor)} · Oversized: +{money(pricing.oversizedDeltaMinor)} · Dual-side: +{money(pricing.dualSidePrintFeeMinor)} ·{" "}
                {pricing.rollWidthConfigured
                  ? `Roll width: ${pricing.rollWidthCm} cm`
                  : "Roll width: unconfigured (no fallback applied)"}
              </p>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={addTier}
              className="inline-flex items-center gap-1.5 px-3 py-2 border border-vx-input-border bg-vx-surface-elevated text-vx-heading font-mono text-xs uppercase tracking-wider hover:bg-vx-surface transition-colors"
            >
              <Plus className="w-3.5 h-3.5" /> Add Tier
            </button>
            <button
              type="button"
              onClick={handleSaveTiers}
              disabled={savingTiers}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-vx-accent text-vx-accent-ink font-mono text-xs uppercase tracking-wider font-bold hover:opacity-90 disabled:opacity-50 transition-opacity"
            >
              <Save className="w-3.5 h-3.5" />
              {savingTiers ? "Saving…" : "Save Tiers"}
            </button>
          </div>
        </div>

        <div className="overflow-x-auto border border-vx-divider">
          <table className="w-full text-left text-xs">
            <thead className="bg-vx-surface-elevated border-b border-vx-divider font-mono uppercase text-[10px] tracking-wider text-vx-muted">
              <tr>
                <th className="px-3 py-2.5">Label</th>
                <th className="px-3 py-2.5">Min Qty (≥{CUSTOM_BULK_MIN_SHIRTS})</th>
                <th className="px-3 py-2.5">Max Qty (blank = ∞)</th>
                <th className="px-3 py-2.5">Discount %</th>
                <th className="px-3 py-2.5 text-right">Remove</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-vx-divider">
              {tiers.map((tier, idx) => (
                <tr key={idx}>
                  <td className="px-3 py-2">
                    <input
                      type="text"
                      value={tier.label}
                      onChange={(e) => updateTier(idx, { label: e.target.value })}
                      className="w-full min-w-[160px] border border-vx-input-border bg-vx-surface-elevated px-2.5 py-1.5 text-vx-text"
                    />
                  </td>
                  <td className="px-3 py-2">
                    <input
                      type="number"
                      min={CUSTOM_BULK_MIN_SHIRTS}
                      value={tier.minQty}
                      onChange={(e) =>
                        updateTier(idx, {
                          minQty: Math.max(CUSTOM_BULK_MIN_SHIRTS, Number(e.target.value) || CUSTOM_BULK_MIN_SHIRTS),
                        })
                      }
                      className="w-24 border border-vx-input-border bg-vx-surface-elevated px-2.5 py-1.5 font-mono text-vx-text"
                    />
                  </td>
                  <td className="px-3 py-2">
                    <input
                      type="number"
                      min={tier.minQty}
                      placeholder="No max"
                      value={tier.maxQty ?? ""}
                      onChange={(e) =>
                        updateTier(idx, {
                          maxQty: e.target.value === "" ? null : Number(e.target.value),
                        })
                      }
                      className="w-28 border border-vx-input-border bg-vx-surface-elevated px-2.5 py-1.5 font-mono text-vx-text"
                    />
                  </td>
                  <td className="px-3 py-2">
                    <input
                      type="number"
                      min={0}
                      max={60}
                      step={0.5}
                      value={tier.discountPercent}
                      onChange={(e) =>
                        updateTier(idx, {
                          discountPercent: Math.max(0, Math.min(60, Number(e.target.value) || 0)),
                        })
                      }
                      className="w-24 border border-vx-input-border bg-vx-surface-elevated px-2.5 py-1.5 font-mono text-vx-text"
                    />
                  </td>
                  <td className="px-3 py-2 text-right">
                    <button
                      type="button"
                      disabled={tiers.length <= 1}
                      onClick={() => removeTier(idx)}
                      aria-label={`Remove tier ${tier.label}`}
                      className="p-1.5 text-vx-muted hover:text-red-600 disabled:opacity-30"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Submitted Quotes Table */}
      <div className="border border-vx-divider bg-vx-surface p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <h2 className="font-display text-xl font-bold text-vx-heading">
            Submitted Bulk Quotes
          </h2>
          <div className="flex flex-wrap gap-1.5">
            {["ALL", ...ENQUIRY_STATUSES].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1 font-mono text-[10px] uppercase tracking-wider border transition-colors ${
                  statusFilter === st
                    ? "bg-vx-accent text-vx-accent-ink border-vx-accent font-bold"
                    : "bg-vx-surface-elevated text-vx-muted border-vx-input-border hover:text-vx-text"
                }`}
              >
                {st.replace(/_/g, " ")}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="py-10 text-center font-mono text-xs uppercase tracking-widest text-vx-muted">
            Loading quotes…
          </div>
        ) : quotes.length === 0 ? (
          <div className="py-10 text-center text-sm text-vx-muted border border-dashed border-vx-divider">
            No bulk quotes found for this filter.
          </div>
        ) : (
          <div className="overflow-x-auto border border-vx-divider">
            <table className="w-full text-left text-xs">
              <thead className="bg-vx-surface-elevated border-b border-vx-divider font-mono uppercase text-[10px] tracking-wider text-vx-muted">
                <tr>
                  <th className="px-3 py-2.5">Ref</th>
                  <th className="px-3 py-2.5">Customer</th>
                  <th className="px-3 py-2.5">Qty</th>
                  <th className="px-3 py-2.5">Est. Total</th>
                  <th className="px-3 py-2.5">Stock</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-3 py-2.5">Created</th>
                  <th className="px-3 py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-vx-divider">
                {quotes.map((q) => (
                  <tr key={q.id} className="hover:bg-vx-surface-elevated/60">
                    <td className="px-3 py-3 font-mono font-semibold text-vx-heading">
                      {q.reference}
                    </td>
                    <td className="px-3 py-3">
                      <div className="font-medium text-vx-text">{q.name}</div>
                      <div className="text-[11px] text-vx-muted font-mono">
                        {q.companyName || q.email}
                      </div>
                    </td>
                    <td className="px-3 py-3 font-mono text-vx-text">
                      {q.breakdown?.totalShirts ?? q.estimatedQty ?? "—"}
                    </td>
                    <td className="px-3 py-3 font-mono text-vx-heading">
                      {q.breakdown ? money(q.breakdown.estimatedTotalMinor) : "Manual"}
                    </td>
                    <td className="px-3 py-3">
                      <span className="px-2 py-0.5 border border-vx-input-border bg-vx-surface-elevated font-mono text-[10px] uppercase text-vx-muted">
                        {q.availability?.overallStatus ?? "UNCHECKED"}
                      </span>
                    </td>
                    <td className="px-3 py-3">
                      <span className="px-2 py-0.5 border border-vx-input-border bg-vx-surface-elevated font-mono text-[10px] uppercase text-vx-heading">
                        {q.status.replace(/_/g, " ")}
                      </span>
                    </td>
                    <td className="px-3 py-3 font-mono text-[11px] text-vx-muted whitespace-nowrap">
                      {new Date(q.createdAt).toLocaleDateString()}
                    </td>
                    <td className="px-3 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => openQuote(q)}
                        className="px-3 py-1 border border-vx-input-border bg-vx-surface-elevated font-mono text-[10px] uppercase tracking-wider text-vx-heading hover:bg-vx-accent hover:text-vx-accent-ink transition-colors"
                      >
                        Manage
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Quote Detail Modal */}
      {selectedQuote && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Manage quote ${selectedQuote.reference}`}
          className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4"
        >
          <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto border border-vx-divider bg-vx-surface p-6 space-y-5 text-vx-text">
            <div className="flex items-start justify-between gap-4 border-b border-vx-divider pb-3">
              <div>
                <div className="font-mono text-[10px] uppercase tracking-wider text-vx-muted">
                  Bulk Quote Details
                </div>
                <h3 className="font-display text-2xl font-bold text-vx-heading">
                  {selectedQuote.reference}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedQuote(null)}
                aria-label="Close quote modal"
                className="p-1.5 border border-vx-input-border text-vx-muted hover:text-vx-heading"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="border border-vx-divider bg-vx-surface-elevated p-3 space-y-1">
                <div className="font-mono text-[10px] uppercase text-vx-muted">Contact</div>
                <div className="font-semibold text-vx-heading">{selectedQuote.name}</div>
                <div className="font-mono text-vx-text">{selectedQuote.phone}</div>
                <div className="font-mono text-vx-muted">{selectedQuote.email}</div>
                {selectedQuote.companyName && (
                  <div className="text-vx-muted">{selectedQuote.companyName}</div>
                )}
              </div>
              {selectedQuote.breakdown && (
                <div className="border border-vx-divider bg-vx-surface-elevated p-3 space-y-1 font-mono">
                  <div className="text-[10px] uppercase text-vx-muted">Calculated Estimate</div>
                  <div className="text-lg font-bold text-vx-heading">
                    {money(selectedQuote.breakdown.estimatedTotalMinor)}
                  </div>
                  <div className="text-vx-text">
                    {selectedQuote.breakdown.totalShirts} shirts · {selectedQuote.breakdown.discountPercent}% off
                  </div>
                  <div className="text-vx-muted">
                    {selectedQuote.breakdown.estimatedRollMeters !== null
                      ? `Est. DTF roll: ${selectedQuote.breakdown.estimatedRollMeters.toFixed(2)} m`
                      : "DTF roll: unconfigured"}
                  </div>
                </div>
              )}
            </div>

            <div className="border border-vx-divider bg-vx-surface-elevated p-3">
              <div className="font-mono text-[10px] uppercase text-vx-muted mb-1">
                Customer Summary
              </div>
              <pre className="whitespace-pre-wrap font-mono text-[11px] text-vx-text">
                {selectedQuote.message}
              </pre>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="space-y-1">
                <span className="block font-mono text-[10px] uppercase text-vx-muted">Status</span>
                <select
                  value={draftStatus}
                  onChange={(e) => setDraftStatus(e.target.value)}
                  className="w-full border border-vx-input-border bg-vx-surface-elevated px-3 py-2 text-xs text-vx-text"
                >
                  {ENQUIRY_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st.replace(/_/g, " ")}
                    </option>
                  ))}
                </select>
              </label>
              <label className="sm:col-span-2 space-y-1">
                <span className="block font-mono text-[10px] uppercase text-vx-muted">
                  Admin Notes
                </span>
                <textarea
                  rows={2}
                  value={draftNotes}
                  onChange={(e) => setDraftNotes(e.target.value)}
                  className="w-full border border-vx-input-border bg-vx-surface-elevated px-3 py-2 text-xs text-vx-text"
                  placeholder="Artwork feedback, agreed pricing, delivery target..."
                />
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-vx-divider">
              <button
                type="button"
                onClick={() => setSelectedQuote(null)}
                className="px-4 py-2 border border-vx-input-border font-mono text-xs uppercase tracking-wider text-vx-muted hover:text-vx-text"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveQuote}
                disabled={savingQuote}
                className="px-4 py-2 bg-vx-accent text-vx-accent-ink font-mono text-xs uppercase tracking-wider font-bold disabled:opacity-50"
              >
                {savingQuote ? "Saving…" : "Save Changes"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
