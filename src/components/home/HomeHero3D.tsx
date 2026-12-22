"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowRight, RotateCw, Sparkles } from "lucide-react";
import { RealisticTeeStudio } from "@/components/garment/RealisticTeeStudio";
import type { PrintSide } from "@/lib/types";

export function HomeHero3D() {
  const [isDark, setIsDark] = useState(true);
  const [fitCode, setFitCode] = useState<"regular" | "oversized">("oversized");
  const [side, setSide] = useState<PrintSide>("front");

  return (
    <section className="relative bg-pearl-studio text-obsidian border-b border-border-light overflow-hidden">
      <div className="absolute inset-0 bg-grid-pattern opacity-70 pointer-events-none" />

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-14 lg:pt-16 lg:pb-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-center">
          {/* Editorial Copy */}
          <div className="lg:col-span-6 space-y-7 animate-fade-up">
            <div className="inline-flex items-center gap-2.5 border border-border-light bg-white/85 backdrop-blur px-3.5 py-1.5 font-mono text-[11px] uppercase tracking-[0.2em] text-obsidian shadow-editorial">
              <span className="w-2 h-2 rounded-full bg-acid-lime border border-obsidian" />
              VYBEX 3D Apparel Studio // Roll DTF
            </div>

            <h1 className="font-display text-5xl sm:text-6xl lg:text-7xl font-bold tracking-tight leading-[0.96]">
              FUTURE-READY
              <span className="block metallic-text mt-1">CUSTOM STREETWEAR.</span>
            </h1>

            <p className="text-base sm:text-lg text-ash max-w-xl leading-relaxed">
              Explore our <strong className="text-obsidian">Regular &amp; Oversized</strong>{" "}
              cotton tees in interactive 3D. Place front &amp; back artwork with live DPI
              inspection and direct WhatsApp studio confirmation.
            </p>

            <div className="flex flex-col sm:flex-row gap-3.5">
              <Link
                href={`/customizer?color=${isDark ? "black" : "white"}&fit=${fitCode}`}
                className="inline-flex items-center justify-center gap-2.5 px-7 py-4 bg-obsidian text-pearl font-mono text-xs uppercase tracking-[0.16em] hover:bg-charcoal transition-colors shadow-elevated"
              >
                <Sparkles className="w-4 h-4 text-acid-lime" />
                Launch 3D Customizer
              </Link>
              <Link
                href="/shop"
                className="inline-flex items-center justify-center gap-2.5 px-7 py-4 border border-obsidian bg-white/80 text-obsidian font-mono text-xs uppercase tracking-[0.16em] hover:bg-obsidian hover:text-pearl transition-colors"
              >
                Explore Collection <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            <div className="grid grid-cols-3 gap-4 pt-3 border-t border-border-light max-w-md font-mono text-[11px]">
              <div>
                <div className="text-steel uppercase">Silhouettes</div>
                <div className="font-bold text-obsidian mt-0.5">Regular / Oversized</div>
              </div>
              <div>
                <div className="text-steel uppercase">Colourways</div>
                <div className="font-bold text-obsidian mt-0.5">Black / Pearl White</div>
              </div>
              <div>
                <div className="text-steel uppercase">Sizes</div>
                <div className="font-bold text-obsidian mt-0.5">S – XXL</div>
              </div>
            </div>
          </div>

          {/* Interactive 3D Hero Stage */}
          <div className="lg:col-span-6">
            <div className="relative border border-border-light bg-chrome-surface shadow-pearl p-4 sm:p-6">
              <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.18em] text-steel mb-2">
                <span className="flex items-center gap-1.5">
                  <RotateCw className="w-3 h-3 text-obsidian" />
                  Drag or Swipe to Rotate 360°
                </span>
                <span className="text-obsidian font-semibold">
                  {fitCode.toUpperCase()} · {isDark ? "OBSIDIAN" : "PEARL WHITE"}
                </span>
              </div>

              <div
                className={`h-[380px] sm:h-[460px] w-full rounded-xl transition-colors duration-200 ${
                  isDark ? "bg-[#FBE9C7]" : ""
                }`}
              >
                <RealisticTeeStudio
                  isDark={isDark}
                  fitCode={fitCode}
                  activeSide={side}
                />
              </div>

              {/* Quick Interactive Controls */}
              <div className="mt-3 pt-3 border-t border-border-light flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setIsDark(true)}
                    className={`px-3 py-1.5 font-mono text-[11px] uppercase border transition-colors ${
                      isDark
                        ? "border-obsidian bg-obsidian text-pearl"
                        : "border-border-light bg-white text-obsidian"
                    }`}
                  >
                    Black
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsDark(false)}
                    className={`px-3 py-1.5 font-mono text-[11px] uppercase border transition-colors ${
                      !isDark
                        ? "border-obsidian bg-obsidian text-pearl"
                        : "border-border-light bg-white text-obsidian"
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
                      onClick={() => setFitCode(f)}
                      className={`px-3 py-1.5 font-mono text-[11px] uppercase border transition-colors ${
                        fitCode === f
                          ? "border-obsidian bg-acid-lime text-obsidian font-bold"
                          : "border-border-light bg-white text-obsidian"
                      }`}
                    >
                      {f}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => setSide((s) => (s === "front" ? "back" : "front"))}
                  className="px-3 py-1.5 font-mono text-[11px] uppercase border border-border-light bg-white text-obsidian hover:border-obsidian"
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
