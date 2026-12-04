"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Check, MessageCircle, AlertTriangle } from "lucide-react";
import { useCart } from "@/components/CartProvider";
import { formatMoney } from "@/lib/pricing";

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
        className="block text-xs font-mono uppercase tracking-wider text-ash mb-1.5"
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
        className="w-full border border-border-light bg-bone px-3 py-2.5 text-sm focus:outline-none focus:border-obsidian"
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
    return <div className="max-w-2xl mx-auto px-4 py-20 text-center font-mono text-sm text-ash animate-pulse">Loading…</div>;
  }

  if (cart.items.length === 0 && !orderResult) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-20 text-center space-y-4">
        <h1 className="font-display text-3xl font-bold">Cart is empty</h1>
        <Link href="/shop" className="inline-block px-6 py-3 border border-obsidian font-mono text-xs uppercase">Back to Shop</Link>
      </div>
    );
  }

  if (orderResult) {
    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-8">
        <div className="bg-acid-lime p-8 space-y-4">
          <div className="flex items-center gap-3">
            <Check className="w-8 h-8 text-obsidian" />
            <h1 className="font-display text-3xl font-bold text-obsidian">Order Enquiry Submitted!</h1>
          </div>
          <p className="text-obsidian font-mono text-sm">
            Reference: <strong>{orderResult.reference}</strong>
          </p>
          <p className="text-sm text-obsidian/80">
            Estimated total: <strong>{formatMoney(orderResult.totalMinor, orderResult.currencySymbol, orderResult.currencyCode)}</strong> — pricing confirmed on WhatsApp before payment.
          </p>
        </div>

        {orderResult.whatsappConfigured ? (
          <a
            href={orderResult.whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-3 px-8 py-5 bg-emerald-600 text-white font-display font-bold text-lg hover:bg-emerald-700 transition-colors"
          >
            <MessageCircle className="w-6 h-6" />
            Open WhatsApp to Confirm Order
          </a>
        ) : (
          <div className="border border-amber-400 bg-amber-50 p-6 space-y-3">
            <div className="flex items-center gap-2 font-bold text-amber-800">
              <AlertTriangle className="w-5 h-5" />
              WhatsApp contact not yet configured
            </div>
            <p className="text-sm text-amber-700">Your order reference is saved. The business owner needs to set the WhatsApp contact number in Admin Settings before the link becomes active.</p>
            <div className="mt-4 p-4 bg-white border text-xs font-mono whitespace-pre-wrap text-obsidian overflow-x-auto">
              {orderResult.whatsappSummary}
            </div>
          </div>
        )}

        <div className="flex gap-4">
          <Link href={`/track-order?reference=${encodeURIComponent(orderResult.reference)}`} className="px-6 py-3 border border-obsidian font-mono text-xs uppercase tracking-wider hover:bg-obsidian hover:text-off-white">
            Track This Order
          </Link>
          <Link href="/shop" className="px-6 py-3 font-mono text-xs uppercase tracking-wider text-ash hover:text-obsidian">
            Continue Shopping
          </Link>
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
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <h1 className="font-display text-4xl font-bold text-obsidian mb-8">Checkout</h1>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">
        <form onSubmit={handleSubmit} className="lg:col-span-3 space-y-5 border border-border-light bg-white p-6">
          <h2 className="font-display text-xl font-bold text-obsidian">Delivery & Contact Details</h2>

          {error && <div className="p-3 border border-red-500 bg-red-50 text-red-700 text-sm">{error}</div>}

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
            <label htmlFor="notes" className="block text-xs font-mono uppercase tracking-wider text-ash mb-1.5">Print Notes (optional)</label>
            <textarea
              id="notes" rows={3} value={form.customerNotes}
              onChange={(e) => setForm(f => ({...f, customerNotes: e.target.value}))}
              placeholder="Any specific placement notes, colour preferences, or artwork instructions for the studio..."
              className="w-full border border-border-light bg-bone px-3 py-2.5 text-sm focus:outline-none focus:border-obsidian"
            />
          </div>

          <div className="border border-border-light bg-bone p-4 text-xs text-ash space-y-1">
            <div className="font-mono uppercase font-bold text-obsidian mb-1">What happens next?</div>
            <p>1. We generate your unique order reference and WhatsApp enquiry summary.</p>
            <p>2. A pre-filled WhatsApp message opens for you to send to our studio.</p>
            <p>3. We review your artwork, confirm final pricing, and you approve before any payment.</p>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full flex items-center justify-center gap-2 py-4 bg-obsidian text-acid-lime font-mono text-xs uppercase tracking-widest hover:bg-charcoal disabled:opacity-60"
          >
            <MessageCircle className="w-4 h-4" />
            {submitting ? "Placing Order Enquiry…" : "Submit Order Enquiry → Open WhatsApp"}
          </button>
        </form>

        {/* Order summary sidebar */}
        <div className="lg:col-span-2 space-y-4">
          <div className="border border-border-light bg-white p-5 space-y-4">
            <h2 className="font-display text-lg font-bold text-obsidian">Order Summary</h2>
            <div className="divide-y divide-border-light">
              {cart.items.map((item) => (
                <div key={item.id} className="py-2.5 flex justify-between gap-3 text-sm">
                  <div>
                    <div className="font-medium text-obsidian">{item.productName} ×{item.quantity}</div>
                    <div className="text-xs text-ash">{item.fitName} · {item.colorName} · {item.sizeCode}</div>
                  </div>
                  <span className="font-mono text-sm shrink-0">{formatMoney(item.lineTotalMinor, cart.currencySymbol, cart.currencyCode)}</span>
                </div>
              ))}
            </div>
            <div className="border-t border-border-light pt-3 space-y-1.5 text-sm">
              <div className="flex justify-between text-ash">
                <span>Subtotal</span>
                <span className="font-mono">{formatMoney(cart.subtotalMinor, cart.currencySymbol, cart.currencyCode)}</span>
              </div>
              <div className="flex justify-between text-ash">
                <span>Est. Shipping</span>
                <span className="font-mono">{cart.shippingMinor === 0 ? "FREE" : formatMoney(cart.shippingMinor, cart.currencySymbol, cart.currencyCode)}</span>
              </div>
              <div className="flex justify-between font-bold text-obsidian border-t border-border-light pt-2 mt-2">
                <span>Estimated Total</span>
                <span className="font-mono">{formatMoney(cart.totalMinor, cart.currencySymbol, cart.currencyCode)}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
