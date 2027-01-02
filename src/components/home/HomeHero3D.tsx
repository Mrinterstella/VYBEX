"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowRight, RotateCw, SlidersHorizontal } from "lucide-react";
import { RealisticTeeStudio } from "@/components/garment/RealisticTeeStudio";
import type { PrintSide } from "@/lib/types";

export function HomeHero3D() {
  const [isDark, setIsDark] = useState(true);
  const [fitCode, setFitCode] = useState<"regular" | "oversized">("oversized");
  const [side, setSide] = useState<PrintSide>("front");

  return (
    <section className="relative vx-bg-showroom-hero text-vx-ink border-b border-vx-border overflow-hidden">
      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-14 lg:pt-16 lg:pb-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-center">
          {/* Editorial Copy */}
          <div className="lg:col-span-6 space-y-7 animate-fade-up">
            <div className="inline-flex items-center gap-2.5 border border-vx-border bg-vx-surface/90 backdrop-blur px-3.5 py-1.5 font-mono text-[11px] uppercase tracking-[0.2em] text-vx-ink">
              <span className="w-2 h-2 rounded-full bg-vx-accent" />
              VYBEX 3D Apparel Studio · Roll DTF
            </div>

            <h1 className="font-display text-5xl sm:text-6xl lg:text-7xl font-bold tracking-tight leading-[0.96] text-vx-heading">
              FUTURE-READY
              <span className="block metallic-text mt-1">CUSTOM STREETWEAR.</span>
            </h1>

            <p className="text-base sm:text-lg text-vx-muted max-w-xl leading-relaxed">
              Explore our <strong className="text-vx-heading">Regular &amp; Oversized</strong>{" "}
              cotton tees in interactive 3D. Place front &amp; back artwork with live DPI
              inspection and direct WhatsApp studio confirmation.
            </p>

            <div className="flex flex-col sm:flex-row gap-3.5">
              <Link
                href={`/customizer?color=${isDark ? "black" : "white"}&fit=${fitCode}`}
                className="inline-flex items-center justify-center gap-2.5 px-7 py-4 bg-vx-accent text-vx-accent-ink font-mono text-xs font-bold uppercase tracking-[0.16em] hover:opacity-90 transition-opacity rounded-[var(--vx-radius)]"
              >
                <SlidersHorizontal className="w-4 h-4" />
                Launch 3D Customizer
              </Link>
              <Link
                href="/shop"
                className="inline-flex items-center justify-center gap-2.5 px-7 py-4 border border-vx-border-strong bg-vx-surface text-vx-ink font-mono text-xs uppercase tracking-[0.16em] hover:bg-vx-surface-2 transition-colors rounded-[var(--vx-radius)]"
              >
                Explore Collection <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            <div className="grid grid-cols-3 gap-4 pt-4 border-t border-vx-border max-w-md font-mono text-[11px]">
              <div>
                <div className="text-vx-muted uppercase">Silhouettes</div>
                <div className="font-bold text-vx-heading mt-0.5">Regular / Oversized</div>
              </div>
              <div>
                <div className="text-vx-muted uppercase">Colourways</div>
                <div className="font-bold text-vx-heading mt-0.5">Black / Pearl White</div>
              </div>
              <div>
                <div className="text-vx-muted uppercase">Sizes</div>
                <div className="font-bold text-vx-heading mt-0.5">S – XXL</div>
              </div>
            </div>
          </div>

          {/* Interactive 3D Hero Stage */}
          <div className="lg:col-span-6">
            <div className="relative border border-vx-border bg-vx-surface rounded-[var(--vx-radius)] p-4 sm:p-6 shadow-editorial">
              <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.18em] text-vx-muted mb-2">
                <span className="flex items-center gap-1.5">
                  <RotateCw className="w-3 h-3 text-vx-accent" />
                  Drag or Swipe to Rotate 360°
                </span>
                <span className="text-vx-heading font-semibold">
                  {fitCode.toUpperCase()} · {isDark ? "OBSIDIAN" : "PEARL WHITE"}
                </span>
              </div>

              <div
                className={`h-[380px] sm:h-[460px] w-full rounded-[var(--vx-radius)] border transition-colors duration-200 ${
                  isDark ? "vx-stage-black border-[#E4E4C7]" : "vx-stage-white border-[#1E3A6D]"
                }`}
              >
                <RealisticTeeStudio
                  isDark={isDark}
                  fitCode={fitCode}
                  activeSide={side}
                />
              </div>

              {/* Quick Interactive Controls */}
              <div className="mt-3 pt-3 border-t border-vx-border flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    data-no-star-border="true"
                    onClick={() => setIsDark(true)}
                    className={`px-3 py-1.5 font-mono text-[11px] uppercase border transition-colors ${
                      isDark
                        ? "border-vx-heading bg-vx-heading text-vx-bg font-bold"
                        : "border-vx-border bg-vx-surface-2 text-vx-ink hover:border-vx-border-strong"
                    }`}
                  >
                    Black
                  </button>
                  <button
                    type="button"
                    data-no-star-border="true"
                    onClick={() => setIsDark(false)}
                    className={`px-3 py-1.5 font-mono text-[11px] uppercase border transition-colors ${
                      !isDark
                        ? "border-vx-heading bg-vx-heading text-vx-bg font-bold"
                        : "border-vx-border bg-vx-surface-2 text-vx-ink hover:border-vx-border-strong"
                    }`}
                  >
                    White
                  </button>
                </div>

                <div className="flex items-center gap-1.5">
                  {(["regular", "oversized"] as const).map((f) => (
                    <button
                      key={f}
                      type="button"
                      data-no-star-border="true"
                      onClick={() => setFitCode(f)}
                      className={`px-3 py-1.5 font-mono text-[11px] uppercase border transition-colors ${
                        fitCode === f
                          ? "border-vx-accent bg-vx-accent text-vx-accent-ink font-bold"
                          : "border-vx-border bg-vx-surface-2 text-vx-ink hover:border-vx-border-strong"
                      }`}
                    >
                      {f}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  data-no-star-border="true"
                  onClick={() => setSide((s) => (s === "front" ? "back" : "front"))}
                  className="px-3 py-1.5 font-mono text-[11px] uppercase border border-vx-border bg-vx-surface-2 text-vx-ink hover:border-vx-heading transition-colors"
                >
                  Flip: {side === "front" ? "Back" : "Front"}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
