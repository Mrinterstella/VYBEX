"use client";

import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  AtSign,
  Box,
  CornerDownLeft,
  FolderHeart,
  GitCompare,
  Layers,
  LayoutGrid,
  MoreVertical,
  Palette,
  Shirt,
  Sparkles,
  Truck,
} from "lucide-react";
import { useCart } from "@/components/CartProvider";
import { CartBagDrawer } from "@/components/CartBagDrawer";
import { usePutInBag } from "@/components/cart/PutInBagProvider";
import { sideHasPrintContent } from "@/lib/pricing";
import type { TShirtCustomConfig } from "@/lib/types";

interface DeckItem {
  id: string;
  href: string;
  name: string;
  type: "Shop" | "Studio" | "Closet" | "Orders";
  tint: string;
  icon: React.ComponentType<{ className?: string }>;
}

const DECK_ITEMS: DeckItem[] = [
  { id: "wardrobe", href: "/shop", name: "Wardrobe", type: "Shop", tint: "#92e0c8", icon: Shirt },
  { id: "customizer", href: "/customizer", name: "3D Studio", type: "Studio", tint: "#7FD1C2", icon: Sparkles },
  { id: "showroom", href: "/showroom", name: "Showroom", type: "Studio", tint: "#91bfff", icon: Box },
  { id: "collections", href: "/collections", name: "Collections", type: "Shop", tint: "#f9ba8e", icon: LayoutGrid },
  { id: "presets", href: "/preset-designs", name: "Preset Designs", type: "Studio", tint: "#bea4ff", icon: Palette },
  { id: "my-closet", href: "/my-closet", name: "My Closet", type: "Closet", tint: "#87d3c6", icon: FolderHeart },
  { id: "my-designs", href: "/my-designs", name: "My Designs", type: "Closet", tint: "#98DFD2", icon: Layers },
  { id: "compare", href: "/compare", name: "Compare", type: "Studio", tint: "#a8c7fa", icon: GitCompare },
  { id: "track", href: "/track-order", name: "Track Order", type: "Orders", tint: "#f7c8a0", icon: Truck },
];

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const deckId = useId();
  const deckRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const { cart, addToBag, lastAddedAt } = useCart();
  const { bagJustBounced, triggerPutInBag } = usePutInBag();
  const [deckOpen, setDeckOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const [bagHover, setBagHover] = useState(false);
  const [bagDragOver, setBagDragOver] = useState(false);
  const [bagOpen, setBagOpen] = useState(false);
  const [badgeBump, setBadgeBump] = useState(false);

  useEffect(() => {
    if (!lastAddedAt) return;
    setBadgeBump(true);
    const t = setTimeout(() => setBadgeBump(false), 450);
    return () => clearTimeout(t);
  }, [lastAddedAt]);

  const matches = useMemo(() => {
    const term = query.trim().replace(/^@/, "").toLowerCase();
    if (!term) return DECK_ITEMS;
    return DECK_ITEMS.filter((item) =>
      `${item.name} ${item.type}`.toLowerCase().includes(term)
    );
  }, [query]);

  const active = Math.min(activeIndex, Math.max(0, matches.length - 1));

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (deckRef.current && !deckRef.current.contains(e.target as Node)) {
        setDeckOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    };
  }, []);

  if (pathname?.startsWith("/admin")) {
    return null;
  }

  function scheduleClose() {
    if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    closeTimerRef.current = setTimeout(() => {
      setDeckOpen(false);
    }, 180);
  }

  function cancelClose() {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }

  function openDeck() {
    cancelClose();
    setDeckOpen(true);
  }

  function selectDeckItem(item: DeckItem) {
    setDeckOpen(false);
    setQuery("");
    setActiveIndex(0);
    router.push(item.href);
  }

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-[#D7E8E5] bg-white/95 backdrop-blur-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <Link
            href="/"
            className="font-display text-2xl font-bold tracking-tighter text-[#12343B] flex items-center gap-2 group"
          >
            <span>VYBEX</span>
            <span className="inline-block w-2 h-2 bg-[#1B4D4F] group-hover:bg-[#2E7278] transition-colors" />
          </Link>

          <div className="flex items-center gap-2.5">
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
                    productSlug?: string;
                    variantId: string;
                    productName: string;
                    quantity: number;
                    isDark: boolean;
                    colorCode?: string;
                    colorName?: string;
                    sizeCode?: string;
                    fitCode: "regular" | "oversized";
                    unitPriceMinor?: number;
                    customConfig: TShirtCustomConfig;
                    frontPreviewDataUrl?: string | null;
                    backPreviewDataUrl?: string | null;
                    thumbnailDataUrl?: string | null;
                  };
                  await triggerPutInBag(
                    {
                      productName: item.productName,
                      isDark: item.isDark,
                      fitCode: item.fitCode,
                      customConfig: item.customConfig,
                    },
                    async () => {
                      const res = await addToBag({
                        productId: item.productId,
                        productSlug: item.productSlug,
                        productName: item.productName,
                        variantId: item.variantId,
                        colorCode: item.colorCode || (item.isDark ? "black" : "white"),
                        colorName: item.colorName || (item.isDark ? "BLACK" : "WHITE"),
                        fitCode: item.fitCode || "regular",
                        sizeCode: item.sizeCode || "M",
                        quantity: item.quantity || 1,
                        unitPriceMinor: item.unitPriceMinor,
                        customConfig: item.customConfig,
                        frontPreviewDataUrl: item.frontPreviewDataUrl ?? null,
                        backPreviewDataUrl: item.backPreviewDataUrl ?? null,
                        thumbnailDataUrl: item.thumbnailDataUrl ?? item.frontPreviewDataUrl ?? null,
                      });
                      return res.ok;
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
                aria-label={`Open VYBEX shopping bag (${cart.itemCount} items)`}
                className={`group inline-flex items-center gap-2 px-3.5 py-2 border bg-white hover:border-[#12343B] transition-all text-xs font-mono uppercase tracking-wider text-[#12343B] ${
                  bagDragOver
                    ? "border-acid-lime ring-2 ring-acid-lime scale-105"
                    : bagJustBounced || badgeBump
                      ? "animate-bag-bounce border-[#12343B]"
                      : "border-[#D7E8E5]"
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
                <span
                  aria-live="polite"
                  className={`inline-flex items-center justify-center min-w-5 h-5 px-1 bg-[#12343B] text-white font-bold text-[11px] transition-transform duration-200 ${
                    badgeBump ? "scale-125" : "scale-100"
                  }`}
                >
                  {cart.itemCount}
                </span>
              </button>

              {/* Floating Hover Preview with Thumbnails */}
              {bagHover && (
                <div className="hidden md:block absolute right-0 top-full pt-2 w-80 z-50">
                  <div className="bg-white border border-[#12343B] shadow-elevated p-4 space-y-3">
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
                            const thumb = item.thumbnailDataUrl || item.frontPreviewDataUrl;
                            return (
                              <div key={item.id} className="flex items-center gap-3 text-xs">
                                <div
                                  className={`w-10 h-12 shrink-0 border flex items-center justify-center overflow-hidden ${
                                    isDark
                                      ? "bg-[#14161A] border-obsidian"
                                      : "bg-off-white border-border-light"
                                  }`}
                                >
                                  {thumb ? (
                                    // eslint-disable-next-line @next/next/no-img-element
                                    <img
                                      src={thumb}
                                      alt={item.productName}
                                      className="w-full h-full object-contain"
                                    />
                                  ) : (
                                    <svg viewBox="0 0 60 66" className="w-7 h-8">
                                      <path
                                        d="M16 10 L24 7 Q30 13 36 7 L44 10 L54 20 L48 32 L41 27 L41 58 L19 58 L19 27 L12 32 L6 20 Z"
                                        fill={isDark ? "#1E1E22" : "#F0F0EC"}
                                        stroke={isDark ? "#3F3F46" : "#CFCFD4"}
                                        strokeWidth="1.5"
                                      />
                                    </svg>
                                  )}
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
                              </div>
                            );
                          })}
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

            {/* 3-Dots MentionDeck Menu (right side of Bag, opens on hover or click) */}
            <div
              ref={deckRef}
              className="relative"
              onMouseEnter={openDeck}
              onMouseLeave={scheduleClose}
            >
              <button
                type="button"
                aria-label="Open VYBEX navigation menu"
                aria-expanded={deckOpen}
                aria-controls={deckOpen ? deckId : undefined}
                onClick={() => setDeckOpen((prev) => !prev)}
                className={`p-2 border transition-all flex items-center justify-center ${
                  deckOpen
                    ? "border-[#12343B] bg-[#12343B] text-[#EAF6F4]"
                    : "border-[#D7E8E5] bg-white text-[#12343B] hover:border-[#12343B]"
                }`}
              >
                <MoreVertical className="w-4 h-4" />
              </button>

              {deckOpen && (
                <div
                  id={deckId}
                  onMouseEnter={cancelClose}
                  onMouseLeave={scheduleClose}
                  className="absolute right-0 top-full pt-2.5 z-50 w-[min(92vw,336px)]"
                >
                  <div className="rounded-[18px] bg-[#12343B] text-[#EAF6F4] border border-[#2E7278]/50 shadow-[0_24px_60px_-16px_rgba(12,40,44,0.55)] overflow-hidden">
                    {/* Quick filter field */}
                    <div className="flex items-center gap-2 px-3.5 py-2.5 border-b border-white/10">
                      <AtSign className="w-4 h-4 text-[#7FD1C2] shrink-0" aria-hidden="true" />
                      <input
                        ref={inputRef}
                        type="text"
                        role="combobox"
                        aria-label="Filter pages"
                        aria-expanded={deckOpen}
                        aria-controls={`${deckId}-list`}
                        value={query}
                        onChange={(e) => {
                          setQuery(e.target.value);
                          setActiveIndex(0);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Escape") {
                            setDeckOpen(false);
                            return;
                          }
                          if (e.key === "ArrowDown") {
                            e.preventDefault();
                            if (matches.length) setActiveIndex((active + 1) % matches.length);
                          } else if (e.key === "ArrowUp") {
                            e.preventDefault();
                            if (matches.length)
                              setActiveIndex((active + matches.length - 1) % matches.length);
                          } else if (e.key === "Enter" && matches[active]) {
                            e.preventDefault();
                            selectDeckItem(matches[active]);
                          }
                        }}
                        placeholder="Jump to page…"
                        className="w-full bg-transparent text-sm text-[#EAF6F4] placeholder:text-[#9FC6C1] outline-none"
                      />
                    </div>

                    {/* Option List */}
                    <div
                      id={`${deckId}-list`}
                      role="listbox"
                      aria-label="VYBEX pages"
                      className="max-h-80 overflow-y-auto p-1.5 space-y-0.5"
                    >
                      {matches.map((item, i) => {
                        const Icon = item.icon;
                        const isActive = i === active;
                        const isCurrent =
                          pathname === item.href ||
                          (item.href !== "/" && pathname?.startsWith(item.href + "/"));
                        return (
                          <div
                            key={item.id}
                            role="option"
                            tabIndex={0}
                            aria-selected={isActive}
                            onMouseEnter={() => setActiveIndex(i)}
                            onClick={() => selectDeckItem(item)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter" || e.key === " ") {
                                e.preventDefault();
                                selectDeckItem(item);
                              }
                            }}
                            className={`relative w-full flex items-center gap-3 px-2.5 py-2 rounded-[12px] text-left transition-all cursor-pointer outline-none ${
                              isActive
                                ? "bg-white/15 text-white"
                                : "text-[#DCEEEB] hover:bg-white/10"
                            }`}
                          >
                            <span
                              className="w-8 h-8 rounded-[9px] shrink-0 flex items-center justify-center text-[#0F2F34] shadow-sm"
                              style={{ backgroundColor: item.tint }}
                              aria-hidden="true"
                            >
                              <Icon className="w-4 h-4" />
                            </span>
                            <span className="flex-1 min-w-0 truncate text-sm font-medium">
                              {item.name}
                              {isCurrent && (
                                <span className="ml-2 text-[10px] font-mono uppercase text-[#7FD1C2]">
                                  Current
                                </span>
                              )}
                            </span>
                            <span className="text-[11px] font-mono text-[#9FC6C1] shrink-0">
                              {item.type}
                            </span>
                            {isActive && (
                              <CornerDownLeft
                                className="w-3.5 h-3.5 text-[#7FD1C2] shrink-0"
                                aria-hidden="true"
                              />
                            )}
                          </div>
                        );
                      })}
                      {matches.length === 0 && (
                        <div className="py-6 text-center text-xs font-mono text-[#9FC6C1]">
                          No matches
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      <CartBagDrawer open={bagOpen} onClose={() => setBagOpen(false)} />
    </>
  );
}
