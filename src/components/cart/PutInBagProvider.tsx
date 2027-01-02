"use client";

import React, { createContext, useCallback, useContext, useRef, useState } from "react";
import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { playWaterDropSound, primeBagAudio } from "@/lib/sound";
import type { TShirtCustomConfig } from "@/lib/types";
import { sideHasPrintContent } from "@/lib/pricing";

export interface PutInBagVisualPayload {
  productName: string;
  isDark: boolean;
  fitCode: "regular" | "oversized";
  customConfig: TShirtCustomConfig;
  sourceEl?: HTMLElement | null;
}

interface PutInBagContextValue {
  isAnimating: boolean;
  bagJustBounced: boolean;
  triggerPutInBag: (
    visual: PutInBagVisualPayload,
    commitFn: () => Promise<boolean>
  ) => Promise<boolean>;
}

const PutInBagContext = createContext<PutInBagContextValue>({
  isAnimating: false,
  bagJustBounced: false,
  triggerPutInBag: async (_v, fn) => fn(),
});

export function PutInBagProvider({ children }: { children: React.ReactNode }) {
  const lockRef = useRef(false);
  const [isAnimating, setIsAnimating] = useState(false);
  const [bagJustBounced, setBagJustBounced] = useState(false);
  const [toastName, setToastName] = useState<string | null>(null);

  // Flying & folding garment visual state
  const [flyState, setFlyState] = useState<{
    visual: PutInBagVisualPayload;
    startX: number;
    startY: number;
    endX: number;
    endY: number;
    phase: "lift" | "fold" | "drop";
  } | null>(null);

  const triggerPutInBag = useCallback(
    async (
      visual: PutInBagVisualPayload,
      commitFn: () => Promise<boolean>
    ): Promise<boolean> => {
      if (lockRef.current) return false;
      lockRef.current = true;
      setIsAnimating(true);

      // Unlock Web Audio inside synchronous click gesture before async wait
      primeBagAudio();

      const reduced =
        typeof window !== "undefined" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;

      try {
        const commitPromise = commitFn();

        if (!reduced && typeof document !== "undefined") {
          const bagEl = document.querySelector<HTMLElement>(
            '[data-vybex-bag-target="true"]'
          );
          const bagRect = bagEl?.getBoundingClientRect();
          const srcRect = visual.sourceEl?.getBoundingClientRect();

          const startX = srcRect
            ? srcRect.left + srcRect.width / 2
            : window.innerWidth * 0.42;
          const startY = srcRect
            ? srcRect.top + srcRect.height / 2
            : window.innerHeight * 0.45;
          const endX = bagRect
            ? bagRect.left + bagRect.width / 2
            : window.innerWidth - 72;
          const endY = bagRect ? bagRect.top + bagRect.height / 2 : 44;

          setFlyState({ visual, startX, startY, endX, endY, phase: "lift" });
          await new Promise((r) => setTimeout(r, 170));

          setFlyState((prev) => (prev ? { ...prev, phase: "fold" } : null));
          await new Promise((r) => setTimeout(r, 320));

          setFlyState((prev) => (prev ? { ...prev, phase: "drop" } : null));
          await new Promise((r) => setTimeout(r, 270));
          setFlyState(null);
        }

        const ok = await commitPromise;
        if (ok) {
          // Fires exactly once upon landing and only when cart API succeeds
          playWaterDropSound();
          setBagJustBounced(true);
          setToastName(visual.productName);
          setTimeout(() => setBagJustBounced(false), 480);
          setTimeout(() => setToastName(null), 3600);
        }
        return ok;
      } finally {
        setFlyState(null);
        setIsAnimating(false);
        lockRef.current = false;
      }
    },
    []
  );

  return (
    <PutInBagContext.Provider
      value={{ isAnimating, bagJustBounced, triggerPutInBag }}
    >
      {children}

      {/* Floating Natural Folding T-Shirt Overlay */}
      {flyState && <FoldingGarmentOverlay flyState={flyState} />}

      {/* Crisp Added Confirmation Pill */}
      {toastName && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-[95] bg-vx-surface text-vx-ink border border-vx-accent rounded-[var(--vx-radius)] shadow-elevated px-4 py-3 flex items-center gap-3 animate-fade-up"
        >
          <CheckCircle2 className="w-4 h-4 text-vx-accent shrink-0" />
          <div className="text-xs">
            <span className="font-mono uppercase text-vx-accent font-bold block">
              Added to your bag
            </span>
            <span className="text-vx-ink">{toastName}</span>
          </div>
          <Link
            href="/cart"
            className="ml-2 px-2.5 py-1 bg-vx-accent text-vx-accent-ink font-mono text-[10px] uppercase font-bold rounded-[var(--vx-radius-sm)] hover:opacity-90"
          >
            View Bag
          </Link>
        </div>
      )}
    </PutInBagContext.Provider>
  );
}

