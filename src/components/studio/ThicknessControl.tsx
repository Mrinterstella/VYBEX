"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { SlidersHorizontal } from "lucide-react";
import JellyRadio from "@/components/ui/JellyRadio";
import { useVybexTheme } from "@/components/ThemeProvider";
import {
  THICKNESS_STEPS,
  isSingleWeightFont,
  isStepAvailable,
  loadGoogleFont,
  resolveFontThickness,
} from "@/lib/fonts";

interface ThicknessControlProps {
  fontFamily: string;
  value: number; // 0..4
  onChange: (step: number) => void;
  onPreview?: (step: number | null) => void;
  className?: string;
}

export default function ThicknessControl({
  fontFamily,
  value,
  onChange,
  onPreview,
  className = "",
}: ThicknessControlProps) {
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const [mounted, setMounted] = useState(false);
  const [open, setOpen] = useState(false);
  const [hoverTip, setHoverTip] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number }>({ top: 0, left: 0 });

  useEffect(() => {
    setMounted(true);
  }, []);

  const { theme } = useVybexTheme();
  const isLight = theme === "light";

  const currentStep = Math.max(0, Math.min(4, Math.round(value)));
  const singleWeight = isSingleWeightFont(fontFamily);
  const resolved = resolveFontThickness(fontFamily, currentStep);

  const updatePos = useCallback(() => {
    if (!triggerRef.current || typeof window === "undefined") return;
    const rect = triggerRef.current.getBoundingClientRect();
    const popW = Math.min(340, window.innerWidth - 20);
    const measuredH = popoverRef.current?.offsetHeight || 118;
    const pad = 10;
    let left = rect.right - popW;
    if (left < pad) left = Math.max(pad, Math.min(window.innerWidth - popW - pad, rect.left));
    let top = rect.bottom + 10;
    if (top + measuredH > window.innerHeight - pad) {
      top = Math.max(pad, rect.top - measuredH - 10);
    }
    setPos({ top, left });
  }, []);

  useEffect(() => {
    if (!open) return;
    updatePos();
    const onOutside = (e: PointerEvent) => {
      const target = e.target as Node;
      if (!triggerRef.current?.contains(target) && !popoverRef.current?.contains(target)) {
        onPreview?.(null);
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onPreview?.(null);
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    const onReposition = () => updatePos();
    document.addEventListener("pointerdown", onOutside);
    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", onReposition);
    window.addEventListener("scroll", onReposition, true);
    return () => {
      document.removeEventListener("pointerdown", onOutside);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onReposition);
      window.removeEventListener("scroll", onReposition, true);
    };
  }, [open, updatePos, onPreview]);

  const radioItems = useMemo(
    () =>
      THICKNESS_STEPS.map((label, idx) => {
        const available = isStepAvailable(fontFamily, idx);
        return {
          value: String(idx),
          label,
          disabled: !available,
          title: available ? label : "Not available for this font",
        };
      }),
    [fontFamily]
  );

  const handleSelect = useCallback(
    (stepStr: string) => {
      const clamped = Math.max(0, Math.min(4, Math.round(Number(stepStr))));
      if (!isStepAvailable(fontFamily, clamped)) return;
      const nextResolved = resolveFontThickness(fontFamily, clamped);
      loadGoogleFont(fontFamily, nextResolved.fontWeight);
      onPreview?.(null);
      onChange(clamped);
    },
    [fontFamily, onChange, onPreview]
  );

  return (
    <div className={`relative inline-flex shrink-0 ${className}`}>
      <button
        ref={triggerRef}
        type="button"
        aria-label={`Thickness: ${resolved.label}`}
        aria-haspopup="dialog"
        aria-expanded={open}
        onMouseEnter={() => setHoverTip(true)}
        onMouseLeave={() => setHoverTip(false)}
        onFocus={() => setHoverTip(true)}
        onBlur={() => setHoverTip(false)}
        onClick={() => {
          setOpen((prev) => {
            const next = !prev;
            if (!next) onPreview?.(null);
            else updatePos();
            return next;
          });
        }}
        data-no-star-border="true"
        className={`no-pill flex h-[38px] items-center justify-between gap-2 rounded-[var(--vx-radius)] border px-3 font-mono text-[11px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-vx-accent ${
          open
            ? "border-vx-accent bg-vx-accent text-vx-accent-ink"
            : "border-vx-border-strong bg-vx-surface text-vx-ink hover:border-vx-heading hover:bg-vx-surface-2"
        }`}
      >
        <span className="inline-flex items-center gap-1.5">
          <SlidersHorizontal className={`h-3.5 w-3.5 ${open ? "text-vx-accent-ink" : "text-vx-accent"}`} />
          <span className="uppercase tracking-wider">Thickness</span>
        </span>
        <span className={open ? "font-bold text-vx-accent-ink" : "font-semibold text-vx-muted"}>
          {resolved.label}
        </span>
      </button>

      {hoverTip && !open && (
        <span
          role="tooltip"
          className="pointer-events-none absolute bottom-[calc(100%+6px)] right-0 z-50 whitespace-nowrap rounded-[var(--vx-radius-sm)] border border-vx-border-strong bg-vx-surface px-2 py-1 font-mono text-[10px] text-vx-ink shadow-md"
        >
          Adjust text stroke weight ({resolved.label})
        </span>
      )}

      {mounted && open
        ? createPortal(
            <div
              ref={popoverRef}
              role="dialog"
              aria-label="Text thickness"
              style={{
                position: "fixed",
                top: `${pos.top}px`,
                left: `${pos.left}px`,
                zIndex: 9999,
                overflow: "visible",
              }}
              className="max-w-[calc(100vw-20px)] rounded-[var(--vx-radius)] border border-vx-border-strong bg-vx-surface p-3 text-vx-ink shadow-xl"
            >
              <div className="mb-2 flex items-center justify-between gap-4 px-1">
                <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-vx-muted">
                  Thickness
                </span>
                <span className="font-mono text-[10px] font-bold text-vx-accent">
                  {resolved.label}
                </span>
              </div>

              <div className="overflow-x-auto overflow-y-visible no-scrollbar">
                <JellyRadio
                  items={radioItems}
                  value={String(resolved.step)}
                  onChange={handleSelect}
                  ariaLabel="Font thickness"
                  size="sm"
                  chipColor={isLight ? "#F0ECE4" : "#242432"}
                  activeColor={isLight ? "#8C4A32" : "#D4B475"}
                  textColor={isLight ? "#181512" : "#EFE3C8"}
                  activeTextColor={isLight ? "#FAF8F4" : "#0C0C10"}
                  gap={6}
                  radius={isLight ? 4 : 12}
                  swell={0.14}
                  barge={4}
                  shrink={0.04}
                  jelly={0.85}
                  bounce={0.2}
                  stagger={16}
                  stiffness={580}
                />
              </div>

              {singleWeight && (
                <p className="mt-2 px-1 font-mono text-[9.5px] leading-snug text-vx-muted">
                  Thin &amp; Light unavailable for this single-weight font.
                </p>
              )}
            </div>,
            document.body
          )
        : null}
    </div>
  );
}
