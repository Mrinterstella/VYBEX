"use client";

import React, { useState } from "react";
import type { BiTimeBucket } from "@/lib/analytics";
import { formatMoney } from "@/lib/pricing";

export function RevenueTrendChart({
  buckets,
  currencySymbol,
  currencyCode,
}: {
  buckets: BiTimeBucket[];
  currencySymbol: string;
  currencyCode: string;
}) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (buckets.length === 0) {
    return (
      <div className="border border-dashed border-vx-divider bg-vx-surface-elevated/50 py-14 text-center text-xs font-mono text-vx-muted">
        No order activity recorded inside the selected date range.
      </div>
    );
  }

  const maxVal = Math.max(
    1,
    ...buckets.map((b) => Math.max(b.grossOrderValueMinor, b.confirmedPaidMinor))
  );
  const hovered = hoveredIdx !== null ? buckets[hoveredIdx] : null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5 text-vx-muted">
            <span className="w-3 h-3 bg-vx-heading/25 border border-vx-heading/40" />
            Gross Order Value
          </span>
          <span className="inline-flex items-center gap-1.5 text-vx-heading font-semibold">
            <span className="w-3 h-3 bg-vx-accent" />
            Confirmed Paid
          </span>
        </div>
        {hovered ? (
          <div className="text-vx-heading">
            <strong>{hovered.label}</strong>: {hovered.orders} order(s) · Gross{" "}
            {formatMoney(hovered.grossOrderValueMinor, currencySymbol, currencyCode)} · Paid{" "}
            {formatMoney(hovered.confirmedPaidMinor, currencySymbol, currencyCode)}
          </div>
        ) : (
          <div className="text-vx-muted">Hover or focus any bar to inspect values</div>
        )}
      </div>

      <div
        role="img"
        aria-label="Order value and confirmed paid revenue trend chart"
        className="w-full overflow-x-auto pb-2"
      >
        <div className="flex items-end gap-2 min-w-[360px] h-52 border-b border-l border-vx-divider px-3 pt-4">
          {buckets.map((b, idx) => {
            const grossPct = Math.max(
              b.grossOrderValueMinor > 0 ? 4 : 0,
              Math.round((b.grossOrderValueMinor / maxVal) * 100)
            );
            const paidPct = Math.max(
              b.confirmedPaidMinor > 0 ? 4 : 0,
              Math.round((b.confirmedPaidMinor / maxVal) * 100)
            );
            const active = hoveredIdx === idx;
            return (
              <button
                key={b.key}
                type="button"
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                onFocus={() => setHoveredIdx(idx)}
                onBlur={() => setHoveredIdx(null)}
                aria-label={`${b.label}: ${b.orders} orders, gross ${formatMoney(
                  b.grossOrderValueMinor,
                  currencySymbol,
                  currencyCode
                )}, confirmed paid ${formatMoney(
                  b.confirmedPaidMinor,
                  currencySymbol,
                  currencyCode
                )}`}
                className={`flex-1 min-w-[28px] h-full flex flex-col justify-end items-center gap-1 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-vx-accent transition-opacity ${
                  hoveredIdx !== null && !active ? "opacity-55" : "opacity-100"
                }`}
              >
                <div className="w-full flex items-end justify-center gap-0.5 h-full">
                  <div
                    className="w-1/2 max-w-[18px] bg-vx-heading/25 border border-vx-heading/40 transition-all"
                    style={{ height: `${grossPct}%` }}
                  />
                  <div
                    className="w-1/2 max-w-[18px] bg-vx-accent transition-all"
                    style={{ height: `${paidPct}%` }}
                  />
                </div>
                <span className="font-mono text-[9px] text-vx-muted truncate max-w-full">
                  {b.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function HorizontalDistribution({
  title,
  data,
  unitSuffix = "",
}: {
  title: string;
  data: Record<string, number>;
  unitSuffix?: string;
}) {
  const entries = Object.entries(data).sort((a, b) => b[1] - a[1]);
  const total = entries.reduce((sum, [, v]) => sum + v, 0);

  return (
    <div className="border border-vx-divider bg-vx-surface p-5 space-y-3">
      <div className="flex items-center justify-between border-b border-vx-divider pb-2">
        <h3 className="font-mono text-[11px] uppercase tracking-wider text-vx-heading font-bold">
          {title}
        </h3>
        <span className="font-mono text-[10px] text-vx-muted">
          {total} total{unitSuffix ? ` ${unitSuffix}` : ""}
        </span>
      </div>
      {entries.length === 0 ? (
        <p className="font-mono text-xs text-vx-muted py-4 text-center">No data yet.</p>
      ) : (
        <div className="space-y-2.5">
          {entries.map(([key, value]) => {
            const pct = total > 0 ? Math.round((value / total) * 100) : 0;
            return (
              <div key={key} className="space-y-1 text-xs">
                <div className="flex justify-between gap-2">
                  <span className="text-vx-text truncate">{key.replace(/_/g, " ")}</span>
                  <span className="font-mono text-vx-heading font-semibold shrink-0">
                    {value} <span className="text-vx-muted font-normal">({pct}%)</span>
                  </span>
                </div>
                <div className="h-1.5 bg-vx-surface-elevated border border-vx-divider overflow-hidden">
                  <div
                    className="h-full bg-vx-accent transition-all"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
