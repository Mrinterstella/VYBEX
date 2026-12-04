"use client";

import { useEffect, useState } from "react";
import { formatMoney } from "@/lib/pricing";

interface ReportsData {
  summary: {
    totalOrders: number;
    totalUnits: number;
    totalRevenueMinor: number;
    estimatedProductionCostMinor: number;
    estimatedGrossMarginMinor: number;
    totalEnquiries: number;
    openEnquiries: number;
    pendingQcJobs: number;
    totalPrintAreaSqCm: number;
    costsArePlaceholder: boolean;
    currencyCode: string;
    currencySymbol: string;
  };
  statusCounts: Record<string, number>;
  breakdowns: {
    byColor: Record<string, number>;
    byFit: Record<string, number>;
    bySize: Record<string, number>;
  };
}

export default function AdminReportsPage() {
  const [data, setData] = useState<ReportsData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch("/api/admin/reports", { cache: "no-store" });
        const json = await res.json();
        if (res.ok && json.ok && json.data) {
          setData(json.data);
        }
      } catch {
        // ignore
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  if (loading) {
    return <div className="p-8 font-mono text-xs text-zinc-400">Generating reports…</div>;
  }

  if (!data) {
    return <div className="p-8 text-red-400 text-sm">Failed to load reports.</div>;
  }

  const { summary, statusCounts, breakdowns } = data;

  return (
    <div className="p-6 sm:p-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold">Reports &amp; Margin Estimates</h1>
          <p className="font-mono text-xs text-zinc-400 mt-1">
            Order volume, DTF print area, unit mix, and configurable cost estimates.
          </p>
        </div>
        <a
          href="/api/admin/reports?format=csv"
          className="bg-acid-lime text-obsidian font-mono font-bold px-4 py-2.5 text-xs uppercase tracking-wider hover:bg-acid-lime-dark"
        >
          Export Orders CSV →
        </a>
      </div>

      {summary.costsArePlaceholder && (
        <div className="bg-obsidian border border-acid-lime/60 px-4 py-3 text-xs text-zinc-200 font-mono">
          Placeholder Cost Model: Blank garment and DTF per-cm² costs are configurable placeholders in Settings.
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard label="Total Orders" value={String(summary.totalOrders)} sub={`${summary.totalUnits} total units`} />
        <KpiCard
          label="Gross Order Value"
          value={formatMoney(summary.totalRevenueMinor, summary.currencySymbol, summary.currencyCode)}
          sub="Confirmed + Enquiry estimates"
        />
        <KpiCard
          label="Est. Production Cost"
          value={formatMoney(
            summary.estimatedProductionCostMinor,
            summary.currencySymbol,
            summary.currencyCode
          )}
          sub={`${summary.totalPrintAreaSqCm} cm² total print area`}
        />
        <KpiCard
          label="Est. Gross Margin"
          value={formatMoney(
            summary.estimatedGrossMarginMinor,
            summary.currencySymbol,
            summary.currencyCode
          )}
          sub={`${summary.pendingQcJobs} pending QC · ${summary.openEnquiries} open enquiries`}
        />
      </div>

      {/* Status Counts & Mix */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <BreakdownCard title="Orders by Status" data={statusCounts} />
        <BreakdownCard title="Units by Colour" data={breakdowns.byColor} />
        <BreakdownCard title="Units by Fit" data={breakdowns.byFit} />
        <BreakdownCard title="Units by Size" data={breakdowns.bySize} />
      </div>
    </div>
  );
}

function KpiCard({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div className="bg-obsidian border border-border-dark p-5 space-y-1">
      <div className="font-mono text-[11px] uppercase tracking-wider text-zinc-400">
        {label}
      </div>
      <div className="font-mono text-2xl font-bold text-acid-lime">{value}</div>
      <div className="font-mono text-[11px] text-zinc-400">{sub}</div>
    </div>
  );
}

function BreakdownCard({ title, data }: { title: string; data: Record<string, number> }) {
  const entries = Object.entries(data);
  return (
    <div className="bg-obsidian border border-border-dark p-5 space-y-3">
      <h2 className="font-mono text-xs uppercase tracking-wider text-zinc-400">{title}</h2>
      {entries.length === 0 ? (
        <p className="font-mono text-xs text-zinc-500">No data yet.</p>
      ) : (
        <div className="space-y-1.5 text-xs font-mono">
          {entries.map(([k, v]) => (
            <div key={k} className="flex justify-between border-b border-border-dark/60 pb-1 last:border-0">
              <span className="text-zinc-300">{k}</span>
              <span className="font-bold text-off-white">{v}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
