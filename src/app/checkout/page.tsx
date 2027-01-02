"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Check, MessageCircle, AlertTriangle } from "lucide-react";
import { useCart } from "@/components/CartProvider";

function CheckoutField({
  label,
  id,
  type = "text",
  required = true,
  placeholder = "",
  value,
  onChange,
}: {
  label: string;
  id: string;
  type?: string;
  required?: boolean;
  placeholder?: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div>
      <label
        htmlFor={id}
        className="block text-xs font-mono uppercase tracking-wider text-vx-muted mb-1.5"
      >
        {label}
        {required ? " *" : ""}
      </label>
      <input
        id={id}
        type={type}
        required={required}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className="w-full border border-vx-border-strong bg-vx-surface-2 text-vx-ink rounded-[var(--vx-radius-sm)] px-3 py-2.5 text-sm placeholder:text-vx-muted/60 focus:outline-none focus:border-vx-accent"
      />
    </div>
  );
}

export default function CheckoutPage() {
  const { cart, loading, clearCart } = useCart();
  const [form, setForm] = useState({
    customerName: "", customerPhone: "", customerEmail: "",
    shippingAddress: "", city: "", state: "", postalCode: "", country: "India", customerNotes: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [orderResult, setOrderResult] = useState<{
    reference: string; whatsappUrl: string; whatsappSummary: string;
    whatsappConfigured: boolean; totalMinor: number; currencySymbol: string; currencyCode: string;
  } | null>(null);

  if (loading) {
    return (
      <div className="vx-bg-gallery min-h-[65vh] flex items-center justify-center px-4 py-20 text-center font-mono text-sm text-vx-muted">
        Loading…
      </div>
    );
  }

  if (cart.items.length === 0 && !orderResult) {
    return (
      <div className="vx-bg-gallery min-h-[65vh] flex items-center justify-center px-4 py-20">
        <div className="max-w-md w-full bg-vx-surface border border-vx-border rounded-[var(--vx-radius)] p-10 text-center space-y-4 shadow-editorial">
          <h1 className="font-display text-3xl font-bold text-vx-heading">Bag is empty</h1>
          <Link href="/shop" className="inline-block px-6 py-3 border border-vx-border-strong font-mono text-xs uppercase text-vx-ink hover:bg-vx-surface-2 transition-colors rounded-[var(--vx-radius)]">
            Back to Shop
          </Link>
        </div>
      </div>
    );
  }

  if (orderResult) {
    return (
      <div className="vx-bg-gallery min-h-screen py-14 px-4 sm:px-6 lg:px-8 text-vx-ink">
        <div className="max-w-2xl mx-auto space-y-8">
          <div className="border border-vx-accent bg-vx-surface rounded-[var(--vx-radius)] p-8 space-y-4 shadow-editorial">
            <div className="flex items-center gap-3">
              <Check className="w-8 h-8 text-vx-accent" />
              <h1 className="font-display text-3xl font-bold text-vx-heading">Order Enquiry Submitted</h1>
            </div>
            <p className="text-vx-ink font-mono text-sm">
              Reference: <strong className="text-vx-heading">{orderResult.reference}</strong>
            </p>
            <p className="text-sm text-vx-muted">
              Pricing will be confirmed on WhatsApp before payment.
            </p>
          </div>

          {orderResult.whatsappConfigured ? (
            <a
              href={orderResult.whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-3 px-8 py-5 bg-emerald-600 text-white font-display font-bold text-lg rounded-[var(--vx-radius)] hover:bg-emerald-700 transition-colors"
            >
              <MessageCircle className="w-6 h-6" />
              Open WhatsApp to Confirm Order
            </a>
          ) : (
            <div className="border border-amber-500/50 bg-amber-500/10 rounded-[var(--vx-radius)] p-6 space-y-3">
              <div className="flex items-center gap-2 font-bold text-amber-600 dark:text-amber-300">
                <AlertTriangle className="w-5 h-5" />
                WhatsApp contact not yet configured
              </div>
              <p className="text-sm text-vx-muted">Your order reference is saved. The business owner needs to set the WhatsApp contact number in Admin Settings before the link becomes active.</p>
              <div className="mt-4 p-4 bg-vx-surface border border-vx-border rounded-[var(--vx-radius-sm)] text-xs font-mono whitespace-pre-wrap text-vx-ink overflow-x-auto">
                {orderResult.whatsappSummary}
              </div>
            </div>
          )}

          <div className="flex gap-4">
            <Link href={`/track-order?reference=${encodeURIComponent(orderResult.reference)}`} className="px-6 py-3 bg-vx-accent text-vx-accent-ink font-mono text-xs font-bold uppercase tracking-wider rounded-[var(--vx-radius)] hover:opacity-90">
              Track This Order
            </Link>
            <Link href="/shop" className="px-6 py-3 border border-vx-border-strong font-mono text-xs uppercase tracking-wider text-vx-ink rounded-[var(--vx-radius)] hover:bg-vx-surface-2">
              Continue Shopping
            </Link>
          </div>
        </div>
      </div>
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (!json.ok) {
        setError(json.error || "Could not create order. Please try again.");
      } else {
        setOrderResult(json.data);
        await clearCart();
      }
    } catch {
      setError("Network error. Please check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="vx-bg-gallery min-h-screen py-10 px-4 sm:px-6 lg:px-8 text-vx-ink">
      <div className="max-w-5xl mx-auto">
      <h1 className="font-display text-4xl font-bold text-vx-heading mb-8">Checkout</h1>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">
        <form onSubmit={handleSubmit} className="lg:col-span-3 space-y-5 border border-vx-border bg-vx-surface rounded-[var(--vx-radius)] p-6 shadow-editorial">
          <h2 className="font-display text-xl font-bold text-vx-heading">Delivery &amp; Contact Details</h2>

          {error && <div className="p-3 border border-red-500/60 bg-red-500/10 text-red-600 dark:text-red-300 text-sm rounded-[var(--vx-radius-sm)]">{error}</div>}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <CheckoutField label="Full Name" id="name" placeholder="Your full name" value={form.customerName} onChange={(v) => setForm(f => ({...f, customerName: v}))} />
            <CheckoutField label="WhatsApp / Phone" id="phone" type="tel" placeholder="+91 ..." value={form.customerPhone} onChange={(v) => setForm(f => ({...f, customerPhone: v}))} />
          </div>
          <CheckoutField label="Email" id="email" type="email" required={false} placeholder="Optional — for order updates" value={form.customerEmail} onChange={(v) => setForm(f => ({...f, customerEmail: v}))} />
          <CheckoutField label="Delivery Address" id="address" placeholder="House / Building / Street" value={form.shippingAddress} onChange={(v) => setForm(f => ({...f, shippingAddress: v}))} />
          <div className="grid grid-cols-2 gap-4">
            <CheckoutField label="City" id="city" value={form.city} onChange={(v) => setForm(f => ({...f, city: v}))} />
            <CheckoutField label="State" id="state" value={form.state} onChange={(v) => setForm(f => ({...f, state: v}))} />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <CheckoutField label="Postal / PIN Code" id="pin" value={form.postalCode} onChange={(v) => setForm(f => ({...f, postalCode: v}))} />
            <CheckoutField label="Country" id="country" value={form.country} onChange={(v) => setForm(f => ({...f, country: v}))} />
          </div>
          <div>
            <label htmlFor="notes" className="block text-xs font-mono uppercase tracking-wider text-vx-muted mb-1.5">Print Notes (optional)</label>
            <textarea
              id="notes" rows={3} value={form.customerNotes}
              onChange={(e) => setForm(f => ({...f, customerNotes: e.target.value}))}
              placeholder="Any specific placement notes, colour preferences, or artwork instructions for the studio..."
              className="w-full border border-vx-border-strong bg-vx-surface-2 text-vx-ink rounded-[var(--vx-radius-sm)] px-3 py-2.5 text-sm placeholder:text-vx-muted/60 focus:outline-none focus:border-vx-accent"
            />
          </div>

          <div className="border border-vx-border bg-vx-surface-2 rounded-[var(--vx-radius-sm)] p-4 text-xs text-vx-muted space-y-1">
            <div className="font-mono uppercase font-bold text-vx-heading mb-1">What happens next?</div>
            <p>1. We generate your unique order reference and WhatsApp enquiry summary.</p>
            <p>2. A pre-filled WhatsApp message opens for you to send to our studio.</p>
            <p>3. We review your artwork, confirm final pricing, and you approve before any payment.</p>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full flex items-center justify-center gap-2 py-4 bg-vx-accent text-vx-accent-ink font-mono text-xs font-bold uppercase tracking-widest rounded-[var(--vx-radius)] hover:opacity-90 disabled:opacity-60 transition-opacity"
          >
            <MessageCircle className="w-4 h-4" />
            {submitting ? "Placing Order Enquiry…" : "Submit Order Enquiry → Open WhatsApp"}
          </button>
        </form>

        {/* Order summary sidebar */}
        <div className="lg:col-span-2 space-y-4">
          <div className="border border-vx-border bg-vx-surface rounded-[var(--vx-radius)] p-5 space-y-4 shadow-editorial">
            <h2 className="font-display text-lg font-bold text-vx-heading">Order Summary</h2>
            <div className="divide-y divide-vx-border">
              {cart.items.map((item) => (
                <div key={item.id} className="py-2.5 flex justify-between gap-3 text-sm">
                  <div>
                    <div className="font-medium text-vx-heading">{item.productName} ×{item.quantity}</div>
                    <div className="text-xs text-vx-muted">{item.fitName} · {item.colorName} · {item.sizeCode}</div>
                  </div>
                </div>
              ))}
            </div>
            <div className="border-t border-vx-border pt-3 text-xs font-mono text-vx-muted">
              Final pricing will be confirmed via WhatsApp after studio artwork review.
            </div>
          </div>
        </div>
      </div>
      </div>
    </div>
  );
}
