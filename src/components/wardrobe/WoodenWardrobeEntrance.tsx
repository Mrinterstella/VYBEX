"use client";

import React, { useEffect, useState } from "react";

const INTRO_SEEN_KEY = "vybex_wardrobe_entered";

/**
 * Cinematic Wooden Wardrobe Entrance.
 * Displays closed walnut/oak double doors, animates them opening smoothly
 * with a gentle camera zoom into the boutique interior, then reveals the site.
 * Plays once per browser session; includes a Skip Intro button.
 */
export function WoodenWardrobeEntrance() {
  const [phase, setPhase] = useState<"checking" | "closed" | "opening" | "done">("checking");

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const seen = window.sessionStorage.getItem(INTRO_SEEN_KEY) === "1";
    if (reduced || seen) {
      setPhase("done");
      return;
    }

    setPhase("closed");
    const t1 = setTimeout(() => setPhase("opening"), 350);
    const t2 = setTimeout(() => {
      window.sessionStorage.setItem(INTRO_SEEN_KEY, "1");
      setPhase("done");
    }, 1950);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, []);

  if (phase === "checking" || phase === "done") return null;

  const isOpening = phase === "opening";

  function handleSkip() {
    window.sessionStorage.setItem(INTRO_SEEN_KEY, "1");
    setPhase("done");
  }

  return (
    <div
      role="dialog"
      aria-label="VYBEX Boutique Wardrobe Entrance"
      className={`fixed inset-0 z-[120] flex items-center justify-center overflow-hidden bg-[radial-gradient(circle_at_50%_35%,rgba(216,200,173,0.12),transparent_38%),linear-gradient(180deg,#24170F,#171916)] transition-opacity duration-500 ${
        isOpening ? "opacity-0 pointer-events-none" : "opacity-100"
      }`}
      style={{
        perspective: "1600px",
        transitionDelay: isOpening ? "1100ms" : "0ms",
      }}
    >
      {/* Warm boutique ambient sconce glow */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-[radial-gradient(circle_at_50%_35%,rgba(245,222,185,0.22),rgba(20,13,9,0.92)_70%)]"
      />

      {/* Wardrobe Frame & Zooming Camera Container */}
      <div
        className="relative w-full max-w-4xl h-[82vh] max-h-[720px] mx-4 border-[10px] border-[#3B2618] shadow-[0_30px_90px_rgba(0,0,0,0.75)] bg-[#2A1B12] flex overflow-hidden transition-transform duration-[1400ms] ease-out"
        style={{
          transform: isOpening ? "scale(1.14)" : "scale(1)",
        }}
      >
        {/* Left Walnut Door */}
        <div
          className="relative w-1/2 h-full border-r border-[#1B100A] transition-transform duration-[1200ms] ease-[cubic-bezier(0.22,1,0.36,1)]"
          style={{
            transformOrigin: "left center",
            transform: isOpening ? "rotateY(-86deg)" : "rotateY(0deg)",
            background:
              "linear-gradient(90deg, rgba(46,27,16,0.95), rgba(100,65,40,0.92) 18%, rgba(58,35,22,0.96) 42%, rgba(115,74,43,0.88) 58%, rgba(48,29,18,0.98)), repeating-linear-gradient(0deg, transparent 0, rgba(210,165,112,0.08) 3px, transparent 7px)",
          }}
        >
          {/* Wood grain & inset panel */}
          <div className="absolute inset-5 border border-[#6E4A32]/50 shadow-inner pointer-events-none" />
          {/* Brushed brass/chrome handle */}
          <div className="absolute right-5 top-1/2 -translate-y-1/2 w-2 h-20 rounded-full bg-gradient-to-b from-[#E7D8B9] via-[#B89B6A] to-[#7D633B] shadow-md" />
        </div>

        {/* Right Walnut Door */}
        <div
          className="relative w-1/2 h-full border-l border-[#1B100A] transition-transform duration-[1200ms] ease-[cubic-bezier(0.22,1,0.36,1)]"
          style={{
            transformOrigin: "right center",
            transform: isOpening ? "rotateY(86deg)" : "rotateY(0deg)",
            background:
              "linear-gradient(270deg, rgba(46,27,16,0.95), rgba(100,65,40,0.92) 18%, rgba(58,35,22,0.96) 42%, rgba(115,74,43,0.88) 58%, rgba(48,29,18,0.98)), repeating-linear-gradient(0deg, transparent 0, rgba(210,165,112,0.08) 3px, transparent 7px)",
          }}
        >
          <div className="absolute inset-5 border border-[#6E4A32]/50 shadow-inner pointer-events-none" />
          <div className="absolute left-5 top-1/2 -translate-y-1/2 w-2 h-20 rounded-full bg-gradient-to-b from-[#E7D8B9] via-[#B89B6A] to-[#7D633B] shadow-md" />
        </div>

        {/* Subtle VYBEX Branding Plaque */}
        <div
          className={`absolute inset-0 flex flex-col items-center justify-center pointer-events-none transition-opacity duration-500 ${
            isOpening ? "opacity-0" : "opacity-100"
          }`}
        >
          <div className="bg-[#1B110B]/90 border border-[#B89B6A]/50 px-7 py-4 text-center shadow-xl">
            <div className="font-display text-3xl sm:text-4xl font-bold tracking-[0.22em] text-[#F7F1E5]">
              VYBEX
            </div>
            <div className="font-mono text-[10px] uppercase tracking-[0.3em] text-[#5B8FCB] mt-1">
              Private Apparel Wardrobe
            </div>
          </div>
        </div>
      </div>

      {/* Skip Intro */}
      <button
        type="button"
        onClick={handleSkip}
        className="absolute bottom-6 right-6 z-20 px-4 py-2 border border-[#5B8FCB]/70 bg-[#101827]/90 text-[#26364B] font-mono text-[11px] uppercase tracking-widest hover:bg-[#252720] hover:text-[#5B8FCB]"
      >
        Skip Intro →
      </button>
    </div>
  );
}
