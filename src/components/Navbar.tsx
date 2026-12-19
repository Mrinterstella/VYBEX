"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, Sparkles, Volume2, VolumeX, X } from "lucide-react";
import { useCart } from "@/components/CartProvider";
import { CartBagDrawer } from "@/components/CartBagDrawer";
import { usePutInBag } from "@/components/cart/PutInBagProvider";
import { formatMoney, sideHasPrintContent } from "@/lib/pricing";
import { isSoundEnabled, setSoundEnabled } from "@/lib/sound";
import type { TShirtCustomConfig } from "@/lib/types";

const NAV_LINKS = [
  { href: "/shop", label: "Wardrobe" },
  { href: "/preset-designs", label: "Preset Designs" },
  { href: "/customizer", label: "3D Studio", highlight: true },
  { href: "/my-closet", label: "My Closet" },
  { href: "/my-designs", label: "My Designs" },
  { href: "/compare", label: "Compare" },
  { href: "/track-order", label: "Track" },
];

export function Navbar() {
  const pathname = usePathname();
  const { cart, refreshCart } = useCart();
  const { bagJustBounced, triggerPutInBag } = usePutInBag();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [bagHover, setBagHover] = useState(false);
  const [bagDragOver, setBagDragOver] = useState(false);
  const [bagOpen, setBagOpen] = useState(false);
  const [soundOn, setSoundOn] = useState(true);

  useEffect(() => {
    setSoundOn(isSoundEnabled());
  }, []);

  if (pathname?.startsWith("/admin")) {
    return null;
  }

  function toggleSound() {
    const next = !soundOn;
    setSoundOn(next);
    setSoundEnabled(next);
  }

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-vybex-wood-cream/30 bg-vybex-wood-cream/95 text-vybex-charcoal backdrop-blur-sm">
        <div className="bg-vybex-charcoal text-vybex-wood-cream text-[10px] sm:text-[11px] font-mono uppercase tracking-[0.2em] py-1.5 px-4 text-center">
          <span className="text-vybex-electric-lime">VYBEX WOODEN BOUTIQUE</span>
          <span className="mx-2 text-vybex-wood-cream/60">{"//"}</span>
          <span>PURE BLACK &amp; PURE WHITE · 3D CUSTOM STUDIO</span>
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <Link
            href="/"
            className="font-display text-2xl font-bold tracking-tighter text-obsidian flex items-center gap-2 group"
          >
            <span>VYBEX</span>
            <span className="inline-block w-2 h-2 bg-obsidian group-hover:bg-acid-lime transition-colors" />
          </Link>

          <nav className="hidden lg:flex items-center gap-6">
            {NAV_LINKS.map((link) => {
              const active =
                pathname === link.href ||
                (link.href !== "/" && pathname?.startsWith(link.href + "/"));
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`text-xs font-mono uppercase tracking-wider transition-colors flex items-center gap-1.5 ${
                    link.highlight
                      ? "px-3.5 py-2 bg-obsidian text-pearl hover:bg-charcoal"
                      : active
                        ? "text-obsidian font-semibold underline underline-offset-4 decoration-2"
                        : "text-ash hover:text-obsidian"
                  }`}
                >
                  {link.highlight && <Sparkles className="w-3.5 h-3.5 text-acid-lime" />}
                  {link.label}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            {/* Sound On/Off Toggle */}
            <button
              type="button"
              onClick={toggleSound}
              aria-label={soundOn ? "Mute water-drop confirmation sound" : "Enable water-drop confirmation sound"}
              title={soundOn ? "Water-drop sound: On" : "Water-drop sound: Off"}
              className="p-2 border border-border-light bg-white hover:border-obsidian text-ash hover:text-obsidian transition-colors"
            >
              {soundOn ? (
                <Volume2 className="w-4 h-4" />
              ) : (
                <VolumeX className="w-4 h-4" />
              )}
            </button>

            {/* Unique VYBEX Shopping Basket / Bag Target (supports Drag-to-Bag) */}
            <div
              className="relative"
              onMouseEnter={() => setBagHover(true)}
              onMouseLeave={() => setBagHover(false)}
              onDragOver={(e) => {
                if (e.dataTransfer.types.includes("application/x-vybex-bag-item")) {
                  e.preventDefault();
                  setBagDragOver(true);
                }
              }}
              onDragLeave={() => setBagDragOver(false)}
              onDrop={async (e) => {
                setBagDragOver(false);
                const raw = e.dataTransfer.getData("application/x-vybex-bag-item");
                if (!raw) return;
                e.preventDefault();
                try {
                  const item = JSON.parse(raw) as {
                    productId: string;
                    variantId: string;
                    productName: string;
                    quantity: number;
                    isDark: boolean;
                    fitCode: "regular" | "oversized";
                    customConfig: TShirtCustomConfig;
                    frontPreviewDataUrl?: string | null;
                    backPreviewDataUrl?: string | null;
                  };
                  await triggerPutInBag(
                    {
                      productName: item.productName,
                      isDark: item.isDark,
                      fitCode: item.fitCode,
                      customConfig: item.customConfig,
                    },
                    async () => {
                      const res = await fetch("/api/cart", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                          productId: item.productId,
                          variantId: item.variantId,
                          quantity: item.quantity || 1,
                          customConfig: item.customConfig,
                          frontPreviewDataUrl: item.frontPreviewDataUrl ?? null,
                          backPreviewDataUrl: item.backPreviewDataUrl ?? null,
                        }),
                      });
                      const json = await res.json();
                      if (!res.ok || !json.ok) return false;
                      await refreshCart();
                      return true;
                    }
                  );
                } catch {
                  // ignore malformed drop
                }
              }}
            >
              <button
                type="button"
                data-vybex-bag-target="true"
                onClick={() => setBagOpen(true)}
                aria-label="Open VYBEX shopping bag"
                className={`group inline-flex items-center gap-2 px-3.5 py-2 border bg-white hover:border-obsidian transition-all text-xs font-mono uppercase tracking-wider text-obsidian ${
                  bagDragOver
                    ? "border-acid-lime ring-2 ring-acid-lime scale-105"
                    : bagJustBounced
                      ? "animate-bag-bounce border-obsidian"
                      : "border-border-light"
                }`}
              >
                <svg
                  viewBox="0 0 24 24"
                  className="w-4 h-4 transition-transform duration-200 group-hover:-translate-y-0.5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                >
                  <path d="M5 8h14l-1.2 12H6.2L5 8z" />
                  <path d="M9 8V6a3 3 0 0 1 6 0v2" />
                </svg>
                <span className="hidden sm:inline">Bag</span>
                <span className="inline-flex items-center justify-center min-w-5 h-5 px-1 bg-obsidian text-pearl font-bold text-[11px]">
                  {cart.itemCount}
                </span>
              </button>

              {/* Floating Hover Preview with Thumbnails */}
              {bagHover && (
                <div className="hidden md:block absolute right-0 top-full pt-2 w-80 z-50">
                  <div className="bg-white border border-obsidian shadow-elevated p-4 space-y-3">
                    <div className="flex items-center justify-between font-mono text-[11px] uppercase text-steel border-b border-border-light pb-2">
                      <span>VYBEX Basket</span>
                      <span className="text-obsidian font-bold">
                        {cart.itemCount} item(s)
                      </span>
                    </div>

                    {cart.items.length === 0 ? (
                      <p className="text-xs text-ash py-2">
                        Your VYBEX bag is empty. Put a garment in the bag from the Closet or Studio.
                      </p>
                    ) : (
                      <>
                        <div className="space-y-2.5 max-h-52 overflow-y-auto">
                          {cart.items.slice(0, 3).map((item) => {
                            const isDark = item.colorCode === "black";
                            const customized =
                              sideHasPrintContent(item.customConfig.front) ||
                              sideHasPrintContent(item.customConfig.back);
                            return (
                              <div key={item.id} className="flex items-center gap-3 text-xs">
                                <div
                                  className={`w-10 h-12 shrink-0 border flex items-center justify-center ${
                                    isDark
                                      ? "bg-obsidian border-obsidian"
                                      : "bg-off-white border-border-light"
                                  }`}
                                >
                                  <svg viewBox="0 0 60 66" className="w-7 h-8">
                                    <path
                                      d="M16 10 L24 7 Q30 13 36 7 L44 10 L54 20 L48 32 L41 27 L41 58 L19 58 L19 27 L12 32 L6 20 Z"
                                      fill={isDark ? "#1C1D22" : "#26364B"}
                                      stroke={isDark ? "#39485B" : "#101827"}
                                      strokeWidth="1.5"
                                    />
                                  </svg>
                                </div>
                                <div className="flex-1 min-w-0">
                                  <div className="truncate font-semibold text-obsidian">
                                    {item.quantity}× {item.productName}
                                  </div>
                                  <div className="font-mono text-[10px] text-ash">
                                    {item.colorName} · {item.sizeCode}
                                    {customized ? " · Custom" : ""}
                                  </div>
                                </div>
                                <span className="font-mono font-bold shrink-0">
                                  {formatMoney(
                                    item.lineTotalMinor,
                                    cart.currencySymbol,
                                    cart.currencyCode
                                  )}
                                </span>
                              </div>
                            );
                          })}
                        </div>

                        <div className="border-t border-border-light pt-2.5 flex justify-between font-mono text-xs font-bold">
                          <span>Subtotal</span>
                          <span>
                            {formatMoney(
                              cart.subtotalMinor,
                              cart.currencySymbol,
                              cart.currencyCode
                            )}
                          </span>
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          <Link
                            href="/cart"
                            onClick={() => setBagHover(false)}
                            className="text-center py-2 border border-obsidian font-mono text-[11px] uppercase tracking-wider text-obsidian hover:bg-off-white"
                          >
                            VIEW BAG
                          </Link>
                          <button
                            type="button"
                            onClick={() => {
                              setBagHover(false);
                              setBagOpen(true);
                            }}
                            className="py-2 bg-obsidian text-pearl font-mono text-[11px] uppercase tracking-wider hover:bg-charcoal"
                          >
                            QUICK DRAWER
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              className="lg:hidden p-2 border border-border-light bg-white text-obsidian hover:border-obsidian"
              aria-label="Toggle Menu"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <div className="lg:hidden border-t border-border-light bg-pearl px-4 py-4 space-y-2">
            {NAV_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setMobileOpen(false)}
                className={`block px-3.5 py-2.5 text-xs font-mono uppercase tracking-wider border ${
                  link.highlight
                    ? "bg-obsidian text-pearl border-obsidian"
                    : "bg-white text-obsidian border-border-light"
                }`}
              >
                {link.label}
              </Link>
            ))}
          </div>
        )}
      </header>

      <CartBagDrawer open={bagOpen} onClose={() => setBagOpen(false)} />
    </>
  );
}
