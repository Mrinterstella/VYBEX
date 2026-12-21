"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronDown, ChevronRight, Star, Type } from "lucide-react";
import {
  FONT_CATEGORIES,
  findCategoryForFont,
  loadCategoryFonts,
  loadCategoryPreviewHeads,
  loadGoogleFont,
} from "@/lib/fonts";

interface FontMenuProps {
  selectedFont: string;
  previewText?: string;
  onSelectFont: (font: string) => void;
  onPreviewFont?: (font: string | null) => void;
  className?: string;
  triggerClassName?: string;
}

const CLOSE_DELAY_MS = 150;
const PREVIEW_DEBOUNCE_MS = 40;
const CAT_MENU_WIDTH = 248;
const FLYOUT_WIDTH = 272;
const MENU_GAP = 8;

export default function FontMenu({
  selectedFont,
  previewText = "",
  onSelectFont,
  onPreviewFont,
  className = "",
  triggerClassName = "",
}: FontMenuProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLDivElement | null>(null);
  const portalRef = useRef<HTMLDivElement | null>(null);
  const flyoutRef = useRef<HTMLDivElement | null>(null);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const previewTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [mounted, setMounted] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const [focusedCatIdx, setFocusedCatIdx] = useState<number>(0);
  const [focusedFontIdx, setFocusedFontIdx] = useState<number>(-1);
  const [isTouch, setIsTouch] = useState(false);
  const [menuPos, setMenuPos] = useState<{
    top: number;
    left: number;
    flipLeft: boolean;
    maxH: number;
  }>({ top: 0, left: 0, flipLeft: false, maxH: 420 });

  useEffect(() => {
    setMounted(true);
  }, []);

  const selectedCategory = useMemo(
    () => findCategoryForFont(selectedFont),
    [selectedFont]
  );

  const activeCategoryData = useMemo(
    () => FONT_CATEGORIES.find((c) => c.category === activeCategory) ?? null,
    [activeCategory]
  );

  const sampleCopy = previewText.trim() || "Aa Bb 123";

  // Ensure the initially selected font stylesheet is loaded
  useEffect(() => {
    if (selectedFont) loadGoogleFont(selectedFont);
  }, [selectedFont]);

  // Lazily warm up the first font of every category once menu opens
  useEffect(() => {
    if (menuOpen) {
      loadCategoryPreviewHeads();
    }
  }, [menuOpen]);

  // Detect coarse pointer / touch devices so hover preview doesn't interfere with taps
  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(hover: none), (pointer: coarse)");
    const update = () => setIsTouch(mq.matches);
    update();
    mq.addEventListener?.("change", update);
    return () => mq.removeEventListener?.("change", update);
  }, []);

  const clearCloseTimer = useCallback(() => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }, []);

  const clearPreviewTimer = useCallback(() => {
    if (previewTimerRef.current) {
      clearTimeout(previewTimerRef.current);
      previewTimerRef.current = null;
    }
  }, []);

  const resetPreview = useCallback(() => {
    clearPreviewTimer();
    onPreviewFont?.(null);
  }, [clearPreviewTimer, onPreviewFont]);

  const schedulePreview = useCallback(
    (font: string | null) => {
      if (isTouch) return;
      clearPreviewTimer();
      if (font === null) {
        onPreviewFont?.(null);
        return;
      }
      previewTimerRef.current = setTimeout(() => {
        loadGoogleFont(font);
        onPreviewFont?.(font);
      }, PREVIEW_DEBOUNCE_MS);
    },
    [clearPreviewTimer, isTouch, onPreviewFont]
  );

  const updatePosition = useCallback(() => {
    if (!triggerRef.current || typeof window === "undefined") return;
    const rect = triggerRef.current.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const pad = 12;

    const maxViewportH = Math.min(Math.round(vh * 0.6), vh - pad * 2);
    const spaceBelow = vh - rect.bottom - pad;
    const spaceAbove = rect.top - pad;

    let top = rect.bottom + MENU_GAP;
    let maxH = Math.max(200, Math.min(maxViewportH, spaceBelow - MENU_GAP));
    if (spaceBelow < 240 && spaceAbove > spaceBelow) {
      maxH = Math.max(200, Math.min(maxViewportH, spaceAbove - MENU_GAP));
      top = Math.max(pad, rect.top - maxH - MENU_GAP);
    }

    let left = rect.left;
    if (left + CAT_MENU_WIDTH > vw - pad) {
      left = Math.max(pad, vw - CAT_MENU_WIDTH - pad);
    }

    const spaceRight = vw - (left + CAT_MENU_WIDTH) - pad;
    const spaceLeft = left - pad;
    const flipLeft = spaceRight < FLYOUT_WIDTH + MENU_GAP && spaceLeft >= spaceRight;

    setMenuPos({ top, left, flipLeft, maxH });
  }, []);

  const closeMenu = useCallback(() => {
    clearCloseTimer();
    resetPreview();
    setMenuOpen(false);
    setActiveCategory(null);
    setFocusedFontIdx(-1);
  }, [clearCloseTimer, resetPreview]);

  const scheduleClose = useCallback(() => {
    clearCloseTimer();
    closeTimerRef.current = setTimeout(() => {
      resetPreview();
      setMenuOpen(false);
      setActiveCategory(null);
      setFocusedFontIdx(-1);
    }, CLOSE_DELAY_MS);
  }, [clearCloseTimer, resetPreview]);

  const openCategory = useCallback(
    (category: string, index: number) => {
      clearCloseTimer();
      loadCategoryFonts(category);
      updatePosition();
      setActiveCategory(category);
      setFocusedCatIdx(index);
      setFocusedFontIdx(-1);
    },
    [clearCloseTimer, updatePosition]
  );

  useEffect(() => {
    if (!menuOpen) return;
    updatePosition();
    const onOutside = (e: PointerEvent) => {
      const target = e.target as Node;
      if (
        !containerRef.current?.contains(target) &&
        !portalRef.current?.contains(target)
      ) {
        closeMenu();
      }
    };
    const onReposition = () => updatePosition();
    document.addEventListener("pointerdown", onOutside);
    window.addEventListener("resize", onReposition);
    window.addEventListener("scroll", onReposition, true);
    return () => {
      document.removeEventListener("pointerdown", onOutside);
      window.removeEventListener("resize", onReposition);
      window.removeEventListener("scroll", onReposition, true);
    };
  }, [menuOpen, closeMenu, updatePosition]);

  useEffect(() => {
    return () => {
      clearCloseTimer();
      clearPreviewTimer();
    };
  }, [clearCloseTimer, clearPreviewTimer]);

  const handleSelectFont = useCallback(
    (font: string) => {
      loadGoogleFont(font);
      clearPreviewTimer();
      onPreviewFont?.(null);
      onSelectFont(font);
      setMenuOpen(false);
      setActiveCategory(null);
      setFocusedFontIdx(-1);
      triggerRef.current?.focus();
    },
    [clearPreviewTimer, onPreviewFont, onSelectFont]
  );

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!menuOpen) {
      if (e.key === "Enter" || e.key === " " || e.key === "ArrowDown") {
        e.preventDefault();
        updatePosition();
        setMenuOpen(true);
        const startIdx = Math.max(
          0,
          FONT_CATEGORIES.findIndex((c) => c.category === selectedCategory)
        );
        setFocusedCatIdx(startIdx);
      }
      return;
    }

    if (e.key === "Escape") {
      e.preventDefault();
      closeMenu();
      triggerRef.current?.focus();
      return;
    }

    if (activeCategoryData && focusedFontIdx >= 0) {
      const fonts = activeCategoryData.fonts;
      if (e.key === "ArrowDown") {
        e.preventDefault();
        const next = (focusedFontIdx + 1) % fonts.length;
        setFocusedFontIdx(next);
        schedulePreview(fonts[next]);
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        const prev = (focusedFontIdx - 1 + fonts.length) % fonts.length;
        setFocusedFontIdx(prev);
        schedulePreview(fonts[prev]);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        setFocusedFontIdx(-1);
        resetPreview();
      } else if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        handleSelectFont(fonts[focusedFontIdx]);
      }
      return;
    }

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setFocusedCatIdx((focusedCatIdx + 1) % FONT_CATEGORIES.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setFocusedCatIdx(
        (focusedCatIdx - 1 + FONT_CATEGORIES.length) % FONT_CATEGORIES.length
      );
    } else if (e.key === "ArrowRight" || e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      const cat = FONT_CATEGORIES[focusedCatIdx];
      if (cat) {
        openCategory(cat.category, focusedCatIdx);
        setFocusedFontIdx(0);
        schedulePreview(cat.fonts[0]);
      }
    }
  };

  useEffect(() => {
    if (focusedFontIdx < 0 || !flyoutRef.current) return;
    const node = flyoutRef.current.querySelector<HTMLElement>(
      `[data-font-idx="${focusedFontIdx}"]`
    );
    node?.scrollIntoView({ block: "nearest" });
  }, [focusedFontIdx]);

  const portalMenu =
    mounted && menuOpen
      ? createPortal(
          <div
            ref={portalRef}
            role="menu"
            aria-label="Font categories"
            onMouseEnter={clearCloseTimer}
            onMouseLeave={() => {
              if (isTouch) return;
              resetPreview();
              scheduleClose();
            }}
            onKeyDown={handleKeyDown}
            style={{
              position: "fixed",
              top: `${menuPos.top}px`,
              left: `${menuPos.left}px`,
              width: `${CAT_MENU_WIDTH}px`,
              zIndex: 9999,
              textRendering: "optimizeLegibility",
              WebkitFontSmoothing: "antialiased",
              fontSynthesis: "none",
            }}
            className="rounded-xl border border-white/15 bg-[#101318]/95 p-1.5 text-[#F4F5F7] shadow-[0_24px_60px_-14px_rgba(0,0,0,0.75)] backdrop-blur-xl transition-all duration-150"
          >
            <div className="mb-1 flex items-center justify-between border-b border-white/10 px-2 pb-1.5 pt-0.5">
              <span className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-zinc-400">
                20 Styles · 100 Fonts
              </span>
            </div>
            <div
              style={{ maxHeight: `${Math.max(180, menuPos.maxH - 30)}px` }}
              className="space-y-0.5 overflow-y-auto pr-1 [scrollbar-width:thin] [scrollbar-color:rgba(255,255,255,0.22)_transparent]"
            >
              {FONT_CATEGORIES.map((cat, idx) => {
                const isOpenCat = activeCategory === cat.category;
                const isFocusedCat = focusedCatIdx === idx && focusedFontIdx < 0;
                const hasSelected = selectedCategory === cat.category;
                const previewHead = cat.fonts[0];

                return (
                  <div
                    key={cat.category}
                    role="menuitem"
                    tabIndex={-1}
                    aria-haspopup="menu"
                    aria-expanded={isOpenCat}
                    onMouseEnter={() => {
                      if (isTouch) return;
                      openCategory(cat.category, idx);
                    }}
                    onClick={() => {
                      if (isTouch && activeCategory === cat.category) {
                        setActiveCategory(null);
                      } else {
                        openCategory(cat.category, idx);
                      }
                    }}
                    className={`flex cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left transition-colors ${
                      isOpenCat || isFocusedCat
                        ? "bg-white/15 text-white"
                        : "text-zinc-200 hover:bg-white/10"
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <span
                        className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                          cat.featured
                            ? "bg-acid-lime"
                            : isOpenCat
                              ? "bg-[#7FD1C2]"
                              : "bg-zinc-500"
                        }`}
                        aria-hidden="true"
                      />
                      <span
                        className="truncate text-[13px] leading-tight text-white/95"
                        style={{
                          fontFamily: previewHead ? `"${previewHead}", sans-serif` : undefined,
                          fontSynthesis: "none",
                        }}
                      >
                        {cat.category}
                      </span>
                      {hasSelected && (
                        <Star
                          className="h-3 w-3 shrink-0 fill-[#7FD1C2] text-[#7FD1C2]"
                          aria-label="Contains selected font"
                        />
                      )}
                      {cat.featured && (
                        <span className="shrink-0 rounded bg-acid-lime/15 px-1.5 py-0.5 text-[8.5px] font-mono font-semibold uppercase tracking-[0.06em] text-acid-lime">
                          Featured
                        </span>
                      )}
                    </div>
                    <ChevronRight className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
                  </div>
                );
              })}
            </div>

            {/* Flyout submenu listing the 5 fonts in the hovered/tapped category */}
            {activeCategoryData && (
              <div
                ref={flyoutRef}
                role="menu"
                aria-label={`${activeCategoryData.category} fonts`}
                onMouseEnter={clearCloseTimer}
                onMouseLeave={() => {
                  if (isTouch) return;
                  resetPreview();
                  scheduleClose();
                }}
                style={{
                  width: `${FLYOUT_WIDTH}px`,
                  textRendering: "optimizeLegibility",
                  WebkitFontSmoothing: "antialiased",
                  fontSynthesis: "none",
                }}
                className={`absolute top-0 rounded-xl border border-white/15 bg-[#0C0F14]/98 p-2 text-[#F4F5F7] shadow-[0_24px_60px_-14px_rgba(0,0,0,0.8)] backdrop-blur-xl ${
                  menuPos.flipLeft
                    ? "right-[calc(100%+8px)]"
                    : "left-[calc(100%+8px)]"
                }`}
              >
                <div className="mb-1.5 flex items-center justify-between border-b border-white/10 px-1.5 pb-1.5">
                  <span className="truncate font-mono text-[9.5px] uppercase tracking-[0.12em] text-[#7FD1C2]">
                    {activeCategoryData.category}
                  </span>
                  {activeCategoryData.featured && (
                    <span className="shrink-0 rounded bg-acid-lime/15 px-1.5 py-0.5 text-[8.5px] font-mono font-semibold uppercase tracking-[0.06em] text-acid-lime">
                      Featured
                    </span>
                  )}
                </div>
                <div
                  style={{ maxHeight: `${Math.max(200, menuPos.maxH - 28)}px` }}
                  className="space-y-1 overflow-y-auto pr-0.5 [scrollbar-width:thin] [scrollbar-color:rgba(255,255,255,0.22)_transparent]"
                >
                  {activeCategoryData.fonts.map((font, fIdx) => {
                    const isSelected =
                      font.toLowerCase() === selectedFont.toLowerCase();
                    const isFocused = focusedFontIdx === fIdx;
                    return (
                      <div
                        key={font}
                        role="menuitem"
                        tabIndex={-1}
                        data-font-idx={fIdx}
                        aria-current={isSelected ? "true" : undefined}
                        onMouseEnter={() => {
                          setFocusedFontIdx(fIdx);
                          schedulePreview(font);
                        }}
                        onMouseLeave={() => {
                          if (!isTouch) schedulePreview(null);
                        }}
                        onClick={() => handleSelectFont(font)}
                        className={`flex cursor-pointer flex-col gap-0.5 rounded-lg border px-3 py-2 transition-colors ${
                          isSelected
                            ? "border-[#7FD1C2]/60 bg-[#7FD1C2]/15 text-white"
                            : isFocused
                              ? "border-white/20 bg-white/12 text-white"
                              : "border-transparent bg-white/[0.03] text-zinc-100 hover:border-white/15 hover:bg-white/10"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className="truncate text-[24px] leading-[1.15] text-white"
                            style={{
                              fontFamily: `"${font}", sans-serif`,
                              fontSynthesis: "none",
                            }}
                          >
                            {sampleCopy}
                          </span>
                          {isSelected && (
                            <Star
                              className="h-3.5 w-3.5 shrink-0 fill-[#7FD1C2] text-[#7FD1C2]"
                              aria-label="Selected font"
                            />
                          )}
                        </div>
                        <span className="truncate font-mono text-[10px] tracking-wide text-zinc-400">
                          {font}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>,
          document.body
        )
      : null;

  return (
    <div
      ref={containerRef}
      className={`relative flex min-w-0 items-center ${className}`}
      onMouseEnter={() => {
        if (isTouch) return;
        clearCloseTimer();
        updatePosition();
        setMenuOpen(true);
      }}
      onMouseLeave={() => {
        if (isTouch) return;
        scheduleClose();
      }}
      onKeyDown={handleKeyDown}
    >
      <div
        ref={triggerRef}
        role="button"
        tabIndex={0}
        aria-haspopup="menu"
        aria-expanded={menuOpen}
        aria-label={`Font picker, current font ${selectedFont}`}
        onClick={() => {
          setMenuOpen((prev) => {
            const next = !prev;
            if (!next) {
              resetPreview();
              setActiveCategory(null);
            } else {
              updatePosition();
            }
            return next;
          });
        }}
        className={`no-pill group flex h-9 w-full min-w-0 cursor-pointer items-center justify-between gap-2 rounded-lg border border-white/15 bg-[#12161C] px-2.5 text-[11px] font-medium text-[#F4F5F7] shadow-sm transition-colors hover:border-white/30 hover:bg-[#192029] focus:outline-none focus:ring-2 focus:ring-[#7FD1C2]/45 ${triggerClassName}`}
        style={{ borderRadius: "8px" }}
      >
        <span className="flex min-w-0 items-center gap-1.5">
          <Type className="h-3.5 w-3.5 shrink-0 text-[#7FD1C2]" />
          <span className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-zinc-400">
            Font
          </span>
          <span className="h-3 w-px shrink-0 bg-white/15" />
          <span
            className="truncate text-[12px] font-medium text-white"
            style={{
              fontFamily: `"${selectedFont}", sans-serif`,
              fontSynthesis: "none",
            }}
          >
            {selectedFont}
          </span>
        </span>
        <ChevronDown className="h-3.5 w-3.5 shrink-0 text-zinc-400 transition-transform group-aria-expanded:rotate-180" />
      </div>

      {portalMenu}
    </div>
  );
}
