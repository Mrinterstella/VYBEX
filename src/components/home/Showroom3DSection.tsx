"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Layers, SlidersHorizontal } from "lucide-react";
import { RealisticTeeStudio } from "@/components/garment/RealisticTeeStudio";
import type { PrintSide } from "@/lib/types";

export function Showroom3DSection() {
  const [isDark, setIsDark] = useState(false);
  const [fitCode, setFitCode] = useState<"regular" | "oversized">("regular");
  const [side, setSide] = useState<PrintSide>("front");
  const [showGuide, setShowGuide] = useState(true);

  return (
    <section className="py-20 vx-bg-showroom-dark text-vx-ink border-y border-vx-border">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          {/* 3D Showroom Stage */}
          <div className="lg:col-span-7 order-2 lg:order-1">
            <div className="border border-vx-border bg-vx-surface rounded-[var(--vx-radius)] p-5 sm:p-8 shadow-editorial">
              <div className="flex items-center justify-between font-mono text-[11px] uppercase tracking-wider text-vx-muted mb-3">
                <span>Interactive 3D Showroom</span>
                <span className="text-vx-heading font-semibold">
                  {side.toUpperCase()} · {fitCode.toUpperCase()}
                </span>
              </div>

              <div
                className={`h-[360px] sm:h-[440px] w-full rounded-[var(--vx-radius)] border transition-colors duration-200 ${
                  isDark ? "vx-stage-black border-[#E4E4C7]" : "vx-stage-white border-[#1E3A6D]"
                }`}
              >
                <RealisticTeeStudio
                  isDark={isDark}
                  fitCode={fitCode}
                  activeSide={side}
                  showPrintGuide={showGuide}
                />
              </div>
            </div>
          </div>

          {/* Showroom Controls & Specs */}
          <div className="lg:col-span-5 order-1 lg:order-2 space-y-6">
            <div>
              <div className="font-mono text-[11px] uppercase tracking-[0.22em] text-vx-muted mb-2">
                02. Interactive Showroom
              </div>
              <h2 className="font-display text-3xl sm:text-4xl font-bold text-vx-heading">
                Inspect Fit, Drape &amp; Print Zones in 3D
              </h2>
              <p className="text-sm text-vx-muted mt-3 leading-relaxed">
                Compare our structured Regular silhouette against the boxy dropped-shoulder
                Oversized cut. Toggle front/back views and DTF print guides before opening
                the studio customizer.
              </p>
            </div>

            <div className="space-y-4 bg-vx-surface text-vx-ink border border-vx-border rounded-[var(--vx-radius)] p-5 shadow-editorial">
              <div>
                <div className="font-mono text-[11px] uppercase text-vx-muted mb-2">
                  Garment Colour
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    data-no-star-border="true"
                    onClick={() => setIsDark(true)}
                    className={`py-2.5 px-3 border font-mono text-xs uppercase flex items-center justify-center gap-2 transition-colors ${
                      isDark
                        ? "border-vx-heading bg-vx-heading text-vx-bg font-bold"
                        : "border-vx-border bg-vx-surface-2 text-vx-ink hover:border-vx-border-strong"
                    }`}
                  >
                    <span className="w-3 h-3 rounded-full bg-[#181512] border border-vx-border-strong" />
                    Obsidian Black
                  </button>
                  <button
                    type="button"
                    data-no-star-border="true"
                    onClick={() => setIsDark(false)}
                    className={`py-2.5 px-3 border font-mono text-xs uppercase flex items-center justify-center gap-2 transition-colors ${
                      !isDark
                        ? "border-vx-heading bg-vx-heading text-vx-bg font-bold"
                        : "border-vx-border bg-vx-surface-2 text-vx-ink hover:border-vx-border-strong"
                    }`}
                  >
                    <span className="w-3 h-3 rounded-full bg-[#FAF8F4] border border-vx-heading" />
                    Pearl White
                  </button>
                </div>
              </div>

              <div>
                <div className="font-mono text-[11px] uppercase text-vx-muted mb-2">
                  Silhouette
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {(["regular", "oversized"] as const).map((f) => (
                    <button
                      key={f}
                      type="button"
                      data-no-star-border="true"
                      onClick={() => setFitCode(f)}
                      className={`py-2.5 px-3 border font-mono text-xs uppercase transition-colors ${
                        fitCode === f
                          ? "border-vx-accent bg-vx-accent text-vx-accent-ink font-bold"
                          : "border-vx-border bg-vx-surface-2 text-vx-ink hover:border-vx-border-strong"
                      }`}
                    >
                      {f === "regular" ? "Regular Fit" : "Oversized Fit"}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="flex gap-2">
                  {(["front", "back"] as const).map((s) => (
                    <button
                      key={s}
                      type="button"
                      data-no-star-border="true"
                      onClick={() => setSide(s)}
                      className={`px-3 py-1.5 border font-mono text-xs uppercase transition-colors ${
                        side === s
                          ? "border-vx-heading bg-vx-heading text-vx-bg font-bold"
                          : "border-vx-border bg-vx-surface-2 text-vx-ink hover:border-vx-border-strong"
                      }`}
                    >
                      {s}
                    </button>
                  ))}
                </div>

                <label className="flex items-center gap-2 font-mono text-xs text-vx-ink cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showGuide}
                    onChange={(e) => setShowGuide(e.target.checked)}
                    className="accent-vx-accent"
                  />
                  <Layers className="w-3.5 h-3.5 text-vx-accent" />
                  Print Zone Guide
                </label>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <Link
                href={`/customizer?color=${isDark ? "black" : "white"}&fit=${fitCode}`}
                className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3.5 bg-vx-accent text-vx-accent-ink font-mono text-xs font-bold uppercase tracking-wider rounded-[var(--vx-radius)] hover:opacity-90 transition-opacity"
              >
                <SlidersHorizontal className="w-4 h-4" />
                Customize This Fit
              </Link>
              <Link
                href="/size-guide"
                className="inline-flex items-center justify-center gap-1.5 px-5 py-3.5 border border-vx-border-strong bg-vx-surface font-mono text-xs uppercase tracking-wider text-vx-ink rounded-[var(--vx-radius)] hover:bg-vx-surface-2 transition-colors"
              >
                Size Guide <ArrowUpRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
