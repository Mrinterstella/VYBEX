"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { SlidersHorizontal } from "lucide-react";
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
    const popW = 248;
    const popH = 126;
    const pad = 10;
    let left = rect.right - popW;
    if (left < pad) left = Math.max(pad, Math.min(window.innerWidth - popW - pad, rect.left));
    let top = rect.bottom + 8;
    if (top + popH > window.innerHeight - pad) {
      top = Math.max(pad, rect.top - popH - 8);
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

  function applyStep(nextStep: number, commit: boolean) {
    const clamped = Math.max(0, Math.min(4, Math.round(nextStep)));
    if (!isStepAvailable(fontFamily, clamped)) return;
    const nextResolved = resolveFontThickness(fontFamily, clamped);
    loadGoogleFont(fontFamily, nextResolved.fontWeight);
    if (commit) {
      onPreview?.(null);
      onChange(clamped);
    } else {
      onPreview?.(clamped);
    }
  }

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
        className={`flex h-9 w-9 items-center justify-center rounded-full border transition-colors focus:outline-none focus:ring-2 focus:ring-[#7FD1C2]/50 ${
          open
            ? "border-[#7FD1C2] bg-[#7FD1C2] text-[#0C0F14]"
            : "border-white/15 bg-[#12161C] text-zinc-200 hover:border-white/35 hover:bg-[#1A2029]"
        }`}
      >
        <SlidersHorizontal className="h-3.5 w-3.5" />
      </button>

      {hoverTip && !open && (
        <span
          role="tooltip"
          className="pointer-events-none absolute bottom-[calc(100%+6px)] right-0 z-50 whitespace-nowrap rounded-md border border-white/15 bg-[#0C0F14] px-2 py-1 font-mono text-[10px] text-zinc-100 shadow-lg"
        >
          Thickness · {resolved.label}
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
                width: "248px",
                zIndex: 9999,
              }}
              className="rounded-xl border border-white/15 bg-[#101318]/98 p-3 text-[#F4F5F7] shadow-[0_20px_50px_-12px_rgba(0,0,0,0.8)] backdrop-blur-xl"
            >
              <div className="mb-2 flex items-center justify-between">
                <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-zinc-400">
                  Thickness
                </span>
                <span className="font-mono text-[10px] font-bold text-[#7FD1C2]">
                  {resolved.label}
                </span>
              </div>

              <input
                type="range"
                min={singleWeight ? 2 : 0}
                max={4}
                step={1}
                value={Math.max(singleWeight ? 2 : 0, currentStep)}
                aria-label="Font thickness step"
                onChange={(e) => applyStep(Number(e.target.value), false)}
                onMouseUp={(e) => applyStep(Number((e.target as HTMLInputElement).value), true)}
                onTouchEnd={(e) => applyStep(Number((e.target as HTMLInputElement).value), true)}
                onKeyUp={(e) => {
                  if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)) {
                    applyStep(Number((e.target as HTMLInputElement).value), true);
                  }
                }}
                className="w-full accent-[#7FD1C2] cursor-pointer"
              />

              <div className="mt-2 grid grid-cols-5 gap-1">
                {THICKNESS_STEPS.map((label, idx) => {
                  const available = isStepAvailable(fontFamily, idx);
                  const active = resolved.step === idx;
                  return (
                    <button
                      key={label}
                      type="button"
                      disabled={!available}
                      title={available ? label : "Not available for this font"}
                      aria-label={available ? label : `${label} (not available for this font)`}
                      onMouseEnter={() => {
                        if (available) applyStep(idx, false);
                      }}
                      onMouseLeave={() => onPreview?.(null)}
                      onClick={() => applyStep(idx, true)}
                      className={`no-pill rounded px-1 py-1 text-center font-mono text-[9px] transition-colors focus:outline-none focus:ring-1 focus:ring-[#7FD1C2] ${
                        !available
                          ? "cursor-not-allowed text-zinc-600 opacity-50"
                          : active
                            ? "bg-[#7FD1C2] font-bold text-[#0C0F14]"
                            : "bg-white/5 text-zinc-300 hover:bg-white/15"
                      }`}
                      style={{ borderRadius: "6px" }}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>

              {singleWeight && (
                <p className="mt-2 font-mono text-[9px] leading-snug text-zinc-400">
                  Single-weight face: Thin &amp; Light unavailable. Bold &amp; Heavy apply subtle rounded weight.
                </p>
              )}
            </div>,
            document.body
          )
        : null}
    </div>
  );
}