function FoldingGarmentOverlay({
  flyState,
}: {
  flyState: {
    visual: PutInBagVisualPayload;
    startX: number;
    startY: number;
    endX: number;
    endY: number;
    phase: "lift" | "fold" | "drop";
  };
}) {
  const { visual, startX, startY, endX, endY, phase } = flyState;
  const { isDark, customConfig } = visual;

  const frontArt =
    customConfig.front.artwork.sourceType === "upload"
      ? customConfig.front.artwork.uploadPreviewUrl
      : customConfig.front.artwork.sourceType === "library"
        ? customConfig.front.artwork.designPath
        : null;
  const frontHasText =
    customConfig.front.text.enabled && customConfig.front.text.text.trim().length > 0;
  const hasBackPrint = sideHasPrintContent(customConfig.back);
  const hasLeftSleeve = Boolean(
    customConfig.leftSleeve && sideHasPrintContent(customConfig.leftSleeve)
  );
  const hasRightSleeve = Boolean(
    customConfig.rightSleeve && sideHasPrintContent(customConfig.rightSleeve)
  );

  // Compute interpolated screen trajectory + physical fold scale
  const x =
    phase === "lift"
      ? startX
      : phase === "fold"
        ? startX + (endX - startX) * 0.45
        : endX;
  const y =
    phase === "lift"
      ? startY - 24
      : phase === "fold"
        ? startY + (endY - startY) * 0.45
        : endY;

  const scale = phase === "lift" ? 0.92 : phase === "fold" ? 0.62 : 0.14;
  const opacity = phase === "drop" ? 0.15 : 1;

  const bodyFill = isDark ? "#131317" : "#FAF9F6";
  const seam = isDark ? "#353742" : "#CFCFD6";

  return (
    <div
      aria-hidden="true"
      className="fixed top-0 left-0 z-[100] pointer-events-none"
      style={{
        transform: `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%) scale(${scale})`,
        opacity,
        transition: "transform 300ms cubic-bezier(0.22, 1, 0.36, 1), opacity 260ms ease-out",
        willChange: "transform, opacity",
      }}
    >
      <div className="relative w-44 h-48 drop-shadow-2xl">
        <svg viewBox="0 0 220 240" className="w-full h-full overflow-visible">
          {/* Left Sleeve (folds inward in 'fold' & 'drop' phases) */}
          <g
            style={{
              transformOrigin: "64px 72px",
              transform:
                phase === "lift" ? "scaleX(1)" : "scaleX(0.18) translateX(12px)",
              transition: "transform 280ms cubic-bezier(0.22, 1, 0.36, 1)",
            }}
          >
            <path
              d="M64 46 L18 76 L32 108 L64 88 Z"
              fill={bodyFill}
              stroke={seam}
              strokeWidth="1.5"
            />
            {hasLeftSleeve && (
              <circle cx="42" cy="82" r="5" fill="#3B82F6" />
            )}
          </g>

          {/* Right Sleeve (folds inward in 'fold' & 'drop' phases) */}
          <g
            style={{
              transformOrigin: "156px 72px",
              transform:
                phase === "lift" ? "scaleX(1)" : "scaleX(0.18) translateX(-12px)",
              transition: "transform 280ms cubic-bezier(0.22, 1, 0.36, 1)",
            }}
          >
            <path
              d="M156 46 L202 76 L188 108 L156 88 Z"
              fill={bodyFill}
              stroke={seam}
              strokeWidth="1.5"
            />
            {hasRightSleeve && (
              <circle cx="178" cy="82" r="5" fill="#3B82F6" />
            )}
          </g>

          {/* Torso Body (folds vertically into compact packet while preserving artwork!) */}
          <g
            style={{
              transformOrigin: "110px 75px",
              transform: phase === "lift" ? "scaleY(1)" : "scaleY(0.76)",
              transition: "transform 280ms cubic-bezier(0.22, 1, 0.36, 1)",
            }}
          >
            <path
              d="M64 44 L86 38 C98 52 122 52 134 38 L156 44 L156 212 L64 212 Z"
              fill={bodyFill}
              stroke={seam}
              strokeWidth="1.5"
            />
            <path
              d="M86 38 C98 52 122 52 134 38"
              fill={isDark ? "#08080A" : "#E5E4DF"}
              stroke={seam}
              strokeWidth="1.5"
            />
          </g>
        </svg>

        {/* Preserved Front Artwork & Text inside Folded Torso */}
        <div
          className="absolute overflow-hidden flex items-center justify-center"
          style={{
            top: "27%",
            left: "32%",
            width: "36%",
            height: phase === "lift" ? "44%" : "34%",
            transition: "height 260ms ease-out",
          }}
        >
          {frontArt && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={frontArt}
              alt=""
              className="max-w-full max-h-full object-contain"
              draggable={false}
            />
          )}
          {!frontArt && frontHasText && (
            <span
              className="text-[8px] font-bold truncate"
              style={{ color: customConfig.front.text.colorHex }}
            >
              {customConfig.front.text.text}
            </span>
          )}
          {!frontArt && !frontHasText && hasBackPrint && (
            <span className="font-mono text-[8px] px-1 bg-vx-accent text-vx-accent-ink font-bold">
              BACK PRINT
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

export function usePutInBag() {
  return useContext(PutInBagContext);
}
