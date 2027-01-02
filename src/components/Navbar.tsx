"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Heart, User } from "lucide-react";
import { useCart } from "@/components/CartProvider";
import { CartBagDrawer } from "@/components/CartBagDrawer";
import { usePutInBag } from "@/components/cart/PutInBagProvider";
import { useVybexTheme } from "@/components/ThemeProvider";
import { HangingLampThemeToggle } from "@/components/ui/HangingLampThemeToggle";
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
  const { theme } = useVybexTheme();
  const isDark = theme === "dark";
  const mobileNavScrollRef = useRef<HTMLDivElement>(null);

  const { cart, addToBag, lastAddedAt } = useCart();
  const { bagJustBounced, triggerPutInBag } = usePutInBag();
  const [bagHover, setBagHover] = useState(false);
  const [bagDragOver, setBagDragOver] = useState(false);
  const [bagOpen, setBagOpen] = useState(false);
  const [badgeBump, setBadgeBump] = useState(false);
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

  useEffect(() => {
    if (!activeHref) return;
    const chip = mobileNavScrollRef.current?.querySelector<HTMLElement>(
      '[data-active="true"]'
    );
    chip?.scrollIntoView({ behavior: "auto", inline: "center", block: "nearest" });
  }, [activeHref]);

  if (pathname?.startsWith("/admin")) {
    return null;
  }

  const handleBagDrop = async (e: React.DragEvent<HTMLDivElement>) => {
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
  };

  const controlShape = isDark ? "rounded-md" : "rounded-none";
  const utilityBtnClass = `no-pill relative inline-flex h-9 w-9 items-center justify-center border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-vx-accent ${controlShape} border-vx-input-border bg-vx-surface-elevated text-vx-heading hover:bg-vx-accent hover:text-vx-accent-ink`;

  return (
    <>
      <header
        className={`sticky top-0 z-40 border-b border-vx-divider transition-colors duration-200 ${
          isDark ? "bg-vx-bg/95" : "bg-vx-surface-elevated/95"
        }`}
      >
        {pendingHref && (
          <div
            aria-hidden="true"
            className="absolute inset-x-0 top-0 h-[2px] bg-vx-accent"
          />
        )}

        {/* Dual-Identity Layout:
            Light (Editorial Atelier) -> left hairline nav links · centered serif wordmark · right sharp utility actions
            Dark (Cinematic Digital Atelier) -> left display wordmark · centered framed studio rail · right rounded utility actions */}
        <div
          className={`max-w-[1440px] mx-auto px-3 sm:px-6 lg:px-8 flex items-center justify-between gap-3 ${
            isDark ? "min-h-[60px] py-2" : "min-h-[76px] py-3"
          }`}
        >
          {isDark ? (
            <>
              {/* Dark Cinematic: Left Display Wordmark */}
              <Link
                href="/"
                className="font-display text-xl sm:text-2xl font-extrabold tracking-tight text-vx-heading flex items-center gap-2 shrink-0"
              >
                <span className="inline-block w-1.5 h-5 bg-vx-accent" aria-hidden="true" />
                <span>VYBEX</span>
              </Link>

              {/* Dark Cinematic: Centered Framed Rounded Studio Nav Rail */}
              <nav
                aria-label="Main"
                className="hidden min-[840px]:flex flex-1 min-w-0 justify-center"
              >
                <div className="inline-flex items-center gap-1 rounded-lg border border-vx-divider bg-vx-surface p-1">
                  {NAV_PAGES.map((page) => {
                    const Icon = page.icon;
                    const isActive = (pendingHref ?? activeHref) === page.href;
                    return (
                      <Link
                        key={page.href}
                        href={page.href}
                        data-active={isActive ? "true" : "false"}
                        onClick={() => {
                          if (page.href !== pathname) setPendingHref(page.href);
                        }}
                        className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 font-mono text-[11px] uppercase tracking-wider whitespace-nowrap transition-colors ${
                          isActive
                            ? "bg-vx-accent text-vx-accent-ink font-bold"
                            : "text-vx-muted hover:text-vx-heading hover:bg-vx-surface-elevated"
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>{page.label}</span>
                      </Link>
                    );
                  })}
                </div>
              </nav>
            </>
          ) : (
            <>
              {/* Light Editorial: Left Quiet Hairline Navigation */}
              <nav
                aria-label="Main"
                className="hidden min-[840px]:flex flex-1 min-w-0 items-center gap-6"
              >
                {NAV_PAGES.map((page) => {
                  const isActive = (pendingHref ?? activeHref) === page.href;
                  return (
                    <Link
                      key={page.href}
                      href={page.href}
                      data-active={isActive ? "true" : "false"}
                      onClick={() => {
                        if (page.href !== pathname) setPendingHref(page.href);
                      }}
                      className={`vx-nav-editorial-link font-mono text-[11px] uppercase tracking-[0.18em] whitespace-nowrap transition-colors ${
                        isActive
                          ? "text-vx-heading font-semibold"
                          : "text-vx-muted hover:text-vx-heading"
                      }`}
                    >
                      {page.label}
                    </Link>
                  );
                })}
              </nav>

              {/* Light Editorial: Centered High-Contrast Serif Wordmark */}
              <Link
                href="/"
                className="font-display text-2xl sm:text-3xl font-semibold tracking-[0.18em] text-vx-heading flex items-center gap-2 shrink-0 min-[840px]:mx-4"
              >
                <span>VYBEX</span>
                <span
                  className="inline-block w-1.5 h-1.5"
                  style={{ backgroundColor: "var(--vx-accent-secondary, #8C4A32)" }}
                  aria-hidden="true"
                />
              </Link>
            </>
          )}

          {/* Right Utility Actions */}
          <div
            className={`flex items-center gap-2 shrink-0 ${
              isDark ? "" : "min-[840px]:flex-1 min-[840px]:justify-end"
            }`}
          >
            <HangingLampThemeToggle />

            <Link
              href="/my-closet?tab=liked"
              aria-label={`Liked items (${likedCount})`}
              title="Liked items"
              className={utilityBtnClass}
            >
              <Heart
                className={`w-4 h-4 ${likedCount > 0 ? "fill-rose-600 text-rose-600" : ""}`}
                aria-hidden="true"
              />
              {likedCount > 0 && (
                <span
                  className={`absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 ${controlShape} bg-vx-accent text-vx-accent-ink font-mono text-[10px] font-bold flex items-center justify-center`}
                >
                  {likedCount}
                </span>
              )}
            </Link>

            <Link
              href="/account"
              aria-label="My Account"
              title="My Account"
              className={`${utilityBtnClass} ${
                pathname === "/account"
                  ? "bg-vx-accent text-vx-accent-ink border-vx-accent"
                  : ""
              }`}
            >
              <User className="w-4 h-4" aria-hidden="true" />
            </Link>

            {/* Bag Trigger & Hover Preview */}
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
              onDrop={handleBagDrop}
            >
              <button
                type="button"
                data-vybex-bag-target="true"
                onClick={() => setBagOpen(true)}
                aria-label={`Open VYBEX shopping bag (${cart.itemCount} items)`}
                className={`no-pill group inline-flex items-center gap-2 ${controlShape} px-3.5 py-2 border text-xs font-mono uppercase tracking-wider transition-colors ${
                  bagDragOver
                    ? "border-vx-accent bg-vx-accent text-vx-accent-ink"
                    : bagJustBounced || badgeBump
                      ? "animate-bag-bounce border-vx-accent bg-vx-surface-elevated text-vx-heading"
                      : "border-vx-input-border bg-vx-surface-elevated text-vx-heading hover:bg-vx-accent hover:text-vx-accent-ink"
                }`}
              >
                <svg
                  viewBox="0 0 24 24"
                  className="w-4 h-4"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  aria-hidden="true"
                >
                  <path d="M5 8h14l-1.2 12H6.2L5 8z" />
                  <path d="M9 8V6a3 3 0 0 1 6 0v2" />
                </svg>
                <span className="hidden sm:inline">Bag</span>
                <span
                  aria-live="polite"
                  className={`inline-flex items-center justify-center min-w-5 h-5 px-1 bg-vx-accent text-vx-accent-ink font-bold text-[11px] ${controlShape}`}
                >
                  {cart.itemCount}
                </span>
              </button>

              {bagHover && (
                <div className="hidden md:block absolute right-0 top-full pt-2 w-80 z-50">
                  <div
                    className={`${
                      isDark ? "rounded-lg" : "rounded-none"
                    } bg-vx-surface-elevated border border-vx-divider p-4 space-y-3 text-vx-text shadow-sm`}
                  >
                    <div className="flex items-center justify-between font-mono text-[11px] uppercase text-vx-muted border-b border-vx-divider pb-2">
                      <span>VYBEX Basket</span>
                      <span className="text-vx-heading font-bold">
                        {cart.itemCount} item(s)
                      </span>
                    </div>

                    {cart.items.length === 0 ? (
                      <p className="text-xs text-vx-muted py-2">
                        Your VYBEX bag is empty. Put a garment in the bag from the Closet or Custom.
                      </p>
                    ) : (
                      <>
                        <div className="space-y-2.5 max-h-52 overflow-y-auto">
                          {cart.items.slice(0, 3).map((item) => {
                            const isBlackGarment = item.colorCode === "black";
                            const customized =
                              sideHasPrintContent(item.customConfig.front) ||
                              sideHasPrintContent(item.customConfig.back);
                            const thumb = item.thumbnailDataUrl || item.frontPreviewDataUrl;
                            return (
                              <div key={item.id} className="flex items-center gap-3 text-xs">
                                <div
                                  className={`w-10 h-12 shrink-0 border flex items-center justify-center overflow-hidden ${controlShape} ${
                                    isBlackGarment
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
                                    <svg viewBox="0 0 60 66" className="w-7 h-8" aria-hidden="true">
                                      <path
                                        d="M16 10 L24 7 Q30 13 36 7 L44 10 L54 20 L48 32 L41 27 L41 58 L19 58 L19 27 L12 32 L6 20 Z"
                                        fill={isBlackGarment ? "#1E1E22" : "#F0F0EC"}
                                        stroke={isBlackGarment ? "#3F3F46" : "#CFCFD4"}
                                        strokeWidth="1.5"
                                      />
                                    </svg>
                                  )}
                                </div>
                                <div className="flex-1 min-w-0">
                                  <div className="truncate font-semibold text-vx-heading">
                                    {item.quantity}× {item.productName}
                                  </div>
                                  <div className="font-mono text-[10px] text-vx-muted">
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
                            className={`text-center py-2 border border-vx-input-border font-mono text-[11px] uppercase tracking-wider text-vx-heading hover:bg-vx-surface ${controlShape}`}
                          >
                            VIEW BAG
                          </Link>
                          <button
                            type="button"
                            onClick={() => {
                              setBagHover(false);
                              setBagOpen(true);
                            }}
                            className={`py-2 bg-vx-accent text-vx-accent-ink font-mono text-[11px] font-bold uppercase tracking-wider hover:opacity-90 ${controlShape}`}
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

        {/* Mobile (<840px): theme-consistent scrollable second row */}
        <nav
          aria-label="Main mobile"
          className="min-[840px]:hidden border-t border-vx-divider bg-vx-surface"
        >
          <div
            ref={mobileNavScrollRef}
            className="w-full overflow-x-auto no-scrollbar px-3 py-2 flex items-center gap-2"
          >
            {NAV_PAGES.map((page) => {
              const Icon = page.icon;
              const isActive = (pendingHref ?? activeHref) === page.href;
              return (
                <Link
                  key={page.href}
                  href={page.href}
                  data-active={isActive ? "true" : "false"}
                  onClick={() => {
                    if (page.href !== pathname) setPendingHref(page.href);
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 font-mono text-[11px] uppercase tracking-wider whitespace-nowrap border transition-colors ${controlShape} ${
                    isActive
                      ? "bg-vx-accent text-vx-accent-ink border-vx-accent font-bold"
                      : "bg-vx-surface-elevated text-vx-muted border-vx-divider hover:text-vx-heading"
                  }`}
                >
                  {isDark ? <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" /> : null}
                  <span>{page.label}</span>
                </Link>
              );
            })}
          </div>
        </nav>
      </header>

      <CartBagDrawer open={bagOpen} onClose={() => setBagOpen(false)} />
    </>
  );
}
