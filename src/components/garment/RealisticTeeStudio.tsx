"use client";

import React, { useRef } from "react";
import type { PrintSide, PrintSideConfig } from "@/lib/types";
import { sideHasPrintContent } from "@/lib/pricing";

export type GarmentVisualMode = "hologram" | "realistic" | "print-area";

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
 * High-craft, studio-shaded, wearable T-shirt component.
 * Supports Realistic Cotton, Signature Green Hologram + Blue Occupied-Area Mask,
 * and Print-Area Visualization across Front, Back, Left Sleeve, and Right Sleeve.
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
  const isHologram = visualMode === "hologram";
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

  const baseFill = isHologram
    ? "rgba(16, 185, 129, 0.14)"
    : isDark
      ? "url(#teeDarkGrad)"
      : "url(#teeLightGrad)";

  const seamStroke = isHologram
    ? "#10B981"
    : isDark
      ? "rgba(255,255,255,0.14)"
      : "rgba(10,10,12,0.14)";

  const collarInner = isHologram
    ? "rgba(16, 185, 129, 0.08)"
    : isDark
      ? "#040404"
      : "#DCDEE4";

  const foldStroke = isHologram
    ? "rgba(16, 185, 129, 0.25)"
    : isDark
      ? "rgba(255,255,255,0.06)"
      : "rgba(10,10,12,0.06)";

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
        const ry = Math.max(-24, Math.min(24, dx * 0.14));
        const rx = Math.max(-14, Math.min(14, -dy * 0.1));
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
        {/* Soft floor shadow */}
        <div
          aria-hidden="true"
          className={`absolute bottom-2 left-1/2 -translate-x-1/2 w-56 h-7 rounded-full blur-md pointer-events-none ${
            isHologram ? "bg-emerald-500/20" : "bg-obsidian/15"
          }`}
        />

        <svg
          viewBox="0 0 420 460"
          className="w-full h-full drop-shadow-[0_22px_32px_rgba(10,10,12,0.14)]"
          aria-label={`VYBEX ${fitCode} T-shirt ${activeSide} in ${visualMode} mode`}
        >
          <defs>
            <linearGradient id="teeDarkGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#191919" />
              <stop offset="50%" stopColor="#0A0A0A" />
              <stop offset="100%" stopColor="#040404" />
            </linearGradient>
            <linearGradient id="teeLightGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="68%" stopColor="#FFFFFF" />
              <stop offset="100%" stopColor="#E5E7EB" />
            </linearGradient>
            {isHologram && (
              <pattern
                id="holoScanlines"
                width="8"
                height="8"
                patternUnits="userSpaceOnUse"
              >
                <line
                  x1="0"
                  y1="0"
                  x2="8"
                  y2="0"
                  stroke="rgba(16,185,129,0.22)"
                  strokeWidth="1"
                />
              </pattern>
            )}
          </defs>

          {isSleeveView ? (
            <>
              {/* Focused Wearable Sleeve Silhouette */}
              <path
                d={
                  activeSide === "leftSleeve"
                    ? "M130 70 L290 95 L320 350 L95 330 L110 180 Z"
                    : "M290 70 L130 95 L100 350 L325 330 L310 180 Z"
                }
                fill={baseFill}
                stroke={seamStroke}
                strokeWidth="1.8"
              />
              {isHologram && (
                <path
                  d={
                    activeSide === "leftSleeve"
                      ? "M130 70 L290 95 L320 350 L95 330 L110 180 Z"
                      : "M290 70 L130 95 L100 350 L325 330 L310 180 Z"
                  }
                  fill="url(#holoScanlines)"
                />
              )}
              <path
                d="M100 330 L320 345"
                fill="none"
                stroke={seamStroke}
                strokeWidth="1.5"
                strokeDasharray="4 3"
              />
            </>
          ) : isOversized ? (
            <>
              <path
                d="M150 48 C172 64 248 64 270 48 L322 64 C350 74 374 96 396 144 L344 176 L320 144 L320 408 C320 416 314 420 306 420 L114 420 C106 420 100 416 100 408 L100 144 L76 176 L24 144 C46 96 70 74 98 64 Z"
                fill={baseFill}
                stroke={seamStroke}
                strokeWidth="1.5"
              />
              {isHologram && (
                <path
                  d="M150 48 C172 64 248 64 270 48 L322 64 C350 74 374 96 396 144 L344 176 L320 144 L320 408 C320 416 314 420 306 420 L114 420 C106 420 100 416 100 408 L100 144 L76 176 L24 144 C46 96 70 74 98 64 Z"
                  fill="url(#holoScanlines)"
                />
              )}
              <path d="M100 144 Q112 104 128 66" fill="none" stroke={seamStroke} strokeWidth="1.2" />
              <path d="M320 144 Q308 104 292 66" fill="none" stroke={seamStroke} strokeWidth="1.2" />
            </>
          ) : (
            <>
              <path
                d="M152 50 C172 66 248 66 268 50 L312 64 C336 74 358 94 376 134 L330 164 L308 138 L306 406 C306 413 300 418 293 418 L127 418 C120 418 114 413 114 406 L112 138 L90 164 L44 134 C62 94 84 74 108 64 Z"
                fill={baseFill}
                stroke={seamStroke}
                strokeWidth="1.5"
              />
              {isHologram && (
                <path
                  d="M152 50 C172 66 248 66 268 50 L312 64 C336 74 358 94 376 134 L330 164 L308 138 L306 406 C306 413 300 418 293 418 L127 418 C120 418 114 413 114 406 L112 138 L90 164 L44 134 C62 94 84 74 108 64 Z"
                  fill="url(#holoScanlines)"
                />
              )}
              <path d="M112 138 Q120 100 132 68" fill="none" stroke={seamStroke} strokeWidth="1.2" />
              <path d="M308 138 Q300 100 288 68" fill="none" stroke={seamStroke} strokeWidth="1.2" />
            </>
          )}

          {/* Collar on Front/Back views */}
          {!isSleeveView &&
            (activeSide === "front" ? (
              <>
                <path
                  d="M150 48 C168 88 252 88 270 48 C246 58 174 58 150 48 Z"
                  fill={collarInner}
                />
                <path
                  d="M146 50 C166 94 254 94 274 50"
                  fill="none"
                  stroke={seamStroke}
                  strokeWidth="5"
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
                  strokeWidth="4.5"
                  strokeLinecap="round"
                />
              </>
            ))}

          {!isSleeveView && (
            <>
              <path d="M132 380 Q150 320 142 260" fill="none" stroke={foldStroke} strokeWidth="2.5" strokeLinecap="round" />
              <path d="M286 382 Q272 325 278 270" fill="none" stroke={foldStroke} strokeWidth="2.5" strokeLinecap="round" />
              <path d="M108 408 L312 408" fill="none" stroke={seamStroke} strokeWidth="1" strokeDasharray="3 3" />
            </>
          )}
        </svg>

        {/* Live Print Zone + Blue Hologram Occupied-Area Visualization */}
        <div
          className={`absolute overflow-hidden pointer-events-none ${
            isHologram
              ? "border border-dashed border-emerald-400/70"
              : isPrintArea || showPrintGuide
                ? `border border-dashed ${
                    isDark ? "border-acid-lime/70" : "border-obsidian/45"
                  }`
                : ""
          }`}
          style={
            isSleeveView
              ? { top: "30%", left: "30%", width: "40%", height: "38%" }
              : { top: "24%", left: "29%", width: "42%", height: "48%" }
          }
        >
          {/* Multi-layer rendering when sideCfg.layers exists */}
          {sideCfg?.layers && sideCfg.layers.length > 0 ? (
            sideCfg.layers
              .filter((l) => l.visible)
              .map((l) => (
                <div
                  key={l.id}
                  className={`absolute ${
                    isHologram
                      ? "bg-blue-500/35 ring-2 ring-blue-500 shadow-[0_0_12px_rgba(59,130,246,0.45)]"
                      : ""
                  }`}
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
                    clipPath: l.crop
                      ? `inset(${Math.round(l.crop.y * 100)}% ${Math.round(
                          (1 - (l.crop.x + l.crop.w)) * 100
                        )}% ${Math.round((1 - (l.crop.y + l.crop.h)) * 100)}% ${Math.round(
                          l.crop.x * 100
                        )}%)`
                      : undefined,
                  }}
                >
                  {l.kind === "text" && l.text?.trim() ? (
                    <span
                      className="whitespace-nowrap px-1"
                      style={{
                        fontFamily: l.fontFamily || "Space Grotesk",
                        fontWeight: l.fontWeight ?? 700,
                        color: isHologram ? "#DBEAFE" : l.colorHex || "#C8FF00",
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
                      className={`w-full h-auto object-contain ${isHologram ? "opacity-85" : ""}`}
                      draggable={false}
                    />
                  ) : null}
                </div>
              ))
          ) : (
            <>
              {/* Legacy single-artwork + single-text fallback */}
              {hasPrint && artworkUrl && sideCfg && hasArtwork && (
                <div
                  className={`absolute ${
                    isHologram
                      ? "bg-blue-500/35 ring-2 ring-blue-500 shadow-[0_0_14px_rgba(59,130,246,0.45)]"
                      : ""
                  }`}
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
                    className={`w-full h-auto object-contain ${
                      isHologram ? "opacity-85" : ""
                    }`}
                    draggable={false}
                  />
                </div>
              )}

              {hasText && sideCfg && (
                <div
                  className={`absolute whitespace-nowrap px-1.5 py-0.5 ${
                    isHologram
                      ? "bg-blue-500/35 ring-2 ring-blue-500 shadow-[0_0_12px_rgba(59,130,246,0.45)]"
                      : ""
                  }`}
                  style={{
                    left: `${sideCfg.text.xPercent * 100}%`,
                    top: `${sideCfg.text.yPercent * 100}%`,
                    transform: `translate(-50%, -50%) rotate(${sideCfg.text.rotationDeg}deg)`,
                    fontFamily: sideCfg.text.fontFamily,
                    fontWeight: sideCfg.text.fontWeight,
                    color: isHologram ? "#DBEAFE" : sideCfg.text.colorHex,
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
