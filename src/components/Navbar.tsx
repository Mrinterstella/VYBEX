"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Heart, User } from "lucide-react";
import { useCart } from "@/components/CartProvider";
import { CartBagDrawer } from "@/components/CartBagDrawer";
import { usePutInBag } from "@/components/cart/PutInBagProvider";
import JellyRadio from "@/components/ui/JellyRadio";
import {
  getLikedPresets,
  subscribeClosetStore,
} from "@/lib/closetStore";
import { warmCatalogCache } from "@/lib/catalogCache";
import { NAV_PAGES } from "@/lib/navPages";
import { sideHasPrintContent } from "@/lib/pricing";
import type { TShirtCustomConfig } from "@/lib/types";

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const navScrollRef = useRef<HTMLDivElement>(null);
  const mobileNavScrollRef = useRef<HTMLDivElement>(null);

  const { cart, addToBag, lastAddedAt } = useCart();
  const { bagJustBounced, triggerPutInBag } = usePutInBag();
  const [bagHover, setBagHover] = useState(false);
  const [bagDragOver, setBagDragOver] = useState(false);
  const [bagOpen, setBagOpen] = useState(false);
  const [badgeBump, setBadgeBump] = useState(false);
  const [isCompact, setIsCompact] = useState(false);
  const [likedCount, setLikedCount] = useState(0);
  const [pendingHref, setPendingHref] = useState<string | null>(null);

  useEffect(() => {
    setPendingHref(null);
  }, [pathname]);

  useEffect(() => {
    router.prefetch("/");
    router.prefetch("/customizer");
    router.prefetch("/preset-designs");
    router.prefetch("/my-closet");
    router.prefetch("/my-closet?tab=liked");
    router.prefetch("/shop");
    router.prefetch("/cart");
    warmCatalogCache();
  }, [router]);

  useEffect(() => {
    const sync = () => {
      setLikedCount(getLikedPresets().length);
    };
    sync();
    return subscribeClosetStore(sync);
  }, []);

  useEffect(() => {
    if (!lastAddedAt) return;
    setBadgeBump(true);
    const t = setTimeout(() => setBadgeBump(false), 450);
    return () => clearTimeout(t);
  }, [lastAddedAt]);

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(max-width: 1099px)");
    const update = () => setIsCompact(mq.matches);
    update();
    mq.addEventListener?.("change", update);
    return () => mq.removeEventListener?.("change", update);
  }, []);

  const activeHref = useMemo(() => {
    if (!pathname) return null;
    if (pathname === "/") return "/";
    const match = NAV_PAGES.find(
      (page) =>
        page.href !== "/" &&
        (pathname === page.href || pathname.startsWith(`${page.href}/`))
    );
    return match ? match.href : null;
  }, [pathname]);

  const radioItems = useMemo(
    () =>
      NAV_PAGES.map((page) => {
        const Icon = page.icon;
        return {
          value: page.href,
          label: page.label,
          icon: <Icon className="w-3.5 h-3.5" aria-hidden="true" />,
          title: page.label,
        };
      }),
    []
  );

  useEffect(() => {
    if (!activeHref) return;
    const scrollToActive = (container: HTMLDivElement | null) => {
      if (!container) return;
      const chip = container.querySelector<HTMLElement>('[data-on="true"]');
      chip?.scrollIntoView({ behavior: "auto", inline: "center", block: "nearest" });
    };
    scrollToActive(navScrollRef.current);
    scrollToActive(mobileNavScrollRef.current);
  }, [activeHref]);

  if (pathname?.startsWith("/admin")) {
    return null;
  }

  const handleNavChange = (href: string) => {
    if (href && href !== pathname) {
      setPendingHref(href);
      router.push(href);
    }
  };

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#0a0a0f]/95">
        {pendingHref && (
          <div
            aria-hidden="true"
            className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-[#C8FF00] via-white to-[#7FD1C2] animate-pulse"
          />
        )}
        <div className="max-w-[1440px] mx-auto px-3 sm:px-5 lg:px-6 min-h-16 flex items-center justify-between gap-3 py-1">
          {/* Logo */}
          <Link
            href="/"
            className="font-display text-2xl font-bold tracking-tighter text-[#f5f5f5] flex items-center gap-2 group shrink-0"
          >
            <span>VYBEX</span>
            <span className="inline-block w-2 h-2 bg-[#C8FF00] group-hover:bg-[#7FD1C2] transition-colors" />
          </Link>

          {/* Desktop & Tablet (>=700px): Dashboard · Custom · Preset Designs */}
          <nav
            aria-label="Main"
            className="hidden min-[700px]:flex flex-1 min-w-0 justify-center overflow-visible"
          >
            <div
              ref={navScrollRef}
              className="max-w-full overflow-x-auto overflow-y-visible no-scrollbar py-2 px-1"
            >
              <JellyRadio
                items={radioItems}
                value={pendingHref ?? activeHref}
                onChange={handleNavChange}
                allowNone
                ariaLabel="Main navigation"
                chipColor="#1c1c1e"
                activeColor="#f5f5f5"
                textColor="#f5f5f5"
                activeTextColor="#18181b"
                size={isCompact ? "sm" : "md"}
                gap={8}
                radius={18}
                swell={0.05}
                barge={0}
                shrink={0}
                jelly={0}
                bounce={0}
                stagger={0}
                stiffness={520}
              />
            </div>
          </nav>

          {/* Right actions: Heart (liked) · Bag */}
          <div className="flex items-center gap-2 shrink-0">
            <Link
              href="/my-closet?tab=liked"
              aria-label={`Liked items (${likedCount})`}
              title="Liked items"
              className={`no-pill relative inline-flex h-10 w-10 items-center justify-center rounded-full border transition-transform duration-150 hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8FF00] ${
                pathname === "/my-closet"
                  ? "border-white/25 bg-[#1c1c1e] text-[#f5f5f5]"
                  : "border-white/15 bg-[#1c1c1e] text-[#f5f5f5] hover:border-white/40"
              }`}
            >
              <Heart
                className={`w-4 h-4 ${likedCount > 0 ? "fill-rose-500 text-rose-500" : ""}`}
              />
              {likedCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white font-mono text-[10px] font-bold flex items-center justify-center">
                  {likedCount}
                </span>
              )}
            </Link>

            <Link
              href="/account"
              aria-label="My Account"
              title="My Account"
              className={`no-pill relative inline-flex h-10 w-10 items-center justify-center rounded-full border transition-transform duration-150 hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8FF00] ${
                pathname === "/account"
                  ? "border-white/35 bg-[#2a2a2e] text-[#C8FF00]"
                  : "border-white/15 bg-[#1c1c1e] text-[#f5f5f5] hover:border-white/40"
              }`}
            >
              <User className="w-4 h-4" />
            </Link>

            {/* Bag Button (last on the right) */}
            <div
              className="relative shrink-0"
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
                className={`no-pill group inline-flex items-center gap-2 rounded-full px-3.5 py-2 border bg-[#1c1c1e] hover:border-white/40 hover:scale-105 transition-transform duration-150 text-xs font-mono uppercase tracking-wider text-[#f5f5f5] ${
                  bagDragOver
                    ? "border-acid-lime ring-2 ring-acid-lime scale-105"
                    : bagJustBounced || badgeBump
                      ? "animate-bag-bounce border-[#C8FF00]"
                      : "border-white/15"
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
                  className={`inline-flex items-center justify-center min-w-5 h-5 px-1 bg-[#f5f5f5] text-[#18181b] font-bold text-[11px] rounded-full transition-transform duration-200 ${
                    badgeBump ? "scale-125" : "scale-100"
                  }`}
                >
                  {cart.itemCount}
                </span>
              </button>

              {bagHover && (
                <div className="hidden md:block absolute right-0 top-full pt-2 w-80 z-50">
                  <div className="rounded-2xl bg-[#141419]/98 border border-white/15 shadow-elevated p-4 space-y-3 text-[#f5f5f5]">
                    <div className="flex items-center justify-between font-mono text-[11px] uppercase text-zinc-400 border-b border-white/10 pb-2">
                      <span>VYBEX Basket</span>
                      <span className="text-[#f5f5f5] font-bold">
                        {cart.itemCount} item(s)
                      </span>
                    </div>

                    {cart.items.length === 0 ? (
                      <p className="text-xs text-zinc-400 py-2">
                        Your VYBEX bag is empty. Put a garment in the bag from the Closet or Custom.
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
                                  className={`w-10 h-12 shrink-0 border flex items-center justify-center overflow-hidden rounded-md ${
                                    isDark
                                      ? "bg-[#FFFFED] border-[#E4E4C7]"
                                      : "bg-[#0F1E3D] border-[#1E3A6D]"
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
                                  <div className="truncate font-semibold text-[#f5f5f5]">
                                    {item.quantity}× {item.productName}
                                  </div>
                                  <div className="font-mono text-[10px] text-zinc-400">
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
                            prefetch
                            onClick={() => setBagHover(false)}
                            className="text-center py-2 border border-white/25 font-mono text-[11px] uppercase tracking-wider text-[#f5f5f5] hover:bg-white/10"
                          >
                            VIEW BAG
                          </Link>
                          <button
                            type="button"
                            onClick={() => {
                              setBagHover(false);
                              setBagOpen(true);
                            }}
                            className="py-2 bg-[#f5f5f5] text-[#18181b] font-mono text-[11px] font-bold uppercase tracking-wider hover:bg-white"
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
          </div>
        </div>

        {/* Mobile (<700px): full-width scrollable second row */}
        <nav
          aria-label="Main mobile"
          className="min-[700px]:hidden border-t border-white/10 bg-[#0a0a0f]/60"
        >
          <div
            ref={mobileNavScrollRef}
            className="w-full overflow-x-auto overflow-y-visible no-scrollbar px-3 py-2"
          >
            <JellyRadio
              items={radioItems}
              value={pendingHref ?? activeHref}
              onChange={handleNavChange}
              allowNone
              ariaLabel="Mobile main navigation"
              chipColor="#1c1c1e"
              activeColor="#f5f5f5"
              textColor="#f5f5f5"
              activeTextColor="#18181b"
              size="sm"
              gap={8}
              radius={18}
              swell={0.05}
              barge={0}
              shrink={0}
              jelly={0}
              bounce={0}
              stagger={0}
              stiffness={520}
            />
          </div>
        </nav>
      </header>

      <CartBagDrawer open={bagOpen} onClose={() => setBagOpen(false)} />
    </>
  );
}
