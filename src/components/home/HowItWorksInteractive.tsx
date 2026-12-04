"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  FolderHeart,
  Layers,
  MousePointerClick,
  RotateCw,
  Share2,
  Shirt,
  ShoppingBag,
  Sparkles,
} from "lucide-react";

interface DemoSticker {
  id: string;
  label: string;
  glyph: string;
  x: number;
  y: number;
}

const DEMO_STICKERS: DemoSticker[] = [
  { id: "crest", label: "VYBEX Monogram", glyph: "VX", x: 50, y: 38 },
  { id: "crown", label: "Atelier Emblem", glyph: "✦", x: 50, y: 54 },
  { id: "code", label: "Studio 01", glyph: "01", x: 64, y: 34 },
];

export function HowItWorksInteractive() {
  const [activeStep, setActiveStep] = useState<number>(1);
  const [demoColor, setDemoColor] = useState<"black" | "white">("black");
  const [demoFit, setDemoFit] = useState<"Regular" | "Oversized">("Oversized");
  const [placedStickerIds, setPlacedStickerIds] = useState<string[]>(["crest"]);
  const [dragHoveringTee, setDragHoveringTee] = useState(false);
  const [previewAngle, setPreviewAngle] = useState<number>(0);

  const toggleSticker = (id: string) => {
    setPlacedStickerIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleDropSticker = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragHoveringTee(false);
    const id = e.dataTransfer.getData("text/plain");
    if (id && !placedStickerIds.includes(id)) {
      setPlacedStickerIds((prev) => [...prev, id]);
    }
  };

  const stepMeta = [
    {
      num: "01",
      title: "Choose Style",
      subtitle: "Pure Black & Pure White blanks in tailored fits",
      icon: Shirt,
    },
    {
      num: "02",
      title: "Drag · Drop · Create",
      subtitle: "Place stickers, crop artwork & type across 4 zones",
      icon: MousePointerClick,
    },
    {
      num: "03",
      title: "360° Live Preview",
      subtitle: "Inspect continuous front, sleeve & back wrap seams",
      icon: RotateCw,
    },
    {
      num: "04",
      title: "Personal My Closet",
      subtitle: "Save versions, drafts & favourites across sessions",
      icon: FolderHeart,
    },
    {
      num: "05",
      title: "Save · Share · Shop",
      subtitle: "Share previews, compare builds & fold into bag",
      icon: Share2,
    },
  ];

  const isDarkShirt = demoColor === "black";

  return (
    <section className="relative py-20 lg:py-24 px-6 bg-gradient-to-b from-pearl via-bone to-platinum border-y border-border-light">
      <div className="max-w-7xl mx-auto">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-obsidian text-pearl text-[10px] font-bold uppercase tracking-[0.2em] mb-4">
              <Sparkles className="w-3 h-3 text-acid-lime" />
              Interactive Boutique Workflow
            </div>
            <h2 className="font-display text-3xl md:text-5xl font-extrabold uppercase tracking-tight text-obsidian">
              How VYBEX Works
            </h2>
            <p className="text-sm md:text-base text-ash max-w-xl mt-2">
              Explore every stage right here — select a step below or drag a badge onto the garment to test the studio live.
            </p>
          </div>
          <Link
            href="/customizer"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-obsidian text-pearl text-xs font-bold uppercase tracking-[0.16em] hover:bg-charcoal transition-colors shadow-lg shadow-obsidian/15"
          >
            Launch 3D Studio
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          {/* Left: 5 Interactive Step Selectors */}
          <div className="lg:col-span-5 flex flex-col gap-3">
            {stepMeta.map((step, idx) => {
              const stepNum = idx + 1;
              const Icon = step.icon;
              const isSelected = activeStep === stepNum;
              return (
                <button
                  key={step.num}
                  type="button"
                  onClick={() => setActiveStep(stepNum)}
                  className={`group text-left p-4 rounded-2xl border transition-all duration-300 flex items-start gap-4 ${
                    isSelected
                      ? "bg-obsidian text-pearl border-obsidian shadow-xl translate-x-1"
                      : "bg-pearl/90 text-obsidian border-border-light hover:border-obsidian hover:bg-white"
                  }`}
                >
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 font-mono text-xs font-bold ${
                      isSelected
                        ? "bg-acid-lime text-obsidian"
                        : "bg-bone text-obsidian group-hover:bg-platinum"
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`text-[10px] font-mono uppercase tracking-[0.2em] ${
                          isSelected ? "text-acid-lime" : "text-steel"
                        }`}
                      >
                        Step {step.num}
                      </span>
                    </div>
                    <h3 className="font-display font-bold text-base tracking-tight mt-0.5">
                      {step.title}
                    </h3>
                    <p
                      className={`text-xs mt-1 leading-relaxed ${
                        isSelected ? "text-chrome" : "text-ash"
                      }`}
                    >
                      {step.subtitle}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right: Live Interactive Stage */}
          <div className="lg:col-span-7 rounded-3xl bg-gradient-to-br from-pearl via-bone to-platinum border border-border-light shadow-2xl p-6 md:p-8 flex flex-col justify-between relative overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-border-light">
              <div>
                <span className="text-[10px] font-mono uppercase tracking-[0.22em] text-steel">
                  Live Demo · Step 0{activeStep}
                </span>
                <h4 className="font-display font-bold text-xl text-obsidian">
                  {stepMeta[activeStep - 1]?.title}
                </h4>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setDemoColor("black")}
                  className={`px-3 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-wider border transition-all ${
                    demoColor === "black"
                      ? "bg-obsidian text-white border-obsidian"
                      : "bg-white text-obsidian border-border-light"
                  }`}
                >
                  Pure Black
                </button>
                <button
                  type="button"
                  onClick={() => setDemoColor("white")}
                  className={`px-3 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-wider border transition-all ${
                    demoColor === "white"
                      ? "bg-white text-obsidian border-obsidian shadow-sm"
                      : "bg-bone text-obsidian border-border-light"
                  }`}
                >
                  Pure White
                </button>
              </div>
            </div>

            {/* Interactive Garment Viewport */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center my-6">
              <div className="md:col-span-7 flex items-center justify-center">
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragHoveringTee(true);
                  }}
                  onDragLeave={() => setDragHoveringTee(false)}
                  onDrop={handleDropSticker}
                  className={`relative w-64 h-72 rounded-2xl border-2 border-dashed flex items-center justify-center transition-all duration-300 ${
                    dragHoveringTee
                      ? "border-obsidian bg-acid-lime/20 scale-[1.02]"
                      : "border-border-light bg-gradient-to-b from-pearl to-platinum"
                  }`}
                  style={{ perspective: "900px" }}
                >
                  {/* Simulated rotating 3D tee silhouette */}
                  <div
                    className="relative w-48 h-56 transition-transform duration-300 ease-out"
                    style={{
                      transform: `rotateY(${
                        activeStep === 3 ? previewAngle : demoFit === "Oversized" ? -6 : 6
                      }deg) scale(${demoFit === "Oversized" ? 1.05 : 0.96})`,
                      transformStyle: "preserve-3d",
                    }}
                  >
                    <svg
                      viewBox="0 0 220 240"
                      className="w-full h-full drop-shadow-[0_18px_22px_rgba(10,10,12,0.22)]"
                    >
                      <defs>
                        <linearGradient id="howTeeFill" x1="0" y1="0" x2="1" y2="1">
                          <stop offset="0%" stopColor={isDarkShirt ? "#151515" : "#FFFFFF"} />
                          <stop offset="55%" stopColor={isDarkShirt ? "#0A0A0A" : "#FFFFFF"} />
                          <stop offset="100%" stopColor={isDarkShirt ? "#050505" : "#F3F3F3"} />
                        </linearGradient>
                      </defs>
                      <path
                        d="M72 20 C84 35, 136 35, 148 20 L196 42 L212 96 L176 106 L168 82 L168 220 L52 220 L52 82 L44 106 L8 96 L24 42 Z"
                        fill="url(#howTeeFill)"
                        stroke={isDarkShirt ? "#2A2A2A" : "#E1E1E6"}
                        strokeWidth="2"
                      />
                      <path
                        d="M84 22 Q110 42 136 22"
                        fill="none"
                        stroke={isDarkShirt ? "#272727" : "#E1E1E6"}
                        strokeWidth="3"
                      />
                    </svg>

                    {/* Placed interactive stickers on the chest */}
                    {DEMO_STICKERS.filter((s) => placedStickerIds.includes(s.id)).map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => toggleSticker(s.id)}
                        title="Click to remove badge"
                        style={{ left: `${s.x}%`, top: `${s.y}%` }}
                        className={`-translate-x-1/2 -translate-y-1/2 absolute px-2.5 py-1 rounded-md text-[10px] font-display font-black tracking-widest border transition-transform hover:scale-110 ${
                          isDarkShirt
                            ? "bg-white/10 text-white border-white/40"
                            : "bg-obsidian/10 text-obsidian border-obsidian/30"
                        }`}
                      >
                        {s.glyph}
                      </button>
                    ))}
                  </div>

                  {/* Animated hint cursor on step 2 */}
                  {activeStep === 2 && (
                    <div className="absolute bottom-3 inset-x-3 text-center text-[10px] font-mono uppercase tracking-wider text-ash">
                      Drag or click any badge on the right onto tee
                    </div>
                  )}
                </div>
              </div>

              {/* Dynamic Controls per Step */}
              <div className="md:col-span-5 space-y-4">
                {activeStep === 1 && (
                  <div className="space-y-3">
                    <p className="text-xs text-ash leading-relaxed">
                      Every VYBEX garment begins in strict monochrome <strong>Pure Black</strong> or <strong>Pure White</strong> cotton with your choice of silhouette.
                    </p>
                    <div className="flex gap-2">
                      {(["Regular", "Oversized"] as const).map((fit) => (
                        <button
                          key={fit}
                          type="button"
                          onClick={() => setDemoFit(fit)}
                          className={`flex-1 py-2.5 px-3 rounded-xl text-xs font-bold uppercase tracking-wider border ${
                            demoFit === fit
                              ? "bg-obsidian text-pearl border-obsidian"
                              : "bg-white/80 text-obsidian border-border-light"
                          }`}
                        >
                          {fit} Fit
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {activeStep === 2 && (
                  <div className="space-y-3">
                    <p className="text-xs text-ash">
                      Drag these studio stamps onto the shirt (or tap to toggle):
                    </p>
                    <div className="grid grid-cols-1 gap-2">
                      {DEMO_STICKERS.map((s) => {
                        const active = placedStickerIds.includes(s.id);
                        return (
                          <div
                            key={s.id}
                            draggable
                            onDragStart={(e) => e.dataTransfer.setData("text/plain", s.id)}
                            onClick={() => toggleSticker(s.id)}
                            className={`cursor-grab active:cursor-grabbing flex items-center justify-between px-3 py-2.5 rounded-xl border text-xs font-semibold transition-all ${
                              active
                                ? "bg-obsidian text-pearl border-obsidian"
                                : "bg-white text-obsidian border-border-light hover:border-obsidian"
                            }`}
                          >
                            <span className="flex items-center gap-2">
                              <span className="px-1.5 py-0.5 rounded bg-acid-lime text-obsidian font-mono text-[10px] font-bold">
                                {s.glyph}
                              </span>
                              {s.label}
                            </span>
                            <span className="text-[10px] font-mono uppercase opacity-75">
                              {active ? "On Tee" : "Add +"}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {activeStep === 3 && (
                  <div className="space-y-3">
                    <p className="text-xs text-ash leading-relaxed">
                      Rotate smoothly across <strong>Front (0°)</strong>, <strong>Sleeves (±90°)</strong>, and <strong>Back (180°)</strong> with real print-area bounds.
                    </p>
                    <input
                      type="range"
                      min={-180}
                      max={180}
                      value={previewAngle}
                      onChange={(e) => setPreviewAngle(Number(e.target.value))}
                      aria-label="360 Live Preview angle"
                      className="w-full accent-obsidian"
                    />
                    <div className="flex justify-between text-[10px] font-mono text-steel">
                      <button type="button" onClick={() => setPreviewAngle(-90)}>Left -90°</button>
                      <button type="button" onClick={() => setPreviewAngle(0)}>Front 0°</button>
                      <button type="button" onClick={() => setPreviewAngle(90)}>Right 90°</button>
                      <button type="button" onClick={() => setPreviewAngle(180)}>Back 180°</button>
                    </div>
                  </div>
                )}

                {activeStep === 4 && (
                  <div className="space-y-3">
                    <p className="text-xs text-ash leading-relaxed">
                      Every draft, crop, layer group, and version automatically syncs into your personal wardrobe closet.
                    </p>
                    <div className="p-3 rounded-xl bg-white/90 border border-border-light space-y-2 text-xs">
                      <div className="flex items-center justify-between font-bold text-obsidian">
                        <span className="flex items-center gap-1.5">
                          <Layers className="w-3.5 h-3.5 text-obsidian" />
                          Atelier Archive v3
                        </span>
                        <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-mono">
                          Saved
                        </span>
                      </div>
                      <div className="text-[11px] text-steel">
                        All Designs · Favourites · Drafts · Version History
                      </div>
                    </div>
                    <Link
                      href="/my-closet"
                      className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-obsidian underline underline-offset-4"
                    >
                      Open My Closet <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                )}

                {activeStep === 5 && (
                  <div className="space-y-3">
                    <p className="text-xs text-ash leading-relaxed">
                      Compare builds side-by-side in 3D, send private share links, or fold directly into your animated boutique bag.
                    </p>
                    <div className="flex flex-col gap-2">
                      <Link
                        href="/customizer"
                        className="w-full py-2.5 px-3 rounded-xl bg-obsidian text-pearl text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 hover:bg-charcoal"
                      >
                        <ShoppingBag className="w-3.5 h-3.5" />
                        Design & Put in Bag
                      </Link>
                      <div className="grid grid-cols-2 gap-2">
                        <Link
                          href="/compare"
                          className="py-2 px-3 rounded-xl bg-white border border-border-light text-obsidian text-[10px] font-bold uppercase tracking-wider text-center hover:border-obsidian"
                        >
                          Compare 3D
                        </Link>
                        <Link
                          href="/my-designs"
                          className="py-2 px-3 rounded-xl bg-white border border-border-light text-obsidian text-[10px] font-bold uppercase tracking-wider text-center hover:border-obsidian"
                        >
                          My Designs
                        </Link>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Bottom step navigation strip */}
            <div className="pt-4 border-t border-border-light flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2 text-ash">
                <span className="font-semibold text-obsidian">
                  {demoColor === "black" ? "Pure Black" : "Pure White"}
                </span>
                <span>·</span>
                <span>{demoFit} Fit</span>
                <span>·</span>
                <span>{placedStickerIds.length} active layer(s)</span>
              </div>
              <div className="flex items-center gap-2">
                <Link
                  href={`/customizer?color=${demoColor === "black" ? "BLK" : "WHT"}`}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-obsidian text-pearl text-[11px] font-bold uppercase tracking-wider hover:bg-charcoal transition-colors"
                >
                  Open This Tee in 3D Studio
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
