"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Minus, Plus, Trash2, X } from "lucide-react";
import { useCart } from "@/components/CartProvider";
import { Cart3DPreview } from "@/components/cart/Cart3DCarousel";

export function CartBagDrawer({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { cart, updateQuantity, removeItem } = useCart();
  const [selectedId, setSelectedId] = useState<string | null>(null);

  // Unmount completely when closed so WebGL geometry, materials, textures & renderer are disposed
  if (!open) return null;

  const activeItem =
    cart.items.find((it) => it.id === selectedId) ?? cart.items[0] ?? null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-xs transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />

      <aside
        role="dialog"
        aria-modal="true"
        aria-label="VYBEX Shopping Bag"
        className="relative z-10 w-full max-w-md bg-vx-bg text-vx-ink h-full flex flex-col border-l border-vx-border-strong shadow-elevated"
      >
        <div className="px-6 py-5 border-b border-vx-border bg-vx-surface flex items-center justify-between">
          <div>
            <div className="font-mono text-[10px] uppercase tracking-[0.22em] text-vx-muted">
              VYBEX Studio Bag
            </div>
            <h2 className="font-display text-xl font-bold text-vx-heading">
              Your Bag ({cart.itemCount})
            </h2>
          </div>
          <button
            type="button"
            data-no-star-border="true"
            onClick={onClose}
            aria-label="Close bag"
            className="no-pill p-2 border border-vx-border hover:border-vx-heading text-vx-ink transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {cart.items.length === 0 ? (
            <div className="text-center py-16 space-y-4">
              <p className="text-sm text-vx-muted">Your VYBEX bag is currently empty.</p>
              <Link
                href="/customizer"
                onClick={onClose}
                className="inline-block px-5 py-3 bg-vx-accent text-vx-accent-ink font-mono text-xs font-bold uppercase tracking-wider rounded-[var(--vx-radius)] hover:opacity-90"
              >
                Open Customizer
              </Link>
            </div>
          ) : (
            <>
              {/* Single shared live 3D tee preview mounted only while drawer is open */}
              {activeItem && <Cart3DPreview item={activeItem} compact />}

              <div className="space-y-3">
                {cart.items.map((item) => {
                  const isDark = item.colorCode === "black";
                  const isSelected = activeItem?.id === item.id;
                  return (
                    <div
                      key={item.id}
                      onClick={() => setSelectedId(item.id)}
                      className={`bg-vx-surface border rounded-[var(--vx-radius)] p-3.5 flex gap-3.5 items-start cursor-pointer transition-colors ${
                        isSelected
                          ? "border-vx-accent ring-1 ring-vx-accent"
                          : "border-vx-border hover:border-vx-border-strong"
                      }`}
                    >
                      <div
                        className={`w-16 h-20 shrink-0 border flex items-center justify-center overflow-hidden rounded-[var(--vx-radius-sm)] ${
                          isDark
                            ? "bg-[#FFFFED] border-[#E4E4C7]"
                            : "bg-[#0F1E3D] border-[#1E3A6D]"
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
                          <svg viewBox="0 0 80 90" className="w-12 h-14">
                            <path
                              d="M22 14 L32 10 Q40 18 48 10 L58 14 L72 26 L64 42 L55 36 L55 78 L25 78 L25 36 L16 42 L8 26 Z"
                              fill={isDark ? "#1a1a1c" : "#f2f2ef"}
                              stroke={isDark ? "#3F3F46" : "#CFCFD4"}
                              strokeWidth="1.8"
                            />
                          </svg>
                        )}
                      </div>

                      <div className="flex-1 min-w-0 space-y-1">
                        <div className="font-display font-bold text-sm text-vx-heading truncate">
                          {item.productName}
                        </div>
                        <div className="font-mono text-[11px] text-vx-muted">
                          {item.colorName} · {item.fitName} · {item.sizeCode}
                        </div>

                        <div
                          className="flex items-center justify-between pt-2"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="inline-flex items-center border border-vx-border rounded-[var(--vx-radius-sm)]">
                            <button
                              type="button"
                              data-no-star-border="true"
                              disabled={item.quantity <= 1}
                              onClick={() => updateQuantity(item.id, item.quantity - 1)}
                              className="p-1.5 hover:bg-vx-surface-2 disabled:opacity-40 text-vx-ink"
                              aria-label="Decrease quantity"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="px-2.5 font-mono text-xs tabular-nums text-vx-ink">{item.quantity}</span>
                            <button
                              type="button"
                              data-no-star-border="true"
                              onClick={() => updateQuantity(item.id, item.quantity + 1)}
                              className="p-1.5 hover:bg-vx-surface-2 text-vx-ink"
                              aria-label="Increase quantity"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                          <button
                            type="button"
                            data-no-star-border="true"
                            onClick={() => removeItem(item.id)}
                            className="text-xs font-mono text-vx-muted hover:text-red-500 inline-flex items-center gap-1"
                          >
                            <Trash2 className="w-3 h-3" /> Remove
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>

        {cart.items.length > 0 && (
          <div className="p-6 border-t border-vx-border bg-vx-surface space-y-3">
            <div className="flex justify-between font-mono text-xs text-vx-muted">
              <span>Items in Bag</span>
              <span className="font-bold tabular-nums text-vx-heading">{cart.itemCount}</span>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <Link
                href="/cart"
                onClick={onClose}
                className="text-center py-3 border border-vx-border-strong font-mono text-xs uppercase tracking-wider text-vx-ink rounded-[var(--vx-radius)] hover:bg-vx-surface-2 transition-colors"
              >
                Full Bag
              </Link>
              <Link
                href="/checkout"
                onClick={onClose}
                className="text-center py-3 bg-vx-accent text-vx-accent-ink font-mono text-xs font-bold uppercase tracking-wider rounded-[var(--vx-radius)] hover:opacity-90 transition-opacity"
              >
                Checkout
              </Link>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
