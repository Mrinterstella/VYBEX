"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { SlidersHorizontal } from "lucide-react";
import JellyRadio from "@/components/ui/JellyRadio";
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

  const currentStep = Math.max(0, Math.min(4, Math.round(value)));
  const singleWeight = isSingleWeightFont(fontFamily);
  const resolved = resolveFontThickness(fontFamily, currentStep);

  const updatePos = useCallback(() => {
    if (!triggerRef.current || typeof window === "undefined") return;
    const rect = triggerRef.current.getBoundingClientRect();
    const popW = Math.min(340, window.innerWidth - 20);
    const popH = 112;
    const pad = 10;
    let left = rect.right - popW;
    if (left < pad) left = Math.max(pad, Math.min(window.innerWidth - popW - pad, rect.left));
    let top = rect.bottom + 10;
    if (top + popH > window.innerHeight - pad) {
      top = Math.max(pad, rect.top - popH - 10);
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
        className={`no-pill flex h-[38px] items-center justify-between gap-2 rounded-[10px] border px-3 font-mono text-[11px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7FD1C2] ${
          open
            ? "border-[#111318] bg-[#111318] text-white"
            : "border-white/15 bg-[#16161b] text-[#f5f5f5] hover:border-white/35 hover:bg-[#222229]"
        }`}
      >
        <span className="inline-flex items-center gap-1.5">
          <SlidersHorizontal className="h-3.5 w-3.5 text-[#7FD1C2]" />
          <span className="uppercase tracking-wider">Thickness</span>
        </span>
        <span className={open ? "text-[#7FD1C2] font-bold" : "text-zinc-300 font-semibold"}>
          {resolved.label}
        </span>
      </button>

      {hoverTip && !open && (
        <span
          role="tooltip"
          className="pointer-events-none absolute bottom-[calc(100%+6px)] right-0 z-50 whitespace-nowrap rounded-md border border-white/15 bg-[#0C0F14] px-2 py-1 font-mono text-[10px] text-zinc-100 shadow-lg"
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
              className="max-w-[calc(100vw-20px)] rounded-2xl border border-white/15 bg-[#141419]/98 p-3 text-[#f5f5f5] shadow-[0_20px_50px_-12px_rgba(0,0,0,0.8)] backdrop-blur-xl"
            >
              <div className="mb-2 flex items-center justify-between gap-4 px-1">
                <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-zinc-400">
                  Thickness
                </span>
                <span className="font-mono text-[10px] font-bold text-[#7FD1C2]">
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
                  chipColor="#222229"
                  activeColor="#f5f5f5"
                  textColor="#f5f5f5"
                  activeTextColor="#18181b"
                  gap={6}
                  radius={15}
                  swell={0.18}
                  barge={5}
                  shrink={0.05}
                  jelly={1}
                  bounce={0.25}
                  stagger={18}
                  stiffness={580}
                />
              </div>

              {singleWeight && (
                <p className="mt-2 px-1 font-mono text-[9.5px] leading-snug text-zinc-400">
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
