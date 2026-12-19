"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Layers, Sparkles, Upload } from "lucide-react";

export interface PresetDesignItem {
  id: string;
  slug: string;
  title: string;
  category: string;
  description: string;
  filePath: string;
  defaultWidthCm: number;
  defaultHeightCm: number;
  tags: string;
}

export function PresetDesignsClient({
  designs,
  featuredProductSlug,
}: {
  designs: PresetDesignItem[];
  featuredProductSlug: string;
}) {
  const [selectedFit] = useState<"regular">("regular");
  const [selectedDesignSlug, setSelectedDesignSlug] = useState<string>(
    designs[0]?.slug ?? ""
  );
  const [activeSlotTab, setActiveSlotTab] = useState<"all" | "slot1" | "slot2">("all");

  // Two distinct replaceable logo/design collection slots
  const { slot1Designs, slot2Designs } = useMemo(() => {
    const mid = Math.ceil(designs.length / 2);
    return {
      slot1Designs: designs.slice(0, mid),
      slot2Designs: designs.slice(mid),
    };
  }, [designs]);

  const visibleDesigns =
    activeSlotTab === "slot1"
      ? slot1Designs
      : activeSlotTab === "slot2"
        ? slot2Designs
        : designs;

  const selectedDesign =
    designs.find((d) => d.slug === selectedDesignSlug) ?? designs[0] ?? null;

  return (
    <div className="min-h-screen bg-[#26364B] text-[#101827] py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto space-y-8">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#39485B] pb-6">
          <div>
            <div className="inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.22em] text-[#8494A8] mb-2">
              <Layers className="w-3.5 h-3.5" />
              VYBEX Studio Collections · Black Edition
            </div>
            <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-[#101827]">
              Preset Designs
            </h1>
            <p className="text-sm text-[#101827] max-w-2xl mt-2">
              Select a ready-made design from our two replaceable logo &amp; graphic collections, preview it on a Black T-shirt, and launch directly into the 3D Customizer.
            </p>
          </div>

          <div className="flex items-center gap-2 font-mono text-xs">
            <div className="px-4 py-2 rounded-lg border border-[#5B8FCB] bg-[#5B8FCB] text-[#101827] uppercase font-bold">
              Regular Fit
            </div>
          </div>
        </div>

        {/* Two Replaceable Collection Slots Selector */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap gap-2 font-mono text-xs uppercase">
            <button
              type="button"
              onClick={() => setActiveSlotTab("all")}
              className={`px-4 py-2 rounded-lg border ${
                activeSlotTab === "all"
                  ? "bg-[#101827] text-[#26364B] border-[#101827] font-bold"
                  : "bg-white text-[#101827] border-[#39485B]"
              }`}
            >
              All Collections ({designs.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveSlotTab("slot1")}
              className={`px-4 py-2 rounded-lg border ${
                activeSlotTab === "slot1"
                  ? "bg-[#101827] text-[#26364B] border-[#101827] font-bold"
                  : "bg-white text-[#101827] border-[#39485B]"
              }`}
            >
              Collection Slot 1 — Brand Marks ({slot1Designs.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveSlotTab("slot2")}
              className={`px-4 py-2 rounded-lg border ${
                activeSlotTab === "slot2"
                  ? "bg-[#101827] text-[#26364B] border-[#101827] font-bold"
                  : "bg-white text-[#101827] border-[#39485B]"
              }`}
            >
              Collection Slot 2 — Studio Graphics ({slot2Designs.length})
            </button>
          </div>

          <Link
            href="/admin/designs"
            className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase text-[#101827] hover:text-[#101827] underline"
          >
            <Upload className="w-3.5 h-3.5" /> Manage / Replace Artwork in Admin
          </Link>
        </div>

        {/* Main Grid: Live Black Tee Preview (Left) + Replaceable Collection Gallery (Right) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left: Selected Black Tee Preview */}
          <div className="lg:col-span-5 bg-white border border-[#39485B] rounded-3xl p-6 space-y-5 lg:sticky lg:top-24 shadow-sm">
            <div className="flex items-center justify-between border-b border-[#26364B] pb-3">
              <div>
                <span className="font-mono text-[10px] uppercase tracking-wider text-[#8494A8]">
                  Black Edition Preview
                </span>
                <h2 className="font-display text-xl font-bold text-[#101827]">
                  {selectedDesign ? selectedDesign.title : "Select a Design"}
                </h2>
              </div>
              <span className="px-2.5 py-1 rounded bg-[#0A0A0A] text-white font-mono text-[10px] uppercase">
                {selectedFit}
              </span>
            </div>

            <div className="relative h-80 rounded-2xl bg-gradient-to-b from-[#F5ECDF] to-[#E8D8C3] border border-[#39485B] flex items-center justify-center p-6">
              <div className="relative w-56 h-64 flex items-center justify-center">
                <svg viewBox="0 0 220 240" className="w-full h-full drop-shadow-xl">
                  <path
                    d="M72 20 C84 35, 136 35, 148 20 L196 42 L212 96 L176 106 L168 82 L168 220 L52 220 L52 82 L44 106 L8 96 L24 42 Z"
                    fill="#0A0A0A"
                    stroke="#242424"
                    strokeWidth="2"
                  />
                  <path
                    d="M84 22 Q110 42 136 22"
                    fill="none"
                    stroke="#272727"
                    strokeWidth="3"
                  />
                </svg>
                {selectedDesign && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={selectedDesign.filePath}
                    alt={selectedDesign.title}
                    className="absolute top-[36%] left-1/2 -translate-x-1/2 -translate-y-1/2 w-24 h-24 object-contain pointer-events-none"
                  />
                )}
              </div>
            </div>

            {selectedDesign && (
              <div className="space-y-3">
                <p className="text-xs text-[#101827] leading-relaxed">
                  {selectedDesign.description || "Ready-to-print studio graphic prepared for DTF transfer on Black cotton."}
                </p>
                <Link
                  href={`/customizer?product=${encodeURIComponent(
                    featuredProductSlug
                  )}&color=black&fit=${selectedFit}&design=${encodeURIComponent(
                    selectedDesign.slug
                  )}`}
                  className="w-full py-3.5 px-5 rounded-xl bg-[#101827] text-[#26364B] font-mono text-xs uppercase tracking-[0.15em] font-bold flex items-center justify-center gap-2 hover:bg-[#4A2E1B] transition-colors"
                >
                  <Sparkles className="w-4 h-4 text-[#D4B483]" />
                  Customize in 3D Studio
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            )}
          </div>

          {/* Right: Design Cards */}
          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {visibleDesigns.map((d) => {
              const isSelected = selectedDesign?.slug === d.slug;
              return (
                <div
                  key={d.id}
                  onClick={() => setSelectedDesignSlug(d.slug)}
                  className={`cursor-pointer rounded-2xl border p-4 bg-white transition-all flex flex-col justify-between gap-3 ${
                    isSelected
                      ? "border-[#101827] ring-2 ring-[#101827]/20 shadow-md"
                      : "border-[#39485B] hover:border-[#8494A8]"
                  }`}
                >
                  <div>
                    <div className="aspect-square rounded-xl bg-[#0A0A0A] p-6 flex items-center justify-center mb-3">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={d.filePath}
                        alt={d.title}
                        className="w-full h-full object-contain"
                      />
                    </div>
                    <div className="font-mono text-[10px] uppercase text-[#8494A8]">
                      {d.category} · {d.defaultWidthCm}×{d.defaultHeightCm} cm
                    </div>
                    <h3 className="font-display font-bold text-lg text-[#101827]">
                      {d.title}
                    </h3>
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[#26364B] font-mono text-[10px] uppercase">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedDesignSlug(d.slug);
                      }}
                      className={`py-2 rounded-lg border ${
                        isSelected
                          ? "bg-[#101827] text-[#26364B] border-[#101827] font-bold"
                          : "bg-[#26364B] text-[#101827] border-[#39485B]"
                      }`}
                    >
                      {isSelected ? "Selected ✓" : "Select"}
                    </button>
                    <Link
                      href={`/customizer?product=${encodeURIComponent(
                        featuredProductSlug
                      )}&color=black&fit=${selectedFit}&design=${encodeURIComponent(d.slug)}`}
                      onClick={(e) => e.stopPropagation()}
                      className="py-2 rounded-lg bg-[#D4B483] text-[#101827] font-bold text-center hover:bg-[#E1C69A]"
                    >
                      Customize →
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
