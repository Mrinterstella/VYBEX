"use client";

import React, { useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

export function HorizontalCollectionTrack({
  title,
  eyebrow,
  children,
}: {
  title: string;
  eyebrow: string;
  children: React.ReactNode;
}) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [progress, setProgress] = useState(0);

  function handleScroll() {
    const el = trackRef.current;
    if (!el) return;
    const maxScroll = el.scrollWidth - el.clientWidth;
    if (maxScroll <= 0) {
      setProgress(100);
      return;
    }
    setProgress(Math.round((el.scrollLeft / maxScroll) * 100));
  }

  function scrollByCard(dir: -1 | 1) {
    const el = trackRef.current;
    if (!el) return;
    const step = Math.min(420, el.clientWidth * 0.8);
    el.scrollBy({ left: dir * step, behavior: "smooth" });
  }

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between gap-4">
        <div>
          <div className="font-mono text-[11px] uppercase tracking-[0.22em] text-steel mb-1">
            {eyebrow}
          </div>
          <h2 className="font-display text-3xl sm:text-4xl font-bold text-obsidian">
            {title}
          </h2>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => scrollByCard(-1)}
            aria-label="Scroll collection left"
            className="p-2.5 border border-border-light bg-white text-obsidian hover:border-obsidian transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => scrollByCard(1)}
            aria-label="Scroll collection right"
            className="p-2.5 border border-border-light bg-white text-obsidian hover:border-obsidian transition-colors"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div
        ref={trackRef}
        onScroll={handleScroll}
        className="flex gap-5 overflow-x-auto snap-x snap-mandatory pb-4 no-scrollbar"
      >
        {children}
      </div>

      <div className="h-[2px] w-full bg-border-light overflow-hidden">
        <div
          className="h-full bg-obsidian transition-all duration-200"
          style={{ width: `${Math.max(18, progress)}%` }}
        />
      </div>
    </div>
  );
}
