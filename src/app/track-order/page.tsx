"use client";

import React, { useState } from "react";
import { PackageSearch } from "lucide-react";
import { ORDER_STATUS_META } from "@/lib/constants";

export default function TrackOrderPage() {
  const [reference, setReference] = useState("");
  const [phoneLast4, setPhoneLast4] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [order, setOrder] = useState<{
    reference: string;
    status: string;
    customerFirstName: string;
    destination: string;
    subtotalMinor: number;
    shippingMinor: number;
    totalMinor: number;
    currencyCode: string;
    currencySymbol: string;
    createdAt: string;
    whatsappUrl: string;
    items: { id: string; productName: string; colorName: string; fitName: string; sizeCode: string; quantity: number; lineTotalMinor: number; hasCustomFront: boolean; hasCustomBack: boolean; }[];
    statusHistory: { status: string; note: string; createdAt: string }[];
  } | null>(null);

  async function handleTrack(e: React.FormEvent) {
    e.preventDefault();
    if (!reference.trim() || phoneLast4.length !== 4) {
      setError("Enter your order reference and the last 4 digits of your phone number.");
      return;
    }
    setLoading(true);
    setError(null);
    setOrder(null);
    try {
      const res = await fetch(`/api/orders/track?reference=${encodeURIComponent(reference.trim().toUpperCase())}&phone=${encodeURIComponent(phoneLast4)}`);
      const json = await res.json();
      if (!json.ok) {
        setError(json.error || "No order found.");
      } else {
        setOrder(json.data);
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  const statusMeta = order ? ORDER_STATUS_META[order.status as keyof typeof ORDER_STATUS_META] : null;

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-10">
      <div>
        <div className="font-mono text-xs uppercase tracking-[0.2em] text-vx-muted mb-2">Order Status</div>
        <h1 className="font-display text-4xl font-bold text-vx-heading">Track Your Order</h1>
        <p className="text-sm text-vx-muted mt-2">
          Signed in? View all linked orders directly in{" "}
          <a href="/account" className="text-vx-heading font-semibold underline">
            My Account
          </a>
          .
        </p>
      </div>

      <form onSubmit={handleTrack} className="border border-vx-divider bg-vx-surface rounded-2xl p-6 space-y-4">
        <label className="block text-xs font-mono uppercase tracking-wider text-vx-muted">
          VYBEX Order Reference
        </label>
        <input
          type="text"
          value={reference}
          onChange={(e) => setReference(e.target.value.toUpperCase())}
          placeholder="VYBEX-20261130-AB12"
          className="w-full border border-vx-input-border rounded-xl bg-vx-bg text-vx-text px-4 py-3 font-mono text-sm tracking-widest focus:outline-none focus:ring-2 focus:ring-vx-accent"
        />
        <label className="block text-xs font-mono uppercase tracking-wider text-vx-muted">
          Last 4 digits of your phone number
        </label>
        <input
          type="text"
          inputMode="numeric"
          maxLength={4}
          value={phoneLast4}
          onChange={(e) => setPhoneLast4(e.target.value.replace(/\D/g, "").slice(0, 4))}
          placeholder="1234"
          className="w-full border border-vx-input-border rounded-xl bg-vx-bg text-vx-text px-4 py-3 font-mono text-sm tracking-widest focus:outline-none focus:ring-2 focus:ring-vx-accent"
        />
        <button
          type="submit"
          disabled={loading}
          className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-vx-accent text-vx-accent-ink font-mono text-xs font-bold uppercase tracking-widest hover:opacity-95 disabled:opacity-60"
        >
          <PackageSearch className="w-4 h-4" />
          {loading ? "Looking Up..." : "Track Order"}
        </button>
        {error && <p className="text-red-600 dark:text-red-400 text-sm">{error}</p>}
      </form>

      {order && (
        <div className="space-y-6 animate-fade-up">
          <div className="border border-vx-divider bg-vx-surface rounded-2xl p-6 space-y-4">
            <div className="flex items-start justify-between gap-4 flex-wrap">
              <div>
                <div className="font-mono text-xs text-vx-muted uppercase">Order Reference</div>
                <div className="font-display text-2xl font-bold text-vx-heading">{order.reference}</div>
                <div className="text-sm text-vx-muted mt-1">Hi {order.customerFirstName} · Delivering to {order.destination}</div>
              </div>
              {statusMeta && (
                <div className="inline-flex items-center px-3 py-1 rounded-full border border-vx-divider bg-vx-surface-elevated text-vx-heading font-mono text-xs font-bold uppercase">
                  {statusMeta.label}
                </div>
              )}
            </div>

            {/* Status timeline */}
            <div className="space-y-2 pt-2">
              {order.statusHistory.map((h, idx) => {
                const hMeta = ORDER_STATUS_META[h.status as keyof typeof ORDER_STATUS_META];
                return (
                  <div key={idx} className="flex items-start gap-3 text-sm">
                    <div className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${idx === order.statusHistory.length - 1 ? "bg-vx-accent" : "bg-vx-divider"}`} />
                    <div>
                      <span className="font-semibold text-vx-text">{hMeta?.label ?? h.status}</span>
                      {h.note && <span className="text-vx-muted"> — {h.note}</span>}
                      <div className="text-xs text-vx-muted">{new Date(h.createdAt).toLocaleString("en-IN")}</div>
                    </div>
                  </div>
                );
              })}
            </div>

            {statusMeta && (
              <p className="text-sm text-vx-muted border-t border-vx-divider pt-4">{statusMeta.description}</p>
            )}
          </div>

          {/* Items */}
          <div className="border border-vx-divider bg-vx-surface rounded-2xl overflow-hidden">
            <div className="p-4 border-b border-vx-divider font-mono text-xs uppercase tracking-wider text-vx-muted">
              Order Items
            </div>
            <div className="divide-y divide-vx-divider">
              {order.items.map((item) => (
                <div key={item.id} className="p-4 flex items-start justify-between gap-4 text-sm">
                  <div>
                    <div className="font-semibold text-vx-text">{item.productName}</div>
                    <div className="text-xs text-vx-muted font-mono">{item.colorName} · {item.fitName} · Size {item.sizeCode}</div>
                    <div className="text-xs mt-1 flex flex-wrap gap-1">
                      {item.hasCustomFront && <span className="bg-vx-accent text-vx-accent-ink px-1.5 py-0.5 rounded font-mono text-[10px]">FRONT PRINT</span>}
                      {item.hasCustomBack && <span className="bg-vx-accent text-vx-accent-ink px-1.5 py-0.5 rounded font-mono text-[10px]">BACK PRINT</span>}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-xs font-mono text-vx-muted">×{item.quantity}</div>
                  </div>
                </div>
              ))}
            </div>
            <div className="p-4 border-t border-vx-divider bg-vx-surface-elevated text-xs font-mono text-vx-muted flex flex-wrap items-center justify-between gap-2">
              <span>Final pricing confirmed via WhatsApp.</span>
              <a href="/support" className="text-vx-heading font-bold hover:underline">Need help with this order? →</a>
            </div>
          </div>

          {order.whatsappUrl && (
            <a
              href={order.whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-emerald-700 text-white font-mono text-xs font-bold uppercase tracking-widest hover:bg-emerald-800 transition-colors"
            >
              Open WhatsApp Thread →
            </a>
          )}
        </div>
      )}
    </div>
  );
}
