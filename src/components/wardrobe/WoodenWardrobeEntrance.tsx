"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import SplitText from "@/components/ui/SplitText";
import ModelViewer from "@/components/three/ModelViewer";
import { createSculptedTeeObject } from "@/components/three/Continuous3DStudioGarment";

const INTRO_SEEN_KEY = "vybex_wardrobe_entered";

/**
 * Cinematic Wooden Wardrobe Entrance.
 * Animates the 3D garment (ModelViewer) and "Welcome to your wardrobe" (SplitText)
 * before opening the walnut cupboard doors, keeping the message visible during the opening.
 * Enforces opposite-color contrast across every surface and text element.
 */
export function WoodenWardrobeEntrance() {
  const [phase, setPhase] = useState<"checking" | "welcome" | "opening" | "done">("checking");
  const openingStarted = useRef(false);
  const openingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const buildIntroGarment = useCallback(
    () => createSculptedTeeObject({ isDark: false, fitCode: "regular" }),
    []
  );

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const seen = window.sessionStorage.getItem(INTRO_SEEN_KEY) === "1";
    if (reduced || seen) {
      setPhase("done");
      return;
    }

    setPhase("welcome");
    return () => {
      if (openingTimer.current) clearTimeout(openingTimer.current);
    };
  }, []);

  if (phase === "checking" || phase === "done") return null;

  const isOpening = phase === "opening";

  function handleWelcomeComplete() {
    if (openingStarted.current) return;
    openingStarted.current = true;
    setPhase("opening");
    openingTimer.current = setTimeout(() => {
      window.sessionStorage.setItem(INTRO_SEEN_KEY, "1");
      setPhase("done");
    }, 1650);
  }

  function handleSkip() {
    if (openingTimer.current) clearTimeout(openingTimer.current);
    window.sessionStorage.setItem(INTRO_SEEN_KEY, "1");
    setPhase("done");
  }

  return (
    <div
      role="dialog"
      aria-label="VYBEX Boutique Wardrobe Entrance"
      aria-modal="true"
      data-phase={phase}
      className={`fixed inset-0 z-[120] flex items-center justify-center overflow-hidden bg-[#1D140E] transition-opacity duration-500 ${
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
        className="absolute inset-0 bg-[radial-gradient(circle_at_50%_35%,rgba(176,76,169,0.16),rgba(7,8,12,0.98)_72%)]"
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
              "linear-gradient(90deg, #4A3020 0%, #5C3C28 28%, #472D1E 62%, #3A2417 100%)",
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
              "linear-gradient(270deg, #4A3020 0%, #5C3C28 28%, #472D1E 62%, #3A2417 100%)",
          }}
        >
          <div className="absolute inset-5 border border-[#6E4A32]/50 shadow-inner pointer-events-none" />
          <div className="absolute left-5 top-1/2 -translate-y-1/2 w-2 h-20 rounded-full bg-gradient-to-b from-[#E7D8B9] via-[#B89B6A] to-[#7D633B] shadow-md" />
        </div>

        {/* 3D Studio Preview + Animated Welcome Overlay (kept visible while doors open) */}
        <div
          className={`absolute inset-0 z-10 flex flex-col items-center justify-center transition-opacity duration-500 ${
            isOpening ? "opacity-0 pointer-events-none" : "opacity-100"
          }`}
          style={{
            transitionDelay: isOpening ? "950ms" : "0ms",
          }}
        >
          <div className="absolute inset-x-4 top-[6%] h-[54%] sm:inset-x-16">
            <ModelViewer
              buildObject={buildIntroGarment}
              width="100%"
              height="100%"
              environment="studio"
              environmentIntensity={1}
              exposure={1.05}
              intro="rise"
              startAngle={-30}
              tilt={10}
              fit={0.82}
              float={0.3}
              hoverTilt={0.15}
              shadow
              shadowOpacity={0.55}
              autoRotate
              autoRotateSpeed={0.4}
              autoRotateDelay={0.4}
            />
          </div>

          <div className="absolute bottom-[7%] z-20 mx-4 w-[min(92%,560px)] rounded-3xl border border-[#B04CA9]/70 bg-[#090A0F]/95 px-5 py-5 text-center shadow-[0_18px_70px_rgba(0,0,0,0.75)] sm:px-8">
            <div className="mb-2 font-mono text-[10px] uppercase tracking-[0.3em] text-[#EADCF0]">
              VYBEX · Private Apparel Wardrobe
            </div>
            <SplitText
              text="Welcome to your wardrobe"
              tag="h1"
              className="font-display text-2xl font-bold leading-tight sm:text-4xl"
              color="#FFFFFF"
              accentColor="#B04CA9"
              effect="wave"
              splitType="chars"
              trigger="load"
              delay={55}
              duration={0.95}
              onLetterAnimationComplete={handleWelcomeComplete}
            />
            <div className="mt-2 font-mono text-[10px] uppercase tracking-[0.18em] text-[#E4E4EA]">
              {isOpening ? "Opening your wardrobe doors…" : "Preparing your 3D studio"}
            </div>
          </div>
        </div>
      </div>

      {/* Skip Intro */}
      <button
        type="button"
        onClick={handleSkip}
        className="absolute bottom-6 right-6 z-20 px-4 py-2 border border-[#F4F4F5]/45 bg-[#090A0F]/90 text-[#FFFFFF] font-mono text-[11px] uppercase tracking-widest hover:bg-[#1D1E26] hover:text-[#FFFFFF]"
      >
        Skip Intro →
      </button>
    </div>
  );
}
