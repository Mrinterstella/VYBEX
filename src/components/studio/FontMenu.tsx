"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import GlideSelect from "@/components/ui/GlideSelect";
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

const PREVIEW_DEBOUNCE_MS = 40;

export default function FontMenu({
  selectedFont,
  onSelectFont,
  onPreviewFont,
  className = "",
}: FontMenuProps) {
  const previewTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [isTouch, setIsTouch] = useState(false);

  const selectedCategoryName = useMemo(
    () => findCategoryForFont(selectedFont) ?? FONT_CATEGORIES[0]?.category ?? "Dripping / horror",
    [selectedFont]
  );

  const [activeCategory, setActiveCategory] = useState<string>(selectedCategoryName);

  // Keep Style selector synced when user switches text layers or undo/redo changes font
  useEffect(() => {
    setActiveCategory(selectedCategoryName);
  }, [selectedCategoryName]);

  // Ensure selected font and its category are lazily loaded
  useEffect(() => {
    if (selectedFont) loadGoogleFont(selectedFont);
  }, [selectedFont]);

  useEffect(() => {
    if (activeCategory) loadCategoryFonts(activeCategory);
  }, [activeCategory]);

  // Detect touch/coarse pointers so hover preview never hijacks taps
  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(hover: none), (pointer: coarse)");
    const update = () => setIsTouch(mq.matches);
    update();
    mq.addEventListener?.("change", update);
    return () => mq.removeEventListener?.("change", update);
  }, []);

  useEffect(() => {
    return () => {
      if (previewTimerRef.current) clearTimeout(previewTimerRef.current);
    };
  }, []);

  const schedulePreview = useCallback(
    (font: string | null) => {
      if (isTouch) return;
      if (previewTimerRef.current) clearTimeout(previewTimerRef.current);
      if (!font) {
        onPreviewFont?.(null);
        return;
      }
      previewTimerRef.current = setTimeout(() => {
        loadGoogleFont(font);
        onPreviewFont?.(font);
      }, PREVIEW_DEBOUNCE_MS);
    },
    [isTouch, onPreviewFont]
  );

  const currentCategoryData = useMemo(
    () =>
      FONT_CATEGORIES.find((c) => c.category === activeCategory) ??
      FONT_CATEGORIES[0],
    [activeCategory]
  );

  const styleOptions = useMemo(
    () =>
      FONT_CATEGORIES.map((cat) => ({
        value: cat.category,
        label: cat.category,
        tag: cat.featured ? "Featured" : undefined,
      })),
    []
  );

  const fontOptions = useMemo(
    () =>
      (currentCategoryData?.fonts ?? []).map((font) => ({
        value: font,
        label: (
          <span
            style={{
              fontFamily: `"${font}", sans-serif`,
              fontSize: "19px",
              lineHeight: 1.15,
              fontSynthesis: "none",
            }}
          >
            {font}
          </span>
        ),
      })),
    [currentCategoryData]
  );

  const handleStyleChange = useCallback(
    (nextCategory: string) => {
      setActiveCategory(nextCategory);
      loadCategoryFonts(nextCategory);
      const cat = FONT_CATEGORIES.find((c) => c.category === nextCategory);
      const firstFont = cat?.fonts[0];
      if (firstFont) {
        if (previewTimerRef.current) clearTimeout(previewTimerRef.current);
        onPreviewFont?.(null);
        loadGoogleFont(firstFont);
        onSelectFont(firstFont);
      }
    },
    [onPreviewFont, onSelectFont]
  );

  const handleFontChange = useCallback(
    (nextFont: string) => {
      if (previewTimerRef.current) clearTimeout(previewTimerRef.current);
      onPreviewFont?.(null);
      loadGoogleFont(nextFont);
      onSelectFont(nextFont);
    },
    [onPreviewFont, onSelectFont]
  );

  return (
    <div className={`grid grid-cols-1 sm:grid-cols-2 gap-2 w-full min-w-0 ${className}`}>
      {/* Style GlideSelect (20 styles, Dripping / horror first with Featured tag) */}
      <div className="min-w-0 space-y-1">
        <span className="block font-mono text-[10px] uppercase tracking-wider text-steel">
          Style
        </span>
        <GlideSelect
          size="md"
          maxHeight="60vh"
          menuWidth={240}
          ariaLabel="Font style"
          options={styleOptions}
          value={activeCategory}
          surfaceColor="#16161b"
          highlightColor="#2c2c35"
          textColor="#f5f5f5"
          accentColor="#7FD1C2"
          className="w-full"
          onOpenChange={(open) => {
            if (open) loadCategoryPreviewHeads();
            else schedulePreview(null);
          }}
          onActiveChange={(val) => {
            if (!val) {
              schedulePreview(null);
              return;
            }
            const cat = FONT_CATEGORIES.find((c) => c.category === val);
            if (cat?.fonts[0]) {
              schedulePreview(cat.fonts[0]);
            }
          }}
          onChange={handleStyleChange}
        />
      </div>

      {/* Font GlideSelect (5 fonts in chosen style, rendered in own typeface, Star on selected) */}
      <div className="min-w-0 space-y-1">
        <span className="block font-mono text-[10px] uppercase tracking-wider text-steel">
          Font
        </span>
        <GlideSelect
          size="md"
          maxHeight="60vh"
          menuWidth={256}
          align="right"
          ariaLabel="Font family"
          options={fontOptions}
          value={
            currentCategoryData?.fonts.includes(selectedFont)
              ? selectedFont
              : currentCategoryData?.fonts[0]
          }
          surfaceColor="#16161b"
          highlightColor="#2c2c35"
          textColor="#f5f5f5"
          accentColor="#7FD1C2"
          className="w-full"
          onOpenChange={(open) => {
            if (open) loadCategoryFonts(activeCategory);
            else schedulePreview(null);
          }}
          onActiveChange={(val) => {
            schedulePreview(val);
          }}
          onChange={handleFontChange}
          renderValue={(opt) => (
            <span
              className="block truncate"
              style={{
                fontFamily: `"${opt.value}", sans-serif`,
                fontSize: "14px",
                lineHeight: 1.2,
                fontSynthesis: "none",
              }}
            >
              {opt.value}
            </span>
          )}
        />
      </div>
    </div>
  );
}
