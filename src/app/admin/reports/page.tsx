"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  BarChart3,
  Boxes,
  Download,
  Info,
  Package,
  Printer,
  RefreshCw,
  Search,
  ShieldCheck,
  TrendingDown,
  TrendingUp,
  Users,
  Wallet,
} from "lucide-react";
import {
  BI_GRANULARITIES,
  BI_RANGE_PRESETS,
  type BiGranularity,
  type BiRangePreset,
  type BiReport,
} from "@/lib/analytics";
import { formatMoney } from "@/lib/pricing";
import {
  HorizontalDistribution,
  RevenueTrendChart,
} from "@/components/admin/analytics/BiCharts";

type BiTab =
  | "overview"
  | "financial"
  | "products"
  | "customers"
  | "operations"
  | "exports";

function DeltaBadge({ pct }: { pct: number | null }) {
  if (pct === null) {
    return (
      <span className="font-mono text-[10px] text-vx-muted">No prior baseline</span>
    );
  }
  const positive = pct >= 0;
  return (
    <span
      className={`inline-flex items-center gap-1 font-mono text-[10px] font-bold ${
        positive
          ? "text-emerald-700 dark:text-emerald-300"
          : "text-red-700 dark:text-red-300"
      }`}
    >
      {positive ? (
        <TrendingUp className="w-3 h-3" />
      ) : (
        <TrendingDown className="w-3 h-3" />
      )}
      {positive ? "+" : ""}
      {pct}% vs prior
    </span>
  );
}

const RANGE_LABELS: Record<BiRangePreset, string> = {
  "7d": "7 Days",
  "30d": "30 Days",
  "90d": "90 Days",
  "365d": "1 Year",
  all: "All Time",
  custom: "Custom",
};

