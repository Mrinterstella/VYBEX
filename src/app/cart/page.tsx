"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Minus, Pencil, Plus, ShoppingBag, SlidersHorizontal, Trash2 } from "lucide-react";
import { useCart } from "@/components/CartProvider";
import { Cart3DCarousel } from "@/components/cart/Cart3DCarousel";

export default function CartPage() {
  const { cart, loading, updateQuantity, removeItem } = useCart();
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [activePreviewId, setActivePreviewId] = useState<string | null>(null);

  if (loading) {
    return (
      <div className="vx-bg-gallery min-h-[65vh] flex items-center justify-center px-4 py-20 text-center">
        <div className="font-mono text-sm text-vx-muted">Loading bag…</div>
      </div>
    );
  }

  if (cart.items.length === 0) {
    return (
      <div className="vx-bg-gallery min-h-[65vh] flex items-center justify-center px-4 py-20">
        <div className="max-w-lg w-full bg-vx-surface border border-vx-border rounded-[var(--vx-radius)] p-10 text-center space-y-6 shadow-editorial">
          <ShoppingBag className="w-14 h-14 text-vx-muted mx-auto" strokeWidth={1.25} />
          <h1 className="font-display text-3xl font-bold text-vx-heading">Your bag is empty</h1>
          <p className="text-vx-muted">Add a tee from the shop or open the 3D customizer to design one.</p>
          <div className="flex flex-wrap gap-3 justify-center">
            <Link
              href="/shop"
              className="px-6 py-3 border border-vx-border-strong font-mono text-xs uppercase tracking-wider text-vx-ink hover:bg-vx-surface-2 transition-colors rounded-[var(--vx-radius)]"
            >
              Browse Shop
            </Link>
            <Link
              href="/customizer"
              className="inline-flex items-center gap-2 px-6 py-3 bg-vx-accent text-vx-accent-ink font-mono text-xs font-bold uppercase tracking-wider hover:opacity-90 transition-opacity rounded-[var(--vx-radius)]"
            >
              <SlidersHorizontal className="w-4 h-4" /> Open Customizer
            </Link>
          </div>
        </div>
      </div>
    );
  }

  async function handleQtyChange(itemId: string, qty: number) {
    setUpdatingId(itemId);
    await updateQuantity(itemId, qty);
    setUpdatingId(null);
  }

  async function handleRemove(itemId: string) {
    setUpdatingId(itemId);
    await removeItem(itemId);
    setUpdatingId(null);
  }

  return (
    <div className="vx-bg-gallery min-h-screen text-vx-ink">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <h1 className="font-display text-4xl font-bold text-vx-heading mb-8">Shopping Bag</h1>

        <Cart3DCarousel
          items={cart.items}
          selectedItemId={activePreviewId}
          currencySymbol={cart.currencySymbol}
          currencyCode={cart.currencyCode}
        />

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Items */}
          <section aria-label="Cart items" className="lg:col-span-2 space-y-4">
            {cart.items.map((item, idx) => {
              const isUpdating = updatingId === item.id;
              const isDark = item.colorCode === "black";
              const isSelected = activePreviewId ? activePreviewId === item.id : idx === 0;
              return (
                <article
                  key={item.id}
                  onClick={() => setActivePreviewId(item.id)}
                  className={`border bg-vx-surface rounded-[var(--vx-radius)] p-5 flex gap-5 cursor-pointer transition-colors ${
                    isSelected
                      ? "border-vx-accent ring-1 ring-vx-accent"
                      : "border-vx-border hover:border-vx-border-strong"
                  } ${isUpdating ? "opacity-60" : ""}`}
                >
                  {/* Mini tee preview */}
                  <div
                    className={`w-20 h-24 shrink-0 flex items-center justify-center border overflow-hidden rounded-[var(--vx-radius-sm)] ${
                      isDark ? "bg-[#FFFFED] border-[#E4E4C7]" : "bg-[#0F1E3D] border-[#1E3A6D]"
                    }`}
                  >
                    {item.thumbnailDataUrl || item.frontPreviewDataUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={(item.thumbnailDataUrl || item.frontPreviewDataUrl) as string}
                        alt={item.productName}
                        className="w-full h-full object-contain"
                      />
                    ) : (
                      <svg viewBox="0 0 80 90" className="w-14 h-16">
                        <path
                          d={
                            item.fitCode === "oversized"
                              ? "M18 10 L32 7 Q40 15 48 7 L62 10 L78 24 L68 44 L56 36 L56 82 L24 82 L24 36 L12 44 L2 24 Z"
                              : "M20 10 L32 7 Q40 14 48 7 L60 10 L74 22 L64 40 L54 32 L54 82 L26 82 L26 32 L16 40 L6 22 Z"
                          }
                          fill={isDark ? "#1E1E22" : "#F0F0EC"}
                          stroke={isDark ? "#3F3F46" : "#CFCFD4"}
                          strokeWidth="2"
                        />
                        {item.customConfig.front.artwork.sourceType !== "none" && (
                          <rect
                            x="30"
                            y="22"
                            width="20"
                            height="24"
                            fill="none"
                            stroke="#D4B475"
                            strokeDasharray="3 2"
                            strokeWidth="1"
                          />
                        )}
                      </svg>
                    )}
                  </div>

                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="font-display font-bold text-vx-heading">{item.productName}</div>
                    <div className="text-xs font-mono text-vx-muted">
                      {item.colorName} · {item.fitName} · Size {item.sizeCode}
                    </div>
                    <div className="text-xs font-mono text-vx-muted">SKU: {item.sku}</div>
                    <div className="flex flex-wrap gap-2 mt-1">
                      {item.customConfig.front.artwork.sourceType !== "none" && (
                        <span className="bg-vx-heading text-vx-bg text-[10px] font-mono px-1.5 py-0.5">
                          FRONT PRINT
                        </span>
                      )}
                      {item.customConfig.back.artwork.sourceType !== "none" && (
                        <span className="bg-vx-heading text-vx-bg text-[10px] font-mono px-1.5 py-0.5">
                          BACK PRINT
                        </span>
                      )}
                      {item.customConfig.front.text.enabled && (
                        <span className="border border-vx-border-strong text-vx-ink text-[10px] font-mono px-1.5 py-0.5">
                          FRONT TEXT
                        </span>
                      )}
                      {item.customConfig.back.text.enabled && (
                        <span className="border border-vx-border-strong text-vx-ink text-[10px] font-mono px-1.5 py-0.5">
                          BACK TEXT
                        </span>
                      )}
                    </div>
                  </div>

                  <div
                    className="flex flex-col items-end justify-between gap-3 shrink-0"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="flex items-center border border-vx-border rounded-[var(--vx-radius-sm)]">
                      <button
                        type="button"
                        data-no-star-border="true"
                        disabled={isUpdating || item.quantity <= 1}
                        onClick={() => handleQtyChange(item.id, item.quantity - 1)}
                        className="p-2 hover:bg-vx-surface-2 disabled:opacity-40 text-vx-ink"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="px-3 font-mono text-sm tabular-nums text-vx-ink">{item.quantity}</span>
                      <button
                        type="button"
                        data-no-star-border="true"
                        disabled={isUpdating}
                        onClick={() => handleQtyChange(item.id, item.quantity + 1)}
                        className="p-2 hover:bg-vx-surface-2 text-vx-ink"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="flex items-center gap-3">
                      <Link
                        href={`/customizer?editCartItemId=${encodeURIComponent(item.id)}`}
                        className="text-xs text-vx-heading font-mono hover:underline flex items-center gap-1"
                      >
                        <Pencil className="w-3.5 h-3.5" /> Edit
                      </Link>
                      <button
                        type="button"
                        data-no-star-border="true"
                        disabled={isUpdating}
                        onClick={() => handleRemove(item.id)}
                        className="text-xs text-vx-muted font-mono hover:text-red-500 flex items-center gap-1 disabled:opacity-40"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Remove
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}

            <Link
              href="/customizer"
              className="inline-flex items-center gap-2 font-mono text-xs text-vx-muted uppercase tracking-wider hover:text-vx-heading transition-colors"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" /> Add Another Custom Tee
            </Link>
          </section>

          {/* Summary */}
          <aside aria-label="Order summary" className="space-y-4">
            <div className="border border-vx-border bg-vx-surface rounded-[var(--vx-radius)] p-6 space-y-4 shadow-editorial">
              <h2 className="font-display text-xl font-bold text-vx-heading">Order Summary</h2>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between text-vx-muted">
                  <span>Total Items</span>
                  <span className="font-mono font-bold tabular-nums text-vx-heading">
                    {cart.itemCount} item{cart.itemCount !== 1 ? "s" : ""}
                  </span>
                </div>
                <div className="flex justify-between text-vx-muted">
                  <span>Pricing</span>
                  <span className="font-mono text-xs text-vx-heading uppercase">Confirmed on WhatsApp</span>
                </div>
              </div>

              <div className="text-xs text-vx-muted border-t border-vx-border pt-3">
                Final pricing will be confirmed via WhatsApp after artwork review. No payment taken until confirmation.
              </div>

              <Link
                href="/checkout"
                className="block text-center px-6 py-4 bg-vx-accent text-vx-accent-ink font-mono text-xs font-bold uppercase tracking-widest hover:opacity-90 transition-opacity rounded-[var(--vx-radius)]"
              >
                Proceed to WhatsApp Checkout
              </Link>
            </div>

            <div className="border border-vx-border bg-vx-surface-2 rounded-[var(--vx-radius)] p-4 text-xs text-vx-muted space-y-1.5">
              <div className="font-mono uppercase tracking-wider text-vx-heading text-[11px] mb-2">
                Your Artwork Rights
              </div>
              {cart.items.map((item) => (
                <div key={item.id} className="flex items-start gap-1.5">
                  <span
                    className={`mt-1 w-2 h-2 shrink-0 rounded-full ${
                      item.rightsDeclared ? "bg-emerald-500" : "bg-vx-border-strong"
                    }`}
                  />
                  <span>
                    {item.productName} ({item.sizeCode}) —{" "}
                    {item.rightsDeclared ? "Rights confirmed" : "No custom artwork"}
                  </span>
                </div>
              ))}
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
