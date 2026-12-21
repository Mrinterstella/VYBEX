"use client";

import React, { useRef } from "react";
import type { PrintSide, PrintSideConfig } from "@/lib/types";
import { sideHasPrintContent } from "@/lib/pricing";

export type GarmentVisualMode = "realistic" | "print-area";

export interface RealisticTeeStudioProps {
  isDark: boolean;
  fitCode: "regular" | "oversized";
  activeSide?: PrintSide;
  visualMode?: GarmentVisualMode;
  frontConfig?: PrintSideConfig;
  backConfig?: PrintSideConfig;
  leftSleeveConfig?: PrintSideConfig;
  rightSleeveConfig?: PrintSideConfig;
  showPrintGuide?: boolean;
  zoneWidthCm?: number;
  zoneHeightCm?: number;
  zoomScale?: number;
  className?: string;
}

/**
 * Clean matte 2D fallback T-shirt studio component.
 * Renders only matte Black (#1a1a1c) or White (#f2f2ef) with optional print-area outline.
 */
export function RealisticTeeStudio({
  isDark,
  fitCode,
  activeSide = "front",
  visualMode = "realistic",
  frontConfig,
  backConfig,
  leftSleeveConfig,
  rightSleeveConfig,
  showPrintGuide = false,
  zoneWidthCm = 28,
  zoneHeightCm = 36,
  zoomScale = 1,
  className = "",
}: RealisticTeeStudioProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef(false);
  const startRef = useRef({ x: 0, y: 0 });

  const isOversized = fitCode === "oversized";
  const isPrintArea = visualMode === "print-area";
  const isSleeveView = activeSide === "leftSleeve" || activeSide === "rightSleeve";

  const sideCfg =
    activeSide === "front"
      ? frontConfig
      : activeSide === "back"
        ? backConfig
        : activeSide === "leftSleeve"
          ? leftSleeveConfig
          : rightSleeveConfig;

  const hasArtwork = Boolean(sideCfg && sideCfg.artwork.sourceType !== "none");
  const hasText = Boolean(
    sideCfg && sideCfg.text.enabled && sideCfg.text.text.trim().length > 0
  );
  const hasPrint = sideCfg ? sideHasPrintContent(sideCfg) : false;

  const applyTransform = (rx: number, ry: number, smooth = false) => {
    const el = stageRef.current;
    if (!el) return;
    el.style.transition = smooth
      ? "transform 360ms cubic-bezier(0.22, 1, 0.36, 1)"
      : "none";
    el.style.transform = `perspective(1100px) scale(${zoomScale}) rotateX(${rx}deg) rotateY(${ry}deg)`;
  };

  const baseFill = isDark ? "#1a1a1c" : "#f2f2ef";
  const seamStroke = isDark ? "#262629" : "#d8d8d4";
  const collarInner = isDark ? "#0e0e0f" : "#858583";

  const artworkUrl =
    sideCfg?.artwork.sourceType === "upload"
      ? sideCfg.artwork.uploadPreviewUrl
      : sideCfg?.artwork.sourceType === "library"
        ? sideCfg.artwork.designPath
        : null;

  const effZoneW = isSleeveView ? 12 : zoneWidthCm;
  const effZoneH = isSleeveView ? 12 : zoneHeightCm;

  return (
    <div
      className={`relative w-full h-full flex items-center justify-center select-none touch-none cursor-grab active:cursor-grabbing ${className}`}
      onPointerDown={(e) => {
        draggingRef.current = true;
        startRef.current = { x: e.clientX, y: e.clientY };
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        if (!draggingRef.current) return;
        const dx = e.clientX - startRef.current.x;
        const dy = e.clientY - startRef.current.y;
        const ry = Math.max(-22, Math.min(22, dx * 0.14));
        const rx = Math.max(-12, Math.min(12, -dy * 0.1));
        applyTransform(rx, ry, false);
      }}
      onPointerUp={() => {
        draggingRef.current = false;
        applyTransform(0, 0, true);
      }}
      onPointerCancel={() => {
        draggingRef.current = false;
        applyTransform(0, 0, true);
      }}
    >
      <div
        ref={stageRef}
        className="relative w-full max-w-[380px] aspect-[4/4.4] flex items-center justify-center"
        style={{
          transform: `perspective(1100px) scale(${zoomScale})`,
          willChange: "transform",
        }}
      >
        <div
          aria-hidden="true"
          className="absolute bottom-2 left-1/2 -translate-x-1/2 w-56 h-6 rounded-full bg-black/25 blur-md pointer-events-none"
        />

        <svg
          viewBox="0 0 420 460"
          className="w-full h-full"
          aria-label={`VYBEX ${fitCode} T-shirt ${activeSide}`}
        >
          {isOversized ? (
            <path
              d="M150 48 C172 64 248 64 270 48 L322 64 C350 74 374 96 396 144 L344 176 L320 144 L320 408 C320 416 314 420 306 420 L114 420 C106 420 100 416 100 408 L100 144 L76 176 L24 144 C46 96 70 74 98 64 Z"
              fill={baseFill}
              stroke={seamStroke}
              strokeWidth="1.5"
            />
          ) : (
            <path
              d="M152 50 C172 66 248 66 268 50 L312 64 C336 74 358 94 376 134 L330 164 L308 138 L306 406 C306 413 300 418 293 418 L127 418 C120 418 114 413 114 406 L112 138 L90 164 L44 134 C62 94 84 74 108 64 Z"
              fill={baseFill}
              stroke={seamStroke}
              strokeWidth="1.5"
            />
          )}

          {activeSide === "front" ? (
            <>
              <path
                d="M150 48 C168 88 252 88 270 48 C246 58 174 58 150 48 Z"
                fill={collarInner}
              />
              <path
                d="M146 50 C166 94 254 94 274 50"
                fill="none"
                stroke={seamStroke}
                strokeWidth="4"
                strokeLinecap="round"
              />
            </>
          ) : (
            <>
              <path
                d="M150 48 C176 62 244 62 270 48 C244 54 176 54 150 48 Z"
                fill={collarInner}
              />
              <path
                d="M148 49 C174 65 246 65 272 49"
                fill="none"
                stroke={seamStroke}
                strokeWidth="4"
                strokeLinecap="round"
              />
            </>
          )}
        </svg>

        <div
          className={`absolute overflow-hidden pointer-events-none ${
            isPrintArea || showPrintGuide
              ? `border ${isDark ? "border-acid-lime/65" : "border-obsidian/45"}`
              : ""
          }`}
          style={{ top: "24%", left: "29%", width: "42%", height: "48%" }}
        >
          {sideCfg?.layers && sideCfg.layers.length > 0 ? (
            sideCfg.layers
              .filter((l) => l.visible)
              .map((l) => (
                <div
                  key={l.id}
                  className="absolute"
                  style={{
                    left: `${l.xPercent * 100}%`,
                    top: `${l.yPercent * 100}%`,
                    width:
                      l.kind === "text"
                        ? "auto"
                        : `${Math.min(92, Math.max(14, (l.widthCm / effZoneW) * 100))}%`,
                    transform: `translate(-50%, -50%) rotate(${l.rotationDeg}deg) scale(${
                      l.flipX ? -1 : 1
                    }, ${l.flipY ? -1 : 1})`,
                  }}
                >
                  {l.kind === "text" && l.text?.trim() ? (
                    <span
                      className="whitespace-nowrap px-1"
                      style={{
                        fontFamily: l.fontFamily || "Space Grotesk",
                        fontWeight: l.fontWeight ?? 400,
                        color: l.colorHex || (isDark ? "#f2f2ef" : "#1a1a1c"),
                        fontSize: `${Math.max(
                          9,
                          Math.round(((l.fontSizeCm ?? 3.2) / effZoneH) * 140)
                        )}px`,
                      }}
                    >
                      {l.text}
                    </span>
                  ) : l.src ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={l.src}
                      alt={l.name}
                      className="w-full h-auto object-contain"
                      draggable={false}
                    />
                  ) : null}
                </div>
              ))
          ) : (
            <>
              {hasPrint && artworkUrl && sideCfg && hasArtwork && (
                <div
                  className="absolute"
                  style={{
                    left: `${sideCfg.artwork.xPercent * 100}%`,
                    top: `${sideCfg.artwork.yPercent * 100}%`,
                    width: `${Math.min(
                      92,
                      Math.max(16, (sideCfg.artwork.widthCm / effZoneW) * 100)
                    )}%`,
                    transform: `translate(-50%, -50%) rotate(${sideCfg.artwork.rotationDeg}deg)`,
                  }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={artworkUrl}
                    alt="Custom print preview"
                    className="w-full h-auto object-contain"
                    draggable={false}
                  />
                </div>
              )}

              {hasText && sideCfg && (
                <div
                  className="absolute whitespace-nowrap px-1.5 py-0.5"
                  style={{
                    left: `${sideCfg.text.xPercent * 100}%`,
                    top: `${sideCfg.text.yPercent * 100}%`,
                    transform: `translate(-50%, -50%) rotate(${sideCfg.text.rotationDeg}deg)`,
                    fontFamily: sideCfg.text.fontFamily,
                    fontWeight: sideCfg.text.fontWeight,
                    color: sideCfg.text.colorHex,
                    fontSize: `${Math.max(
                      9,
                      Math.round((sideCfg.text.fontSizeCm / effZoneH) * 140)
                    )}px`,
                    letterSpacing: `${sideCfg.text.letterSpacingEm}em`,
                  }}
                >
                  {sideCfg.text.text}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