export default function AdminReportsPage() {
  const [tab, setTab] = useState<BiTab>("overview");
  const [range, setRange] = useState<BiRangePreset>("30d");
  const [granularity, setGranularity] = useState<BiGranularity | "">("");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");
  const [search, setSearch] = useState("");

  const [report, setReport] = useState<BiReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const buildQuery = useCallback(
    (extra?: Record<string, string>) => {
      const qs = new URLSearchParams({ range });
      if (granularity) qs.set("granularity", granularity);
      if (range === "custom" && customFrom) qs.set("from", customFrom);
      if (range === "custom" && customTo) qs.set("to", customTo);
      if (search.trim()) qs.set("search", search.trim());
      if (extra) {
        for (const [k, v] of Object.entries(extra)) qs.set(k, v);
      }
      return qs.toString();
    },
    [range, granularity, customFrom, customTo, search]
  );

  const loadReport = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/analytics?${buildQuery()}`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (!res.ok || !json?.ok || !json.data?.report) {
        setError(json?.error || "Failed to load Business Intelligence report.");
      } else {
        setReport(json.data.report as BiReport);
      }
    } catch {
      setError("Network error while loading analytics.");
    } finally {
      setLoading(false);
    }
  }, [buildQuery]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  async function handleExport(exportType: string, filename: string) {
    setError(null);
    try {
      const res = await fetch(
        `/api/admin/analytics?${buildQuery({ export: exportType })}`,
        { cache: "no-store" }
      );
      if (!res.ok) {
        setError("Export failed. Verify your admin session and try again.");
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch {
      setError("Network error while exporting CSV.");
    }
  }

  const money = (minor: number | null) =>
    minor === null
      ? "N/A"
      : formatMoney(
          minor,
          report?.currencySymbol ?? "₹",
          report?.currencyCode ?? "INR"
        );

  const tabs: Array<{ id: BiTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: "overview", label: "Overview", icon: BarChart3 },
    { id: "financial", label: "Financial", icon: Wallet },
    { id: "products", label: "Products", icon: Package },
    { id: "customers", label: "Customers & Bulk", icon: Users },
    { id: "operations", label: "Production & Stock", icon: Printer },
    { id: "exports", label: "Exports & Definitions", icon: Download },
  ];

  return (
    <div className="p-5 sm:p-6 lg:p-8 space-y-6 text-vx-text max-w-[1600px] mx-auto">
      {/* Header */}
      <header className="flex flex-col xl:flex-row xl:items-end xl:justify-between gap-4 border-b border-vx-divider pb-5">
        <div>
          <div className="inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.22em] text-vx-muted">
            <BarChart3 className="w-3.5 h-3.5" /> Phase 08 · Business Intelligence Centre
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-vx-heading mt-1">
            Business Intelligence
          </h1>
          <p className="text-sm text-vx-muted mt-1 max-w-2xl">
            Verified order, financial, product, customer, bulk quote, production, and inventory analytics built strictly from real studio records.
          </p>
        </div>

        {/* Global Filters */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap border border-vx-input-border bg-vx-surface-elevated">
            {BI_RANGE_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setRange(preset)}
                className={`px-2.5 py-2 font-mono text-[10px] uppercase tracking-wider transition-colors ${
                  range === preset
                    ? "bg-vx-accent text-vx-accent-ink font-bold"
                    : "text-vx-muted hover:text-vx-heading"
                }`}
              >
                {RANGE_LABELS[preset]}
              </button>
            ))}
          </div>

          <select
            aria-label="Chart granularity"
            value={granularity}
            onChange={(e) => setGranularity(e.target.value as BiGranularity | "")}
            className="border border-vx-input-border bg-vx-surface-elevated px-2.5 py-2 font-mono text-[10px] uppercase text-vx-text"
          >
            <option value="">Auto Bucket</option>
            {BI_GRANULARITIES.map((g) => (
              <option key={g} value={g}>
                By {g}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={loadReport}
            aria-label="Refresh analytics"
            className="p-2 border border-vx-input-border bg-vx-surface-elevated text-vx-heading hover:bg-vx-surface"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </header>

      {/* Custom Date Row */}
      {range === "custom" && (
        <div className="flex flex-wrap items-center gap-3 border border-vx-divider bg-vx-surface p-3.5 text-xs font-mono">
          <label className="flex items-center gap-2">
            <span className="text-vx-muted uppercase">From</span>
            <input
              type="date"
              value={customFrom}
              onChange={(e) => setCustomFrom(e.target.value)}
              className="border border-vx-input-border bg-vx-surface-elevated px-2.5 py-1.5 text-vx-text"
            />
          </label>
          <label className="flex items-center gap-2">
            <span className="text-vx-muted uppercase">To</span>
            <input
              type="date"
              value={customTo}
              onChange={(e) => setCustomTo(e.target.value)}
              className="border border-vx-input-border bg-vx-surface-elevated px-2.5 py-1.5 text-vx-text"
            />
          </label>
          <button
            type="button"
            onClick={loadReport}
            className="px-3.5 py-1.5 bg-vx-accent text-vx-accent-ink uppercase font-bold"
          >
            Apply Dates
          </button>
        </div>
      )}

      {/* Tabs */}
      <div
        role="tablist"
        aria-label="Business intelligence sections"
        className="flex gap-1 border-b border-vx-divider overflow-x-auto"
      >
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              role="tab"
              type="button"
              aria-selected={active}
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-2 px-4 py-3 font-mono text-[11px] uppercase tracking-wider whitespace-nowrap border-b-2 transition-colors ${
                active
                  ? "border-vx-accent text-vx-heading font-bold bg-vx-surface-elevated"
                  : "border-transparent text-vx-muted hover:text-vx-text hover:bg-vx-surface-elevated/60"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {error && (
        <div
          role="alert"
          className="border border-red-500/60 bg-vx-surface-elevated px-4 py-3 text-sm text-red-700 dark:text-red-300"
        >
          {error}
        </div>
      )}

      {loading && !report ? (
        <div className="py-16 text-center font-mono text-xs uppercase tracking-widest text-vx-muted">
          Computing analytics from studio records…
        </div>
      ) : (
        report && (
          <>
            {/* Financial honesty banner */}
            <div className="border border-vx-divider bg-vx-surface-elevated px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 text-vx-text">
                <ShieldCheck className="w-4 h-4 text-vx-heading shrink-0" />
                <span>{report.financial.note}</span>
              </div>
              <span className="font-mono text-[10px] uppercase text-vx-muted">
                Range: {report.range.label}
              </span>
            </div>

            {/* TAB 1: OVERVIEW */}
            {tab === "overview" && (
              <div className="space-y-6">
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="border border-vx-divider bg-vx-surface p-5 space-y-1.5">
                    <div className="font-mono text-[10px] uppercase tracking-wider text-vx-muted">
                      Confirmed Paid Revenue
                    </div>
                    <div className="font-display text-3xl font-bold text-vx-heading">
                      {money(report.financial.confirmedPaidRevenueMinor)}
                    </div>
                    <DeltaBadge pct={report.orders.delta.confirmedPaidDeltaPct} />
                  </div>
                  <div className="border border-vx-divider bg-vx-surface p-5 space-y-1.5">
                    <div className="font-mono text-[10px] uppercase tracking-wider text-vx-muted">
                      Gross Order Value
                    </div>
                    <div className="font-display text-3xl font-bold text-vx-heading">
                      {money(report.financial.grossOrderValueMinor)}
                    </div>
                    <DeltaBadge pct={report.orders.delta.grossValueDeltaPct} />
                  </div>
                  <div className="border border-vx-divider bg-vx-surface p-5 space-y-1.5">
                    <div className="font-mono text-[10px] uppercase tracking-wider text-vx-muted">
                      Active Orders
                    </div>
                    <div className="font-display text-3xl font-bold text-vx-heading">
                      {report.orders.activeNonCancelled}
                    </div>
                    <div className="font-mono text-[10px] text-vx-muted">
                      {report.orders.totalUnitsSold} units · {report.orders.cancelled} cancelled excluded
                    </div>
                  </div>
                  <div className="border border-vx-divider bg-vx-surface p-5 space-y-1.5">
                    <div className="font-mono text-[10px] uppercase tracking-wider text-vx-muted">
                      Average Order Value
                    </div>
                    <div className="font-display text-3xl font-bold text-vx-heading">
                      {money(report.financial.averageOrderValueMinor)}
                    </div>
                    <div className="font-mono text-[10px] text-vx-muted">
                      Non-cancelled orders only
                    </div>
                  </div>
                </div>

                <section className="border border-vx-divider bg-vx-surface p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-vx-divider pb-2.5">
                    <h2 className="font-display text-lg font-bold text-vx-heading">
                      Order Value vs. Confirmed Paid Trend
                    </h2>
                    <span className="font-mono text-[10px] uppercase text-vx-muted">
                      Grouped by {report.range.granularity}
                    </span>
                  </div>
                  <RevenueTrendChart
                    buckets={report.timeSeries}
                    currencySymbol={report.currencySymbol}
                    currencyCode={report.currencyCode}
                  />
                </section>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                  <HorizontalDistribution title="Orders by Status" data={report.orders.statusCounts} />
                  <HorizontalDistribution title="Units by Colour" data={report.breakdowns.byColor} unitSuffix="pcs" />
                  <HorizontalDistribution title="Units by Fit" data={report.breakdowns.byFit} unitSuffix="pcs" />
                  <HorizontalDistribution title="Units by Size" data={report.breakdowns.bySize} unitSuffix="pcs" />
                </div>
              </div>
            )}

            {/* TAB 2: FINANCIAL */}
            {tab === "financial" && (
              <div className="space-y-6">
                {report.financial.costsArePlaceholder && (
                  <div className="border border-amber-500/60 bg-vx-surface-elevated px-4 py-3 text-xs font-mono text-vx-text">
                    Cost Estimate Notice: Blank garment &amp; DTF per-cm² rates are currently placeholder values configured in{" "}
                    <Link href="/admin/settings" className="underline text-vx-heading font-bold">
                      Admin Settings
                    </Link>
                    .
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {[
                    {
                      label: "Confirmed Paid Revenue",
                      value: money(report.financial.confirmedPaidRevenueMinor),
                      sub: `${report.orders.paymentCounts.PAID ?? 0} paid order(s) verified via WhatsApp`,
                    },
                    {
                      label: "Pending Confirmation",
                      value: money(report.financial.pendingConfirmationMinor),
                      sub: `${report.orders.paymentCounts.PENDING_CONFIRMATION ?? 0} awaiting final verification`,
                    },
                    {
                      label: "Outstanding Unpaid",
                      value: money(report.financial.outstandingUnpaidMinor),
                      sub: `${report.orders.paymentCounts.UNPAID ?? 0} open unpaid enquiry/order(s)`,
                    },
                    {
                      label: "Cancelled Order Value",
                      value: money(report.financial.cancelledOrderValueMinor),
                      sub: `${report.orders.cancelled} excluded from revenue & AOV`,
                    },
                    {
                      label: "Est. Production Cost",
                      value: money(report.financial.estimatedProductionCostMinor),
                      sub: `${report.financial.totalPrintAreaSqCm} cm² print area (estimate)`,
                    },
                    {
                      label: "Est. Gross Margin",
                      value: money(report.financial.estimatedGrossMarginMinor),
                      sub: report.financial.costsArePlaceholder
                        ? "Based on placeholder unit costs"
                        : "Based on configured unit costs",
                    },
                  ].map((card) => (
                    <div key={card.label} className="border border-vx-divider bg-vx-surface p-5 space-y-1">
                      <div className="font-mono text-[10px] uppercase tracking-wider text-vx-muted">
                        {card.label}
                      </div>
                      <div className="font-display text-2xl font-bold text-vx-heading">
                        {card.value}
                      </div>
                      <div className="text-xs text-vx-muted">{card.sub}</div>
                    </div>
                  ))}
                </div>

                <div className="border border-vx-divider bg-vx-surface p-5 space-y-3">
                  <h2 className="font-display text-lg font-bold text-vx-heading border-b border-vx-divider pb-2">
                    Top Cities by Order Value
                  </h2>
                  {report.breakdowns.topCities.length === 0 ? (
                    <p className="text-xs text-vx-muted py-6 text-center">No non-cancelled orders in this range.</p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="font-mono text-[10px] uppercase text-vx-muted border-b border-vx-divider">
                          <tr>
                            <th className="py-2">City</th>
                            <th className="py-2 text-right">Orders</th>
                            <th className="py-2 text-right">Order Value</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-vx-divider">
                          {report.breakdowns.topCities.map((c) => (
                            <tr key={c.city}>
                              <td className="py-2.5 font-medium text-vx-text">{c.city}</td>
                              <td className="py-2.5 text-right font-mono">{c.orders}</td>
                              <td className="py-2.5 text-right font-mono font-bold text-vx-heading">
                                {money(c.valueMinor)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB 3: PRODUCTS & POPULARITY */}
            {tab === "products" && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3 border border-vx-divider bg-vx-surface p-4">
                  <div className="relative flex-1 min-w-[220px] max-w-md">
                    <Search className="w-4 h-4 text-vx-muted absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="search"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Filter product or SKU..."
                      aria-label="Filter products or SKUs"
                      className="w-full border border-vx-input-border bg-vx-surface-elevated pl-9 pr-3 py-2 text-xs text-vx-text"
                    />
                  </div>
                  <div className="text-xs font-mono text-vx-muted">
                    Verified customer ratings &amp; reviews are reserved for Phase 09 (none fabricated).
                  </div>
                </div>

                <section className="border border-vx-divider bg-vx-surface overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-vx-surface-elevated border-b border-vx-divider font-mono text-[10px] uppercase text-vx-muted">
                      <tr>
                        <th className="px-4 py-3">Product</th>
                        <th className="px-4 py-3 text-right">Units Sold</th>
                        <th className="px-4 py-3 text-right">Orders</th>
                        <th className="px-4 py-3 text-right">Order Value</th>
                        <th className="px-4 py-3 text-right">Saved Designs</th>
                        <th className="px-4 py-3 text-right">Popularity Index</th>
                        <th className="px-4 py-3 text-right">Ratings (Ph 09)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-vx-divider">
                      {report.products.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="py-10 text-center text-vx-muted">
                            No product sales recorded in this period.
                          </td>
                        </tr>
                      ) : (
                        report.products.map((p) => (
                          <tr key={p.productId}>
                            <td className="px-4 py-3 font-medium text-vx-heading">
                              {p.productName}
                            </td>
                            <td className="px-4 py-3 text-right font-mono font-bold">
                              {p.unitsSold}
                            </td>
                            <td className="px-4 py-3 text-right font-mono">{p.orderCount}</td>
                            <td className="px-4 py-3 text-right font-mono text-vx-heading">
                              {money(p.revenueMinor)}
                            </td>
                            <td className="px-4 py-3 text-right font-mono text-vx-muted">
                              {p.savedDesignCount}
                            </td>
                            <td className="px-4 py-3 text-right font-mono font-bold text-vx-heading">
                              {p.popularityScore}
                            </td>
                            <td className="px-4 py-3 text-right font-mono text-[11px] text-vx-muted">
                              Pending Phase 09
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </section>

                <section className="border border-vx-divider bg-vx-surface p-5 space-y-3">
                  <h2 className="font-display text-lg font-bold text-vx-heading">
                    Top Selling Variants (SKU)
                  </h2>
                  {report.variants.length === 0 ? (
                    <p className="text-xs text-vx-muted py-6 text-center">No variant sales recorded yet.</p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="font-mono text-[10px] uppercase text-vx-muted border-b border-vx-divider">
                          <tr>
                            <th className="py-2 pr-3">SKU</th>
                            <th className="py-2 pr-3">Spec</th>
                            <th className="py-2 pr-3 text-right">Units</th>
                            <th className="py-2 text-right">Value</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-vx-divider">
                          {report.variants.slice(0, 15).map((v) => (
                            <tr key={v.sku}>
                              <td className="py-2.5 pr-3 font-mono font-semibold text-vx-heading">
                                {v.sku}
                              </td>
                              <td className="py-2.5 pr-3 text-vx-muted">
                                {v.colorName} · {v.fitName} · {v.sizeCode}
                              </td>
                              <td className="py-2.5 pr-3 text-right font-mono">{v.unitsSold}</td>
                              <td className="py-2.5 text-right font-mono font-bold text-vx-heading">
                                {money(v.revenueMinor)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
              </div>
            )}

            {/* TAB 4: CUSTOMERS & BULK */}
            {tab === "customers" && (
              <div className="space-y-6">
                <section className="space-y-3">
                  <h2 className="font-display text-xl font-bold text-vx-heading">
                    Customer Performance (Privacy-Safe Aggregates)
                  </h2>
                  <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
                    {[
                      { label: "Unique Buyers", value: report.customers.uniqueBuyers },
                      { label: "New Buyers", value: report.customers.newBuyers },
                      { label: "Returning Buyers", value: report.customers.returningBuyers },
                      {
                        label: "Repeat Rate",
                        value:
                          report.customers.repeatOrderRatePct !== null
                            ? `${report.customers.repeatOrderRatePct}%`
                            : "N/A",
                      },
                      { label: "Saved Designs", value: report.customers.totalSavedDesigns },
                    ].map((k) => (
                      <div key={k.label} className="border border-vx-divider bg-vx-surface p-4">
                        <div className="font-mono text-[10px] uppercase text-vx-muted">{k.label}</div>
                        <div className="font-display text-2xl font-bold text-vx-heading mt-1">{k.value}</div>
                      </div>
                    ))}
                  </div>
                  <p className="text-xs text-vx-muted">{report.customers.note}</p>
                </section>

                <section className="space-y-3">
                  <h2 className="font-display text-xl font-bold text-vx-heading">
                    Bulk Quotation Analytics (Phase 06)
                  </h2>
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                    {[
                      { label: "Total Bulk Quotes", value: report.bulk.totalQuotes },
                      {
                        label: "Quote Progress Rate",
                        value:
                          report.bulk.quotedRatePct !== null
                            ? `${report.bulk.quotedRatePct}%`
                            : "N/A",
                      },
                      { label: "Quoted Shirts", value: report.bulk.totalQuotedShirts },
                      {
                        label: "Est. Quote Pipeline",
                        value: money(report.bulk.estimatedQuotePipelineMinor),
                      },
                    ].map((k) => (
                      <div key={k.label} className="border border-vx-divider bg-vx-surface p-4">
                        <div className="font-mono text-[10px] uppercase text-vx-muted">{k.label}</div>
                        <div className="font-display text-2xl font-bold text-vx-heading mt-1">{k.value}</div>
                      </div>
                    ))}
                  </div>

                  <div className="border border-vx-divider bg-vx-surface p-5 space-y-3">
                    <h3 className="font-mono text-xs uppercase tracking-wider text-vx-heading font-bold">
                      Volume Discount Tier Performance
                    </h3>
                    {report.bulk.tierBreakdown.length === 0 ? (
                      <p className="text-xs text-vx-muted py-6 text-center">No bulk quotes recorded in this period.</p>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                          <thead className="font-mono text-[10px] uppercase text-vx-muted border-b border-vx-divider">
                            <tr>
                              <th className="py-2">Tier</th>
                              <th className="py-2 text-right">Quotes</th>
                              <th className="py-2 text-right">Shirts</th>
                              <th className="py-2 text-right">Est. Value</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-vx-divider">
                            {report.bulk.tierBreakdown.map((t) => (
                              <tr key={t.label}>
                                <td className="py-2.5 font-medium text-vx-heading">{t.label}</td>
                                <td className="py-2.5 text-right font-mono">{t.quotes}</td>
                                <td className="py-2.5 text-right font-mono">{t.shirts}</td>
                                <td className="py-2.5 text-right font-mono font-bold text-vx-heading">
                                  {money(t.estimatedValueMinor)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                    <p className="text-[11px] text-vx-muted">{report.bulk.note}</p>
                  </div>
                </section>
              </div>
            )}

            {/* TAB 5: PRODUCTION & INVENTORY */}
            {tab === "operations" && (
              <div className="space-y-6">
                <section className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="font-display text-xl font-bold text-vx-heading">
                      Production Performance (Phase 05)
                    </h2>
                    <Link
                      href="/admin/production"
                      className="font-mono text-[10px] uppercase underline text-vx-heading"
                    >
                      Open Kanban Board →
                    </Link>
                  </div>
                  <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
                    {[
                      { label: "Active Jobs", value: report.production.totalJobs },
                      { label: "Pending QC", value: report.production.pendingQcJobs },
                      { label: "Approved QC", value: report.production.approvedQcJobs },
                      { label: "Delayed (SLA)", value: report.production.delayedOrders },
                      { label: "Exported Files", value: report.production.exportedJobs },
                    ].map((k) => (
                      <div key={k.label} className="border border-vx-divider bg-vx-surface p-4">
                        <div className="font-mono text-[10px] uppercase text-vx-muted">{k.label}</div>
                        <div className="font-display text-2xl font-bold text-vx-heading mt-1">{k.value}</div>
                      </div>
                    ))}
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <HorizontalDistribution title="Orders by Production Stage" data={report.production.byStage} />
                    <HorizontalDistribution title="Orders by Production Method" data={report.production.byMethod} />
                  </div>
                </section>

                <section className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="font-display text-xl font-bold text-vx-heading flex items-center gap-2">
                      <Boxes className="w-5 h-5" /> Inventory Performance (Phase 07)
                    </h2>
                    <Link
                      href="/admin/inventory"
                      className="font-mono text-[10px] uppercase underline text-vx-heading"
                    >
                      Open Inventory Centre →
                    </Link>
                  </div>
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                    {[
                      { label: "Available Units", value: report.inventory.snapshot.totalAvailableUnits },
                      { label: "Low / Out of Stock", value: `${report.inventory.snapshot.lowStockCount} / ${report.inventory.snapshot.outOfStockCount}` },
                      { label: "Period Received", value: report.inventory.periodMovements.receivedUnits },
                      { label: "Period Consumed / Dmg", value: `${report.inventory.periodMovements.consumedUnits} / ${report.inventory.periodMovements.damagedUnits}` },
                    ].map((k) => (
                      <div key={k.label} className="border border-vx-divider bg-vx-surface p-4">
                        <div className="font-mono text-[10px] uppercase text-vx-muted">{k.label}</div>
                        <div className="font-display text-2xl font-bold text-vx-heading mt-1">{k.value}</div>
                      </div>
                    ))}
                  </div>
                  <div className="border border-vx-divider bg-vx-surface p-4 text-xs font-mono flex flex-wrap justify-between gap-2">
                    <span className="text-vx-muted">
                      Verified Stock Valuation ({report.inventory.snapshot.valuedItemsCount} valued / {report.inventory.snapshot.unvaluedItemsCount} unvalued SKUs)
                    </span>
                    <span className="text-vx-heading font-bold">
                      {report.inventory.snapshot.valuedItemsCount > 0
                        ? money(report.inventory.snapshot.valuationMinor)
                        : "Add unit costs in Inventory Centre"}
                    </span>
                  </div>
                </section>
              </div>
            )}

            {/* TAB 6: EXPORTS & METRIC DEFINITIONS */}
            {tab === "exports" && (
              <div className="space-y-6">
                <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {[
                    {
                      type: "orders",
                      filename: "vybex-bi-orders-summary.csv",
                      title: "Orders Summary CSV",
                      desc: "Reference, date, city, status, payment state, units & total (zero raw phone/email PII).",
                    },
                    {
                      type: "financial",
                      filename: "vybex-bi-financial.csv",
                      title: "Financial Breakdown CSV",
                      desc: "Confirmed paid vs pending vs unpaid vs cancelled order value and estimated margin.",
                    },
                    {
                      type: "products",
                      filename: "vybex-bi-products.csv",
                      title: "Product Performance CSV",
                      desc: "Verified units sold, order value, saved design interest, and popularity index.",
                    },
                    {
                      type: "quotes",
                      filename: "vybex-bi-bulk-quotes.csv",
                      title: "Bulk Tier Analytics CSV",
                      desc: "Quote volume, total shirts, and estimated pipeline grouped by volume discount tier.",
                    },
                  ].map((exp) => (
                    <div
                      key={exp.type}
                      className="border border-vx-divider bg-vx-surface p-5 flex flex-col justify-between gap-4"
                    >
                      <div className="space-y-1">
                        <h3 className="font-display text-lg font-bold text-vx-heading">
                          {exp.title}
                        </h3>
                        <p className="text-xs text-vx-muted">{exp.desc}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleExport(exp.type, exp.filename)}
                        className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-vx-accent text-vx-accent-ink font-mono text-xs uppercase font-bold"
                      >
                        <Download className="w-3.5 h-3.5" /> Export CSV
                      </button>
                    </div>
                  ))}
                </section>

                <section className="border border-vx-divider bg-vx-surface p-5 space-y-3">
                  <div className="flex items-center gap-2 border-b border-vx-divider pb-2">
                    <Info className="w-4 h-4 text-vx-heading" />
                    <h2 className="font-display text-lg font-bold text-vx-heading">
                      Metric Definitions Dictionary
                    </h2>
                  </div>
                  <dl className="divide-y divide-vx-divider text-xs">
                    {report.metricDefinitions.map((def) => (
                      <div key={def.key} className="py-3 grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <dt className="font-mono font-bold text-vx-heading">{def.label}</dt>
                        <dd className="sm:col-span-2 text-vx-muted">{def.definition}</dd>
                      </div>
                    ))}
                  </dl>
                </section>
              </div>
            )}
          </>
        )
      )}
    </div>
  );
}
