"use client";

import React, { useState } from "react";
import { PackageSearch } from "lucide-react";
import { ORDER_STATUS_META } from "@/lib/constants";
import { formatMoney } from "@/lib/pricing";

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
        <div className="font-mono text-xs uppercase tracking-[0.2em] text-ash mb-2">Order Status</div>
        <h1 className="font-display text-4xl font-bold text-obsidian">Track Your Order</h1>
      </div>

      <form onSubmit={handleTrack} className="border border-border-light bg-white p-6 space-y-4">
        <label className="block text-xs font-mono uppercase tracking-wider text-ash">
          VYBEX Order Reference
        </label>
        <input
          type="text"
          value={reference}
          onChange={(e) => setReference(e.target.value.toUpperCase())}
          placeholder="VYBEX-20261130-AB12"
          className="w-full border border-obsidian bg-bone px-4 py-3 font-mono text-sm tracking-widest focus:outline-none"
        />
        <label className="block text-xs font-mono uppercase tracking-wider text-ash">
          Last 4 digits of your phone number
        </label>
        <input
          type="text"
          inputMode="numeric"
          maxLength={4}
          value={phoneLast4}
          onChange={(e) => setPhoneLast4(e.target.value.replace(/\D/g, "").slice(0, 4))}
          placeholder="1234"
          className="w-full border border-obsidian bg-bone px-4 py-3 font-mono text-sm tracking-widest focus:outline-none"
        />
        <button
          type="submit"
          disabled={loading}
          className="inline-flex items-center gap-2 px-6 py-3 bg-obsidian text-acid-lime font-mono text-xs uppercase tracking-widest hover:bg-charcoal disabled:opacity-60"
        >
          <PackageSearch className="w-4 h-4" />
          {loading ? "Looking Up..." : "Track Order"}
        </button>
        {error && <p className="text-red-600 text-sm">{error}</p>}
      </form>

      {order && (
        <div className="space-y-6 animate-fade-up">
          <div className="border border-border-light bg-white p-6 space-y-4">
            <div className="flex items-start justify-between gap-4 flex-wrap">
              <div>
                <div className="font-mono text-xs text-ash uppercase">Order Reference</div>
                <div className="font-display text-2xl font-bold text-obsidian">{order.reference}</div>
                <div className="text-sm text-ash mt-1">Hi {order.customerFirstName} · Delivering to {order.destination}</div>
              </div>
              {statusMeta && (
                <div className={`inline-flex items-center px-3 py-1 border font-mono text-xs font-bold uppercase ${statusMeta.badgeClass}`}>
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
                    <div className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${idx === order.statusHistory.length - 1 ? "bg-acid-lime" : "bg-zinc-300"}`} />
                    <div>
                      <span className="font-semibold text-obsidian">{hMeta?.label ?? h.status}</span>
                      {h.note && <span className="text-ash"> — {h.note}</span>}
                      <div className="text-xs text-ash">{new Date(h.createdAt).toLocaleString("en-IN")}</div>
                    </div>
                  </div>
                );
              })}
            </div>

            {statusMeta && (
              <p className="text-sm text-ash border-t border-border-light pt-4">{statusMeta.description}</p>
            )}
          </div>

          {/* Items */}
          <div className="border border-border-light bg-white">
            <div className="p-4 border-b border-border-light font-mono text-xs uppercase tracking-wider text-ash">
              Order Items
            </div>
            <div className="divide-y divide-border-light">
              {order.items.map((item) => (
                <div key={item.id} className="p-4 flex items-start justify-between gap-4 text-sm">
                  <div>
                    <div className="font-semibold text-obsidian">{item.productName}</div>
                    <div className="text-xs text-ash font-mono">{item.colorName} · {item.fitName} · Size {item.sizeCode}</div>
                    <div className="text-xs text-ash mt-1">
                      {item.hasCustomFront && <span className="bg-obsidian text-acid-lime px-1.5 py-0.5 mr-1">FRONT PRINT</span>}
                      {item.hasCustomBack && <span className="bg-obsidian text-acid-lime px-1.5 py-0.5">BACK PRINT</span>}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-mono text-sm font-bold text-obsidian">
                      {formatMoney(item.lineTotalMinor, order.currencySymbol, order.currencyCode)}
                    </div>
                    <div className="text-xs text-ash">×{item.quantity}</div>
                  </div>
                </div>
              ))}
            </div>
            <div className="p-4 border-t border-border-light bg-bone space-y-1 text-sm">
              <div className="flex justify-between text-ash">
                <span>Subtotal</span>
                <span className="font-mono">{formatMoney(order.subtotalMinor, order.currencySymbol, order.currencyCode)}</span>
              </div>
              <div className="flex justify-between text-ash">
                <span>Shipping</span>
                <span className="font-mono">{order.shippingMinor === 0 ? "FREE" : formatMoney(order.shippingMinor, order.currencySymbol, order.currencyCode)}</span>
              </div>
              <div className="flex justify-between font-bold text-obsidian border-t border-border-light pt-2 mt-2">
                <span>Estimated Total</span>
                <span className="font-mono">{formatMoney(order.totalMinor, order.currencySymbol, order.currencyCode)}</span>
              </div>
            </div>
          </div>

          {order.whatsappUrl && (
            <a
              href={order.whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-6 py-3 bg-emerald-600 text-white font-mono text-xs uppercase tracking-widest hover:bg-emerald-700 transition-colors"
            >
              Open WhatsApp Thread →
            </a>
          )}
        </div>
      )}
    </div>
  );
}
