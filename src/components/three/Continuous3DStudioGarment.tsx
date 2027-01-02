"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { Copy, RotateCw, Trash2 } from "lucide-react";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { type GarmentVisualMode } from "@/components/garment/RealisticTeeStudio";
import {
  MATTE_BLACK_HEX,
  MATTE_WHITE_HEX,
  TEE_PRINT_Z_OFFSET,
  addTeeStudioLights,
  assembleTeeGroup,
  buildCurvedDecalPatch,
  buildExtrudedTeeGeometries,
  computeTeeFitDistance,
  createGroundShadowTexture,
  getPrintPatchBounds,
  sampleTorsoSurfaceZ,
} from "@/components/three/TShirtModel";
import {
  ensureFontLoaded,
  getCanvasFontFamily,
  resolveFontThickness,
} from "@/lib/fonts";
import type { PrintSide, StudioLayerItem } from "@/lib/types";

export type GarmentAnglePreset = "front" | "back";

export interface Continuous3DStudioGarmentProps {
  isDark: boolean;
  fitCode: "regular" | "oversized";
  visualMode?: GarmentVisualMode;
  targetAngle: GarmentAnglePreset;
  zoomScale?: number;
  resetSignal?: number;
  layers: StudioLayerItem[];
  selectedLayerId?: string | null;
  /** True in editor, false in read-only cart preview. Defaults to interactivePlacement. */
  editable?: boolean;
  interactivePlacement?: boolean;
  /** Cart auto-rotate: smoothly spins 1 turn every 12s, pauses on drag, resumes 2s after release. */
  autoRotate?: boolean;
  /** When false, disables free drag-orbit so only Front/Back buttons control the side. */
  allowOrbit?: boolean;
  /** Optional fallback thumbnail image displayed if WebGL fails to initialize. */
  fallbackThumbnailUrl?: string | null;
  /** Optional real-world print zone cm sizes (defaults: front 28x36, back 30x40). */
  frontZoneSize?: { widthCm: number; heightCm: number };
  backZoneSize?: { widthCm: number; heightCm: number };
  syncedRot?: { y: number; x: number } | null;
  onUserRotate?: (rot: { y: number; x: number }) => void;
  /** Fires when user manually drags or snaps view (e.g. cart can stop auto-rotate on Front/Back click). */
  onUserDragStart?: () => void;
  allowedSurfaces?: PrintSide[];
  onSelectLayer?: (layerId: string | null) => void;
  onMoveLayer?: (layerId: string, surface: PrintSide, xPercent: number, yPercent: number) => void;
  onUpdateLayer?: (
    layerId: string,
    patch: Partial<StudioLayerItem>,
    commit?: boolean
  ) => void;
  onDuplicateLayer?: (layerId: string) => void;
  onDeleteLayer?: (layerId: string, meta?: { viaTrash?: boolean }) => void;
  onCaptureReady?: (captureFn: (() => string | null) | null) => void;
  onDropPayload?: (
    surface: PrintSide,
    xPercent: number,
    yPercent: number,
    rawDesign: string,
    rawSticker: string
  ) => void;
}

interface PlacementGuideState {
  surface: PrintSide;
  xPercent: number;
  yPercent: number;
  valid: boolean;
  widthCm: number;
  heightCm: number;
}

const VIEW_AZIMUTH: Record<GarmentAnglePreset, number> = {
  front: 0,
  back: Math.PI,
};
const LOCKED_POLAR = Math.PI / 2;
const ORBIT_TARGET = new THREE.Vector3(0, -0.05, 0);
const AUTO_ROTATE_RAD_PER_SEC = (Math.PI * 2) / 12; // 1 full turn every 12 seconds
const AUTO_ROTATE_RESUME_MS = 2000;
const TRASH_ZONE_SIZE_PX = 72;

/** Normalize angle delta into [-PI, PI] for shortest-path azimuth rotation. */
function shortestAngleDelta(fromRad: number, toRad: number): number {
  let d = (toRad - fromRad) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/** Clamp a sticker center inside its active print zone accounting for half dimensions. */
export function clampLayerCenter(
  xPercent: number,
  yPercent: number,
  widthCm: number,
  heightCm: number,
  zoneW: number,
  zoneH: number
): { xPercent: number; yPercent: number } {
  const halfW = Math.min(0.46, Math.max(0.04, widthCm / Math.max(1, zoneW) / 2));
  const halfH = Math.min(0.46, Math.max(0.04, heightCm / Math.max(1, zoneH) / 2));
  const minX = halfW;
  const maxX = 1 - halfW;
  const minY = halfH;
  const maxY = 1 - halfH;
  return {
    xPercent: Number(Math.max(minX, Math.min(maxX, xPercent)).toFixed(4)),
    yPercent: Number(Math.max(minY, Math.min(maxY, yPercent)).toFixed(4)),
  };
}

/**
 * Rasterizes any SVG (inline data URL or .svg file) or raster image (PNG/JPG/WebP)
 * into a crisp, high-resolution (>=1024px longest side) transparent HTMLCanvasElement.
 * Fixes browsers returning tiny/zero naturalWidth for SVGs with percentage/missing dimensions.
 */
type RasterResult =
  | { status: "ok"; canvas: HTMLCanvasElement; width: number; height: number }
  | { status: "error"; message: string };

const rasterCache = new Map<string, Promise<RasterResult>>();
const resolvedRasterCache = new Map<string, RasterResult>();
const fontReadyCache = new Map<string, boolean>();
const pendingFontKeys = new Set<string>();

function normalizeSvgDimensions(svgText: string, minLongSide: number): {
  svg: string;
  width: number;
  height: number;
} {
  let aspect = 1;
  const vbMatch = svgText.match(/viewBox\s*=\s*["']\s*([-\d.]+)\s+([-\d.]+)\s+([\d.]+)\s+([\d.]+)\s*["']/i);
  if (vbMatch) {
    const vw = parseFloat(vbMatch[3]);
    const vh = parseFloat(vbMatch[4]);
    if (vw > 0 && vh > 0) aspect = vw / vh;
  }

  let width: number;
  let height: number;
  if (aspect >= 1) {
    width = minLongSide;
    height = Math.max(64, Math.round(minLongSide / aspect));
  } else {
    height = minLongSide;
    width = Math.max(64, Math.round(minLongSide * aspect));
  }

  // Strip percentage or existing width/height on the root <svg> tag and inject explicit pixel dimensions
  const patched = svgText.replace(/<svg\b([^>]*)>/i, (_match, attrs: string) => {
    const cleaned = attrs
      .replace(/\swidth\s*=\s*["'][^"']*["']/gi, "")
      .replace(/\sheight\s*=\s*["'][^"']*["']/gi, "");
    return `<svg${cleaned} width="${width}" height="${height}">`;
  });

  return { svg: patched, width, height };
}

function loadRawImage(src: string, useCrossOrigin: boolean): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (useCrossOrigin) img.crossOrigin = "anonymous";
    img.onload = async () => {
      try {
        if (typeof img.decode === "function") {
          await img.decode();
        }
      } catch {
        // Ignore decode warning if image already loaded cleanly
      }
      resolve(img);
    };
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

function rasterizeArtworkToCanvas(src: string): Promise<RasterResult> {
  const already = resolvedRasterCache.get(src);
  if (already) return Promise.resolve(already);

  const cached = rasterCache.get(src);
  if (cached) return cached;

  const targetLongSide = 1024;

  const job = (async (): Promise<RasterResult> => {
    try {
      const isDataSvg = /^data:image\/svg\+xml/i.test(src);
      const isSvgUrl = !src.startsWith("data:") && /\.svg(\?.*)?$/i.test(src);

      if (isDataSvg || isSvgUrl) {
        let rawSvg = "";
        if (isDataSvg) {
          const commaIdx = src.indexOf(",");
          if (commaIdx === -1) throw new Error("Malformed SVG data URL");
          const header = src.slice(0, commaIdx);
          const payload = src.slice(commaIdx + 1);
          rawSvg = /;base64/i.test(header) ? atob(payload) : decodeURIComponent(payload);
        } else {
          const res = await fetch(src);
          if (!res.ok) throw new Error(`SVG fetch failed (${res.status}) for ${src}`);
          rawSvg = await res.text();
        }

        const { svg, width, height } = normalizeSvgDimensions(rawSvg, targetLongSide);
        const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
        const blobUrl = URL.createObjectURL(blob);
        try {
          const img = await loadRawImage(blobUrl, false);
          const c = document.createElement("canvas");
          c.width = width;
          c.height = height;
          const ctx = c.getContext("2d");
          if (!ctx) throw new Error("Could not create 2D raster canvas");
          ctx.clearRect(0, 0, width, height);
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = "high";
          ctx.drawImage(img, 0, 0, width, height);
          const ok: RasterResult = { status: "ok", canvas: c, width, height };
          resolvedRasterCache.set(src, ok);
          return ok;
        } finally {
          URL.revokeObjectURL(blobUrl);
        }
      }

      const isDataOrBlob = src.startsWith("data:") || src.startsWith("blob:");
      const img = await loadRawImage(src, !isDataOrBlob);
      const nw = img.naturalWidth || 0;
      const nh = img.naturalHeight || 0;
      if (nw <= 0 || nh <= 0) {
        throw new Error(`Image loaded with zero dimensions: ${src}`);
      }
      const longSide = Math.max(nw, nh);
      const scale = longSide < targetLongSide ? targetLongSide / longSide : 1;
      const width = Math.max(1, Math.round(nw * scale));
      const height = Math.max(1, Math.round(nh * scale));

      const c = document.createElement("canvas");
      c.width = width;
      c.height = height;
      const ctx = c.getContext("2d");
      if (!ctx) throw new Error("Could not create 2D raster canvas");
      ctx.clearRect(0, 0, width, height);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(img, 0, 0, width, height);
      const ok: RasterResult = { status: "ok", canvas: c, width, height };
      resolvedRasterCache.set(src, ok);
      return ok;
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      console.error("[VYBEX Decal] Failed to rasterize artwork:", src.slice(0, 120), err);
      rasterCache.delete(src);
      return { status: "error", message };
    }
  })();

  rasterCache.set(src, job);
  return job;
}

/** Draws a crisp broken-image outline icon — NEVER a plain filled square. */
function drawBrokenArtworkIcon(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const hw = w / 2;
  const hh = h / 2;
  const r = Math.min(w, h) * 0.08;
  ctx.save();
  ctx.strokeStyle = "#F87171";
  ctx.lineWidth = Math.max(4, Math.min(w, h) * 0.03);
  ctx.setLineDash([Math.max(8, w * 0.06), Math.max(6, w * 0.04)]);
  ctx.strokeRect(-hw + r, -hh + r, w - r * 2, h - r * 2);
  ctx.setLineDash([]);
  const s = Math.min(w, h) * 0.2;
  ctx.beginPath();
  ctx.moveTo(-s, -s);
  ctx.lineTo(s, s);
  ctx.moveTo(s, -s);
  ctx.lineTo(-s, s);
  ctx.stroke();
  ctx.restore();
}

function paintSurfaceBufferSync(params: {
  buffer: HTMLCanvasElement;
  surface: PrintSide;
  layers: StudioLayerItem[];
  visualMode: GarmentVisualMode;
  isDark: boolean;
  zoneWidthCm: number;
  zoneHeightCm: number;
  activeGuide: PlacementGuideState | null;
  draggingLayerId: string | null;
  overTrash: boolean;
  deletingLayerId: string | null;
}): { missingAssets: string[]; missingFonts: Array<{ family: string; weight: number; px: number; key: string }> } {
  const {
    buffer,
    surface,
    layers,
    visualMode,
    isDark,
    zoneWidthCm,
    zoneHeightCm,
    activeGuide,
    draggingLayerId,
    overTrash,
    deletingLayerId,
  } = params;
  const ctx = buffer.getContext("2d");
  const missingAssets: string[] = [];
  const missingFonts: Array<{ family: string; weight: number; px: number; key: string }> = [];
  if (!ctx) return { missingAssets, missingFonts };

  const W = buffer.width;
  const H = buffer.height;
  ctx.clearRect(0, 0, W, H);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";

  // Thin flat print-area outline ONLY when "Print Areas" toggle is active
  if (visualMode === "print-area") {
    ctx.save();
    ctx.strokeStyle = isDark ? "rgba(212, 180, 117, 0.85)" : "rgba(31, 27, 24, 0.55)";
    ctx.lineWidth = Math.max(4, Math.round(W * 0.004));
    ctx.strokeRect(6, 6, W - 12, H - 12);
    ctx.restore();
  }

  const surfaceLayers = layers.filter((l) => l.surface === surface && l.visible);

  for (let i = 0; i < surfaceLayers.length; i++) {
    const layer = surfaceLayers[i];
    const cx = layer.xPercent * W;
    const cy = layer.yPercent * H;
    const drawW = Math.min(W * 0.96, Math.max(32, (layer.widthCm / zoneWidthCm) * W));
    const drawH = Math.min(H * 0.96, Math.max(32, (layer.heightCm / zoneHeightCm) * H));

    let extraScale = 1;
    let extraAlpha = 1;
    if (deletingLayerId === layer.id) {
      extraScale = 0.08;
      extraAlpha = 0.15;
    } else if (draggingLayerId === layer.id && overTrash) {
      extraScale = 0.62;
      extraAlpha = 0.72;
    }

    ctx.save();
    ctx.globalAlpha = extraAlpha;
    ctx.translate(cx, cy);
    ctx.rotate((layer.rotationDeg * Math.PI) / 180);
    ctx.scale((layer.flipX ? -1 : 1) * extraScale, (layer.flipY ? -1 : 1) * extraScale);

    if (layer.kind === "text" && layer.text?.trim()) {
      const px = Math.max(20, Math.round(((layer.fontSizeCm ?? 3.2) / zoneHeightCm) * H));
      const requestedFont = layer.fontFamily || "DM Sans";
      const resolved = resolveFontThickness(requestedFont, layer.thickness ?? 2);
      const fontKey = `${requestedFont}::${resolved.fontWeight}`;
      const isReady = fontReadyCache.get(fontKey);
      if (isReady === undefined && !pendingFontKeys.has(fontKey)) {
        missingFonts.push({ family: requestedFont, weight: resolved.fontWeight, px, key: fontKey });
      }
      const fontCss = isReady ? getCanvasFontFamily(requestedFont) : "sans-serif";
      const color = layer.colorHex || (isDark ? "#F2F2EF" : "#1A1A1C");
      ctx.font = `${resolved.fontWeight} ${px}px ${fontCss}`;
      ctx.fillStyle = color;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      if (resolved.fauxStrokeRatio > 0) {
        ctx.strokeStyle = color;
        ctx.lineWidth = Math.max(1.5, px * resolved.fauxStrokeRatio);
        ctx.lineJoin = "round";
        ctx.miterLimit = 2;
        ctx.strokeText(layer.text.trim(), 0, 0, W * 0.92);
      }
      ctx.fillText(layer.text.trim(), 0, 0, W * 0.92);
    } else if (layer.src) {
      const raster = resolvedRasterCache.get(layer.src);
      if (raster && raster.status === "ok") {
        const nw = raster.width;
        const nh = raster.height;
        const crop = layer.crop;
        const sx = crop ? Math.max(0, crop.x * nw) : 0;
        const sy = crop ? Math.max(0, crop.y * nh) : 0;
        const sw = crop ? Math.max(12, crop.w * nw) : nw;
        const sh = crop ? Math.max(12, crop.h * nh) : nh;

        const aspect = sw > 0 && sh > 0 ? sw / sh : 1;
        let fw = drawW;
        let fh = drawW / aspect;
        if (fh > drawH) {
          fh = drawH;
          fw = drawH * aspect;
        }
        ctx.drawImage(raster.canvas, sx, sy, sw, sh, -fw / 2, -fh / 2, fw, fh);
      } else if (raster && raster.status === "error") {
        drawBrokenArtworkIcon(ctx, drawW, drawH);
      } else {
        missingAssets.push(layer.src);
        // Subtle dashed outline placeholder only while a brand-new URL loads the first time
        ctx.strokeStyle = isDark ? "rgba(255,255,255,0.45)" : "rgba(17,24,39,0.35)";
        ctx.lineWidth = 3;
        ctx.setLineDash([10, 8]);
        ctx.strokeRect(-drawW / 2, -drawH / 2, drawW, drawH);
      }
    }

    ctx.restore();
  }

  // Outline-only drop preview guide (never a flat filled square)
  if (activeGuide && activeGuide.surface === surface) {
    const cx = activeGuide.xPercent * W;
    const cy = activeGuide.yPercent * H;
    const gw = Math.min(W * 0.94, Math.max(48, (activeGuide.widthCm / zoneWidthCm) * W));
    const gh = Math.min(H * 0.94, Math.max(48, (activeGuide.heightCm / zoneHeightCm) * H));
    ctx.save();
    ctx.strokeStyle = activeGuide.valid ? "#D4B475" : "#F87171";
    ctx.lineWidth = Math.max(4, Math.round(W * 0.004));
    ctx.setLineDash([14, 10]);
    ctx.strokeRect(cx - gw / 2, cy - gh / 2, gw, gh);
    ctx.restore();
  }

  return { missingAssets, missingFonts };
}

export function createSculptedTeeObject(options?: {
  isDark?: boolean;
  fitCode?: "regular" | "oversized";
}): THREE.Group {
  const isDark = Boolean(options?.isDark);
  const isOversized = options?.fitCode === "oversized";
  const geos = buildExtrudedTeeGeometries();
  const baseColor = new THREE.Color(isDark ? MATTE_BLACK_HEX : MATTE_WHITE_HEX);
  const fabricMat = new THREE.MeshLambertMaterial({
    color: baseColor,
    side: THREE.DoubleSide,
  });
  const innerMat = new THREE.MeshLambertMaterial({
    color: baseColor.clone().multiplyScalar(0.55),
    side: THREE.DoubleSide,
  });
  const teeGroup = assembleTeeGroup(geos, fabricMat, innerMat);
  if (isOversized) {
    teeGroup.scale.set(1.06, 1.02, 1.04);
  }
  return teeGroup;
}

/** Small accessible circular toolbar icon button (36px desktop / 44px mobile) with ~150ms tooltip. */
function ToolbarIconButton({
  label,
  onClick,
  danger,
  children,
}: {
  label: string;
  onClick: () => void;
  danger?: boolean;
  children: React.ReactNode;
}) {
  const [showTip, setShowTip] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const onEnter = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setShowTip(true), 150);
  };
  const onLeave = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setShowTip(false);
  };

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  return (
    <div className="relative inline-flex shrink-0">
      <button
        type="button"
        aria-label={label}
        onMouseEnter={onEnter}
        onMouseLeave={onLeave}
        onFocus={onEnter}
        onBlur={onLeave}
        onClick={(e) => {
          e.stopPropagation();
          onClick();
        }}
        className={`flex h-11 w-11 sm:h-9 sm:w-9 items-center justify-center rounded-full border transition-all active:scale-95 focus:outline-none focus:ring-2 ${
          danger
            ? "border-red-500/40 bg-red-600/90 text-white hover:bg-red-500 focus:ring-red-400/70"
            : "border-white/15 bg-[#1A202A] text-zinc-100 hover:border-white/35 hover:bg-[#252D3B] focus:ring-[#7FD1C2]/60"
        }`}
      >
        {children}
      </button>
      {showTip && (
        <span
          role="tooltip"
          className="pointer-events-none absolute bottom-[calc(100%+7px)] left-1/2 -translate-x-1/2 z-[60] whitespace-nowrap rounded-md border border-white/15 bg-[#0C0F14] px-2 py-1 font-mono text-[10px] text-zinc-100 shadow-lg"
        >
          {label}
        </span>
      )}
    </div>
  );
}

export function Continuous3DStudioGarment({
  isDark,
  fitCode,
  visualMode = "realistic",
  targetAngle,
  zoomScale = 1,
  resetSignal = 0,
  layers,
  selectedLayerId = null,
  editable,
  interactivePlacement = false,
  autoRotate = false,
  allowOrbit = true,
  fallbackThumbnailUrl = null,
  frontZoneSize,
  backZoneSize,
  syncedRot,
  onUserRotate,
  onUserDragStart,
  allowedSurfaces,
  onSelectLayer,
  onMoveLayer,
  onUpdateLayer,
  onDuplicateLayer,
  onDeleteLayer,
  onCaptureReady,
  onDropPayload,
}: Continuous3DStudioGarmentProps) {
  const isEditable = editable ?? interactivePlacement;

  const containerRef = useRef<HTMLDivElement>(null);
  const canvasHostRef = useRef<HTMLDivElement>(null);
  const gizmoBoxRef = useRef<HTMLDivElement>(null);
  const gizmoToolbarRef = useRef<HTMLDivElement>(null);
  const trashZoneRef = useRef<HTMLDivElement>(null);
  const gizmoCenterRef = useRef<{ x: number; y: number; boxW: number; boxH: number }>({
    x: 0,
    y: 0,
    boxW: 80,
    boxH: 80,
  });

  const [webglError, setWebglError] = useState<string | null>(null);
  const [sceneReady, setSceneReady] = useState(false);
  const [activeGuide, setActiveGuide] = useState<PlacementGuideState | null>(null);
  const [liveRotateDeg, setLiveRotateDeg] = useState<number | null>(null);
  const [isDraggingSticker, setIsDraggingSticker] = useState(false);
  const [isOverTrash, setIsOverTrash] = useState(false);
  const [deletingLayerId, setDeletingLayerId] = useState<string | null>(null);
  const [hoveringSticker, setHoveringSticker] = useState(false);
  const [rotatePulse, setRotatePulse] = useState(false);

  const getZoneSize = useCallback(
    (surface: PrintSide): { zw: number; zh: number } => {
      if (surface === "back") {
        return {
          zw: backZoneSize?.widthCm ?? 30,
          zh: backZoneSize?.heightCm ?? 40,
        };
      }
      if (surface === "leftSleeve" || surface === "rightSleeve") {
        return { zw: 12, zh: 12 };
      }
      return {
        zw: frontZoneSize?.widthCm ?? 28,
        zh: frontZoneSize?.heightCm ?? 36,
      };
    },
    [backZoneSize?.heightCm, backZoneSize?.widthCm, frontZoneSize?.heightCm, frontZoneSize?.widthCm]
  );

  const baseFitDistRef = useRef(7.5);
  const camTransitionRef = useRef<{
    active: boolean;
    targetAzimuth: number;
    targetDist: number;
  }>({
    active: false,
    targetAzimuth: VIEW_AZIMUTH[targetAngle],
    targetDist: 7.5,
  });
  const controlsRef = useRef<OrbitControls | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const dragStickerRef = useRef<{ layerId: string; surface: PrintSide } | null>(null);
  const pointerDownPosRef = useRef<{ x: number; y: number; hitEmpty: boolean } | null>(null);
  const gizmoHoverRef = useRef(false);
  const handleDragActiveRef = useRef(false);
  const teeGroupRef = useRef<THREE.Group | null>(null);
  const isInitialMountRef = useRef(true);
  const overTrashRef = useRef(false);
  const isDraggingStickerRef = useRef(false);
  const userDraggingOrbitRef = useRef(false);
  const autoRotateRef = useRef(autoRotate);
  autoRotateRef.current = autoRotate;
  const allowOrbitRef = useRef(allowOrbit);
  allowOrbitRef.current = allowOrbit;
  const resumeAutoRotateAtRef = useRef<number>(0);

  const fitCodeRef = useRef(fitCode);
  fitCodeRef.current = fitCode;
  const isDarkRef = useRef(isDark);
  isDarkRef.current = isDark;
  const layersRef = useRef(layers);
  layersRef.current = layers;
  const visualModeRef = useRef(visualMode);
  visualModeRef.current = visualMode;
  const activeGuideRef = useRef(activeGuide);
  activeGuideRef.current = activeGuide;
  const isDraggingStickerStateRef = useRef(isDraggingSticker);
  isDraggingStickerStateRef.current = isDraggingSticker;
  const isOverTrashStateRef = useRef(isOverTrash);
  isOverTrashStateRef.current = isOverTrash;
  const deletingLayerIdRef = useRef(deletingLayerId);
  deletingLayerIdRef.current = deletingLayerId;
  const assetRevisionRef = useRef(0);
  const allowedSurfacesRef = useRef(allowedSurfaces);
  allowedSurfacesRef.current = allowedSurfaces;
  const isEditableRef = useRef(isEditable);
  isEditableRef.current = isEditable;
  const selectedLayerIdRef = useRef(selectedLayerId);
  selectedLayerIdRef.current = selectedLayerId;
  const getZoneSizeRef = useRef(getZoneSize);
  getZoneSizeRef.current = getZoneSize;

  const onUserRotateRef = useRef(onUserRotate);
  onUserRotateRef.current = onUserRotate;
  const onUserDragStartRef = useRef(onUserDragStart);
  onUserDragStartRef.current = onUserDragStart;
  const onUpdateLayerRef = useRef(onUpdateLayer);
  onUpdateLayerRef.current = onUpdateLayer;
  const onDeleteLayerRef = useRef(onDeleteLayer);
  onDeleteLayerRef.current = onDeleteLayer;
  const onDuplicateLayerRef = useRef(onDuplicateLayer);
  onDuplicateLayerRef.current = onDuplicateLayer;
  const onCaptureReadyRef = useRef(onCaptureReady);
  onCaptureReadyRef.current = onCaptureReady;

  const activeGizmoLayer =
    isEditable && selectedLayerId
      ? layers.find(
          (l) =>
            l.id === selectedLayerId &&
            l.visible &&
            (!allowedSurfaces || allowedSurfaces.includes(l.surface))
        ) ?? null
      : null;

  const activeGizmoIdRef = useRef<string | null>(null);
  activeGizmoIdRef.current = activeGizmoLayer?.id ?? null;

  const raycastCtxRef = useRef<{
    camera: THREE.PerspectiveCamera;
    surfaces: Array<{ surface: PrintSide; mesh: THREE.Mesh }>;
    raycaster: THREE.Raycaster;
  } | null>(null);

  const texRef = useRef<{
    front: {
      canvas: HTMLCanvasElement;
      buffer: HTMLCanvasElement;
      tex: THREE.CanvasTexture;
    };
    back: {
      canvas: HTMLCanvasElement;
      buffer: HTMLCanvasElement;
      tex: THREE.CanvasTexture;
    };
  } | null>(null);

  const fabricMatRef = useRef<THREE.MeshLambertMaterial | null>(null);
  const innerMatRef = useRef<THREE.MeshLambertMaterial | null>(null);
  const lastSurfaceSigRef = useRef<{ front: string; back: string }>({ front: "", back: "" });
  const repaintRafRef = useRef<number | null>(null);
  const [assetRevision, setAssetRevision] = useState(0);

  // Rotate selected sticker +90° clockwise around its center (wraps 360 -> 0), undoable
  const rotateSelected90 = useCallback(() => {
    if (!activeGizmoLayer || activeGizmoLayer.locked) return;
    const normalized = ((Math.round(activeGizmoLayer.rotationDeg / 90) * 90 + 90) % 360 + 360) % 360;
    setRotatePulse(true);
    setTimeout(() => setRotatePulse(false), 160);
    onUpdateLayerRef.current?.(activeGizmoLayer.id, { rotationDeg: normalized }, true);
  }, [activeGizmoLayer]);

  // Keyboard shortcuts for selected sticker (R = +90°, Delete/Backspace, Ctrl/Cmd+D, Arrows nudge 1px / Shift 10px)
  useEffect(() => {
    if (!isEditable || !activeGizmoLayer) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === "input" || tag === "textarea" || tag === "select" || target?.isContentEditable) {
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "d") {
        e.preventDefault();
        if (!activeGizmoLayer.locked) {
          onDuplicateLayerRef.current?.(activeGizmoLayer.id);
        }
        return;
      }
      if (e.key === "Delete" || e.key === "Backspace") {
        e.preventDefault();
        onDeleteLayerRef.current?.(activeGizmoLayer.id);
        return;
      }
      if (activeGizmoLayer.locked) return;

      if (!e.ctrlKey && !e.metaKey && !e.altKey && e.key.toLowerCase() === "r") {
        e.preventDefault();
        rotateSelected90();
        return;
      }

      const stepPx = e.shiftKey ? 10 : 1;
      const stepPct = stepPx / 260;
      const { zw, zh } = getZoneSizeRef.current(activeGizmoLayer.surface);
      let nextX = activeGizmoLayer.xPercent;
      let nextY = activeGizmoLayer.yPercent;
      if (e.key === "ArrowLeft") nextX -= stepPct;
      else if (e.key === "ArrowRight") nextX += stepPct;
      else if (e.key === "ArrowUp") nextY -= stepPct;
      else if (e.key === "ArrowDown") nextY += stepPct;
      else return;

      e.preventDefault();
      const clamped = clampLayerCenter(
        nextX,
        nextY,
        activeGizmoLayer.widthCm,
        activeGizmoLayer.heightCm,
        zw,
        zh
      );
      onUpdateLayerRef.current?.(activeGizmoLayer.id, clamped, true);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeGizmoLayer, isEditable, rotateSelected90]);

  const moveCameraToAngle = useCallback((angle: GarmentAnglePreset, dist?: number) => {
    const d = dist ?? baseFitDistRef.current;
    camTransitionRef.current = {
      active: true,
      targetAzimuth: VIEW_AZIMUTH[angle],
      targetDist: d,
    };
  }, []);

  useEffect(() => {
    if (isInitialMountRef.current) {
      isInitialMountRef.current = false;
      return;
    }
    moveCameraToAngle(targetAngle);
  }, [targetAngle, moveCameraToAngle]);

  useEffect(() => {
    if (!syncedRot || !cameraRef.current || !controlsRef.current) return;
    const dist = cameraRef.current.position.distanceTo(ORBIT_TARGET);
    const spherical = new THREE.Spherical(dist, LOCKED_POLAR, syncedRot.y);
    const pos = new THREE.Vector3().setFromSpherical(spherical).add(ORBIT_TARGET);
    cameraRef.current.position.copy(pos);
    controlsRef.current.target.copy(ORBIT_TARGET);
    camTransitionRef.current.active = false;
  }, [syncedRot]);

  useEffect(() => {
    if (!cameraRef.current || !controlsRef.current) return;
    const nextDist = Math.max(
      1.5,
      Math.min(12, baseFitDistRef.current / Math.max(0.75, Math.min(1.65, zoomScale)))
    );
    const offset = cameraRef.current.position.clone().sub(ORBIT_TARGET);
    const sph = new THREE.Spherical().setFromVector3(offset);
    camTransitionRef.current = {
      active: true,
      targetAzimuth: sph.theta,
      targetDist: nextDist,
    };
  }, [zoomScale]);

  useEffect(() => {
    if (resetSignal === 0) return;
    moveCameraToAngle(targetAngle, baseFitDistRef.current);
  }, [resetSignal, targetAngle, moveCameraToAngle]);

  // Keep resumeAutoRotateAtRef cleared whenever autoRotate is re-enabled
  useEffect(() => {
    if (autoRotate) {
      resumeAutoRotateAtRef.current = 0;
    }
  }, [autoRotate]);

  useEffect(() => {
    const container = containerRef.current;
    const canvasHost = canvasHostRef.current;
    if (!container || !canvasHost) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        preserveDrawingBuffer: true,
        powerPreference: "high-performance",
      });
    } catch {
      setWebglError("WebGL could not be initialized on this browser or device.");
      return;
    }

    const w = Math.max(200, container.clientWidth);
    const h = Math.max(200, container.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setClearColor(0x000000, 0);
    canvasHost.innerHTML = "";
    canvasHost.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(32, w / h, 0.1, 100);
    cameraRef.current = camera;

    addTeeStudioLights(scene);

    const isOversized = fitCodeRef.current === "oversized";
    const geos = buildExtrudedTeeGeometries();

    const baseColor = new THREE.Color(MATTE_BLACK_HEX);
    const fabricMat = new THREE.MeshLambertMaterial({
      color: baseColor,
      side: THREE.DoubleSide,
    });
    const innerMat = new THREE.MeshLambertMaterial({
      color: baseColor.clone().multiplyScalar(0.55),
      side: THREE.DoubleSide,
    });
    fabricMatRef.current = fabricMat;
    innerMatRef.current = innerMat;

    const teeGroup = assembleTeeGroup(geos, fabricMat, innerMat);
    if (isOversized) {
      teeGroup.scale.set(1.06, 1.02, 1.04);
    }
    scene.add(teeGroup);
    teeGroupRef.current = teeGroup;

    // Soft ground shadow plane 4.4 x 2.2 at y = -1.75
    const shadowTex = createGroundShadowTexture();
    const shadowGeo = new THREE.PlaneGeometry(4.4, 2.2);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
    });
    const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
    shadowMesh.rotation.x = -Math.PI / 2;
    shadowMesh.position.set(0, -1.75, 0);
    shadowMesh.renderOrder = 0;
    scene.add(shadowMesh);

    // Crisp fast 1024×1280 double-buffered decal textures (no mipmap regen during drag)
    const makeTex = (cw: number, ch: number) => {
      const canvas = document.createElement("canvas");
      canvas.width = cw;
      canvas.height = ch;
      const buffer = document.createElement("canvas");
      buffer.width = cw;
      buffer.height = ch;
      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.premultiplyAlpha = false;
      tex.minFilter = THREE.LinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.generateMipmaps = false;
      return { canvas, buffer, tex };
    };

    const frontT = makeTex(1024, 1280);
    const backT = makeTex(1024, 1280);
    texRef.current = { front: frontT, back: backT };
    lastSurfaceSigRef.current = { front: "", back: "" };

    // toneMapped: false ensures true sRGB print colors matching the sticker picker with zero lighting washout
    const makeDecalMat = (tex: THREE.CanvasTexture) =>
      new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        depthWrite: false,
        toneMapped: false,
        polygonOffset: true,
        polygonOffsetFactor: -4,
        polygonOffsetUnits: -4,
      });

    const frontPatchGeo = buildCurvedDecalPatch("front");
    const backPatchGeo = buildCurvedDecalPatch("back");
    const frontMat = makeDecalMat(frontT.tex);
    const backMat = makeDecalMat(backT.tex);
    const frontMesh = new THREE.Mesh(frontPatchGeo, frontMat);
    const backMesh = new THREE.Mesh(backPatchGeo, backMat);
    frontMesh.renderOrder = 2;
    backMesh.renderOrder = 2;
    teeGroup.add(frontMesh, backMesh);

    // OrbitControls: FREE 360° horizontal rotation ONLY (vertical angle strictly locked!)
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.copy(ORBIT_TARGET);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.enablePan = false;
    controls.enableZoom = false;
    controls.enableRotate = allowOrbitRef.current;
    controls.minPolarAngle = LOCKED_POLAR;
    controls.maxPolarAngle = LOCKED_POLAR;
    controls.minDistance = 1.5;
    controls.maxDistance = 12;
    controls.autoRotate = false; // Driven manually at exact 12s/turn in animate loop
    controlsRef.current = controls;

    const initialFit = computeTeeFitDistance(camera.fov, w / h);
    baseFitDistRef.current = initialFit;
    const initSph = new THREE.Spherical(initialFit, LOCKED_POLAR, VIEW_AZIMUTH[targetAngle]);
    camera.position.setFromSpherical(initSph).add(ORBIT_TARGET);
    camera.lookAt(ORBIT_TARGET);
    controls.update();

    const onControlStart = () => {
      camTransitionRef.current.active = false;
      userDraggingOrbitRef.current = true;
      onUserDragStartRef.current?.();
    };
    const onControlEnd = () => {
      userDraggingOrbitRef.current = false;
      if (autoRotateRef.current) {
        resumeAutoRotateAtRef.current = performance.now() + AUTO_ROTATE_RESUME_MS;
      }
    };
    const onControlChange = () => {
      if (!onUserRotateRef.current) return;
      const offset = camera.position.clone().sub(ORBIT_TARGET);
      const sph = new THREE.Spherical().setFromVector3(offset);
      onUserRotateRef.current({ y: sph.theta, x: 0 });
    };
    controls.addEventListener("start", onControlStart);
    controls.addEventListener("end", onControlEnd);
    controls.addEventListener("change", onControlChange);

    raycastCtxRef.current = {
      camera,
      raycaster: new THREE.Raycaster(),
      surfaces: [
        { surface: "front", mesh: frontMesh },
        { surface: "back", mesh: backMesh },
      ],
    };

    onCaptureReadyRef.current?.(() => {
      try {
        renderer.render(scene, camera);
        const src = renderer.domElement;
        const thumb = document.createElement("canvas");
        thumb.width = 160;
        thumb.height = 192;
        const tctx = thumb.getContext("2d");
        if (!tctx) return null;
        tctx.fillStyle = isDarkRef.current ? "#FFFFED" : "#0F1E3D";
        tctx.fillRect(0, 0, 160, 192);
        const scale = Math.min(160 / src.width, 192 / src.height);
        const dw = src.width * scale;
        const dh = src.height * scale;
        tctx.drawImage(src, (160 - dw) / 2, (192 - dh) / 2, dw, dh);
        return thumb.toDataURL("image/jpeg", 0.82);
      } catch {
        return null;
      }
    });

    const ro = new ResizeObserver((entries) => {
      const e = entries[0];
      if (!e) return;
      const nw = Math.max(200, e.contentRect.width);
      const nh = Math.max(200, e.contentRect.height);
      const aspect = nw / nh;
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
      const fit = computeTeeFitDistance(camera.fov, aspect);
      baseFitDistRef.current = fit;
      const offset = camera.position.clone().sub(ORBIT_TARGET);
      const sph = new THREE.Spherical().setFromVector3(offset);
      sph.radius = Math.max(1.5, Math.min(12, fit));
      sph.phi = LOCKED_POLAR;
      camera.position.setFromSpherical(sph).add(ORBIT_TARGET);
      controls.update();
    });
    ro.observe(container);

    let isVisible = true;
    const io = new IntersectionObserver((entries) => {
      isVisible = entries.some((entry) => entry.isIntersecting);
    });
    io.observe(container);

    const tmpNormal = new THREE.Vector3();
    const tmpCamDir = new THREE.Vector3();
    const tmpProj = new THREE.Vector3();
    const tmpOffset = new THREE.Vector3();
    const tmpSph = new THREE.Spherical();

    setSceneReady(true);

    let rafId = 0;
    let lastFrameTime = performance.now();
    const animate = (time: number) => {
      rafId = requestAnimationFrame(animate);
      if (!isVisible) return;
      const dt = Math.min(Math.max((time - lastFrameTime) / 1000, 0), 0.05);
      lastFrameTime = time;

      // Shortest-path spherical azimuth snap (never passes through the shirt)
      if (camTransitionRef.current.active) {
        tmpOffset.copy(camera.position).sub(ORBIT_TARGET);
        tmpSph.setFromVector3(tmpOffset);
        const deltaTheta = shortestAngleDelta(
          tmpSph.theta,
          camTransitionRef.current.targetAzimuth
        );
        const deltaR = camTransitionRef.current.targetDist - tmpSph.radius;
        const damp = 1 - Math.exp(-9 * dt);
        tmpSph.theta += deltaTheta * damp;
        tmpSph.radius += deltaR * damp;
        tmpSph.phi = LOCKED_POLAR;
        if (Math.abs(deltaTheta) < 0.005 && Math.abs(deltaR) < 0.01) {
          tmpSph.theta = camTransitionRef.current.targetAzimuth;
          tmpSph.radius = camTransitionRef.current.targetDist;
          camTransitionRef.current.active = false;
        }
        camera.position.setFromSpherical(tmpSph).add(ORBIT_TARGET);
        camera.lookAt(ORBIT_TARGET);
      } else if (
        autoRotateRef.current &&
        !userDraggingOrbitRef.current &&
        time >= resumeAutoRotateAtRef.current
      ) {
        // Exact 1 full turn every 12 seconds around Y axis
        tmpOffset.copy(camera.position).sub(ORBIT_TARGET);
        tmpSph.setFromVector3(tmpOffset);
        tmpSph.theta += AUTO_ROTATE_RAD_PER_SEC * dt;
        tmpSph.phi = LOCKED_POLAR;
        camera.position.setFromSpherical(tmpSph).add(ORBIT_TARGET);
        camera.lookAt(ORBIT_TARGET);
      }

      controls.update();
      renderer.render(scene, camera);

      // Update floating sticker gizmo & compact 3-button toolbar position in screen space
      const gizmoBox = gizmoBoxRef.current;
      const gizmoToolbar = gizmoToolbarRef.current;
      const gId = activeGizmoIdRef.current;
      const gLayer = gId
        ? layersRef.current.find((l) => l.id === gId && l.visible)
        : undefined;

      if (
        gizmoBox &&
        gizmoToolbar &&
        gLayer &&
        isEditableRef.current &&
        (gLayer.surface === "front" || gLayer.surface === "back")
      ) {
        tmpNormal.set(0, 0, gLayer.surface === "front" ? 1 : -1);
        tmpCamDir.copy(camera.position).sub(ORBIT_TARGET).normalize();
        if (tmpNormal.dot(tmpCamDir) <= 0.14) {
          gizmoBox.style.display = "none";
          gizmoToolbar.style.display = "none";
        } else {
          teeGroup.updateMatrixWorld();
          const cw = container.clientWidth;
          const ch = container.clientHeight;
          const bounds = getPrintPatchBounds(gLayer.surface);
          const { zw, zh } = getZoneSizeRef.current(gLayer.surface);
          const halfW = Math.min(0.46, Math.max(0.05, gLayer.widthCm / zw / 2));
          const halfH = Math.min(0.46, Math.max(0.05, gLayer.heightCm / zh / 2));

          const projectPt = (xp: number, yp: number) => {
            const x =
              gLayer.surface === "front"
                ? THREE.MathUtils.lerp(-bounds.halfW, bounds.halfW, xp)
                : THREE.MathUtils.lerp(bounds.halfW, -bounds.halfW, xp);
            const y = THREE.MathUtils.lerp(bounds.yMin, bounds.yMax, 1 - yp);
            const z = sampleTorsoSurfaceZ(
              x,
              y,
              gLayer.surface as "front" | "back",
              TEE_PRINT_Z_OFFSET + 0.004
            );
            tmpProj.set(x, y, z).applyMatrix4(teeGroup.matrixWorld).project(camera);
            return { x: (tmpProj.x * 0.5 + 0.5) * cw, y: (-tmpProj.y * 0.5 + 0.5) * ch };
          };

          const cPt = projectPt(gLayer.xPercent, gLayer.yPercent);
          const lPt = projectPt(Math.max(0.01, gLayer.xPercent - halfW), gLayer.yPercent);
          const rPt = projectPt(Math.min(0.99, gLayer.xPercent + halfW), gLayer.yPercent);
          const tPt = projectPt(gLayer.xPercent, Math.max(0.01, gLayer.yPercent - halfH));
          const bPt = projectPt(gLayer.xPercent, Math.min(0.99, gLayer.yPercent + halfH));

          const boxW = Math.max(48, Math.hypot(rPt.x - lPt.x, rPt.y - lPt.y));
          const boxH = Math.max(48, Math.hypot(bPt.x - tPt.x, bPt.y - tPt.y));

          const dragShrink = isDraggingStickerRef.current && overTrashRef.current ? 0.62 : 1;

          gizmoBox.style.display = "block";
          gizmoBox.style.left = `${cPt.x}px`;
          gizmoBox.style.top = `${cPt.y}px`;
          gizmoBox.style.width = `${boxW}px`;
          gizmoBox.style.height = `${boxH}px`;
          gizmoBox.style.transform = `translate(-50%, -50%) rotate(${gLayer.rotationDeg}deg) scale(${dragShrink})`;

          // Hide toolbar while dragging the sticker so it never obstructs placement or trash drop
          if (isDraggingStickerRef.current) {
            gizmoToolbar.style.display = "none";
          } else {
            const rad = (gLayer.rotationDeg * Math.PI) / 180;
            const rotHalfH =
              Math.abs(Math.sin(rad)) * (boxW / 2) + Math.abs(Math.cos(rad)) * (boxH / 2);
            const tbH = 50;
            const tbHalfW = Math.min(cw / 2 - 8, 150);
            const gap = 46; // Extra clearance for top free-rotate handle
            const aboveTop = cPt.y - rotHalfH - gap - tbH;
            const belowTop = cPt.y + rotHalfH + 16;
            const tbY =
              aboveTop < 10
                ? Math.max(10, Math.min(ch - tbH - 10, belowTop))
                : Math.min(ch - tbH - 10, aboveTop);
            const tbX = Math.max(tbHalfW + 8, Math.min(cw - tbHalfW - 8, cPt.x));

            gizmoToolbar.style.display = "flex";
            gizmoToolbar.style.left = `${tbX}px`;
            gizmoToolbar.style.top = `${tbY}px`;
            gizmoToolbar.style.transform = "translate(-50%, 0)";
          }

          gizmoCenterRef.current = { x: cPt.x, y: cPt.y, boxW, boxH };
        }
      } else {
        if (gizmoBox) gizmoBox.style.display = "none";
        if (gizmoToolbar) gizmoToolbar.style.display = "none";
      }
    };
    animate(lastFrameTime);

    return () => {
      cancelAnimationFrame(rafId);
      io.disconnect();
      ro.disconnect();
      controls.removeEventListener("start", onControlStart);
      controls.removeEventListener("end", onControlEnd);
      controls.removeEventListener("change", onControlChange);
      controls.dispose();
      onCaptureReadyRef.current?.(null);
      geos.bodyGeo.dispose();
      geos.collarFrontGeo.dispose();
      geos.collarBackGeo.dispose();
      geos.collarCapGeo.dispose();
      geos.neckBackGeo.dispose();
      shadowGeo.dispose();
      shadowTex.dispose();
      shadowMat.dispose();
      frontPatchGeo.dispose();
      backPatchGeo.dispose();
      frontMat.dispose();
      backMat.dispose();
      fabricMat.dispose();
      innerMat.dispose();
      frontT.tex.dispose();
      backT.tex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === canvasHost) {
        canvasHost.removeChild(renderer.domElement);
      }
      controlsRef.current = null;
      cameraRef.current = null;
      teeGroupRef.current = null;
      texRef.current = null;
      setSceneReady(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Smoothly update fit silhouette scale without tearing down the WebGL context
  useEffect(() => {
    const group = teeGroupRef.current;
    if (!group) return;
    if (fitCode === "oversized") {
      group.scale.set(1.06, 1.02, 1.04);
    } else {
      group.scale.set(1, 1, 1);
    }
  }, [fitCode]);

  // Apply strictly matte Black (#1a1a1c) or White (#f2f2ef) color whenever isDark changes
  useEffect(() => {
    const mat = fabricMatRef.current;
    const inner = innerMatRef.current;
    const nextColor = new THREE.Color(isDark ? MATTE_BLACK_HEX : MATTE_WHITE_HEX);
    if (mat) {
      mat.color.copy(nextColor);
      mat.needsUpdate = true;
    }
    if (inner) {
      inner.color.copy(nextColor).multiplyScalar(0.55);
      inner.needsUpdate = true;
    }
  }, [isDark]);

  // Coalesced rAF repaint of front/back decal textures (reads latest refs so fast drags never starve/flicker)
  useEffect(() => {
    assetRevisionRef.current = assetRevision;
    const tex = texRef.current;
    if (!tex) return;
    if (repaintRafRef.current !== null) return;

    repaintRafRef.current = requestAnimationFrame(() => {
      repaintRafRef.current = null;
      const curTex = texRef.current;
      if (!curTex) return;

      const curLayers = layersRef.current;
      const curVisualMode = visualModeRef.current;
      const curIsDark = isDarkRef.current;
      const curActiveGuide = activeGuideRef.current;
      const curDragging = isDraggingStickerStateRef.current;
      const curOverTrash = isOverTrashStateRef.current;
      const curSelectedId = selectedLayerIdRef.current;
      const curDeletingId = deletingLayerIdRef.current;
      const curAssetRev = assetRevisionRef.current;
      const frontZ = getZoneSizeRef.current("front");
      const backZ = getZoneSizeRef.current("back");

      const draggingId = curDragging ? curSelectedId : null;
      const missingAssetsSet = new Set<string>();
      const missingFontsMap = new Map<string, { family: string; weight: number; px: number; key: string }>();

      const paintIfDirty = (
        surface: "front" | "back",
        entry: { canvas: HTMLCanvasElement; buffer: HTMLCanvasElement; tex: THREE.CanvasTexture },
        z: { zw: number; zh: number }
      ) => {
        const surfLayers = curLayers.filter((l) => l.surface === surface && l.visible);
        const guideSig =
          curActiveGuide && curActiveGuide.surface === surface
            ? `${curActiveGuide.xPercent},${curActiveGuide.yPercent},${curActiveGuide.widthCm},${curActiveGuide.heightCm},${curActiveGuide.valid}`
            : "";
        const sig = JSON.stringify({
          a: curAssetRev,
          m: curVisualMode,
          d: curIsDark,
          z,
          g: guideSig,
          drag:
            draggingId && curOverTrash && surfLayers.some((l) => l.id === draggingId)
              ? `${draggingId}:trash`
              : "",
          del: curDeletingId && surfLayers.some((l) => l.id === curDeletingId) ? curDeletingId : "",
          l: surfLayers.map((l) => [
            l.id,
            l.xPercent,
            l.yPercent,
            l.widthCm,
            l.heightCm,
            l.rotationDeg,
            l.flipX,
            l.flipY,
            l.src,
            l.text,
            l.fontFamily,
            l.fontSizeCm,
            l.thickness,
            l.colorHex,
            l.crop,
          ]),
        });
        if (lastSurfaceSigRef.current[surface] === sig) return;
        lastSurfaceSigRef.current[surface] = sig;

        const missing = paintSurfaceBufferSync({
          buffer: entry.buffer,
          surface,
          layers: curLayers,
          visualMode: curVisualMode,
          isDark: curIsDark,
          zoneWidthCm: z.zw,
          zoneHeightCm: z.zh,
          activeGuide: curActiveGuide,
          draggingLayerId: draggingId,
          overTrash: curOverTrash,
          deletingLayerId: curDeletingId,
        });
        for (const u of missing.missingAssets) missingAssetsSet.add(u);
        for (const f of missing.missingFonts) missingFontsMap.set(f.key, f);

        const ctx = entry.canvas.getContext("2d");
        if (ctx) {
          ctx.save();
          ctx.globalCompositeOperation = "copy";
          ctx.drawImage(entry.buffer, 0, 0);
          ctx.restore();
          entry.tex.needsUpdate = true;
        }
      };

      paintIfDirty("front", curTex.front, frontZ);
      paintIfDirty("back", curTex.back, backZ);

      if (missingAssetsSet.size > 0 || missingFontsMap.size > 0) {
        const jobs: Array<Promise<unknown>> = [];
        for (const src of missingAssetsSet) {
          jobs.push(rasterizeArtworkToCanvas(src));
        }
        for (const f of missingFontsMap.values()) {
          pendingFontKeys.add(f.key);
          jobs.push(
            ensureFontLoaded(f.family, f.weight, f.px)
              .then((ready) => {
                fontReadyCache.set(f.key, ready);
              })
              .finally(() => {
                pendingFontKeys.delete(f.key);
              })
          );
        }
        void Promise.all(jobs).then(() => {
          setAssetRevision((r) => r + 1);
        });
      }
    });
  }, [
    layers,
    visualMode,
    isDark,
    activeGuide,
    getZoneSize,
    isDraggingSticker,
    isOverTrash,
    selectedLayerId,
    deletingLayerId,
    assetRevision,
    sceneReady,
  ]);

  useEffect(() => {
    return () => {
      if (repaintRafRef.current !== null) {
        cancelAnimationFrame(repaintRafRef.current);
        repaintRafRef.current = null;
      }
    };
  }, []);

  const stageBackdrop = isDark
    ? "radial-gradient(circle at 50% 42%, #FFFFF6 0%, #FFFFED 65%, #F4F4DC 100%)"
    : "radial-gradient(circle at 50% 45%, #172B54 0%, #0F1E3D 65%, #0A152C 100%)";

  if (webglError) {
    if (fallbackThumbnailUrl) {
      return (
        <div
          style={{ background: stageBackdrop }}
          className="flex h-full w-full items-center justify-center p-6"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={fallbackThumbnailUrl}
            alt="T-shirt preview"
            className="max-h-full max-w-full object-contain"
          />
        </div>
      );
    }
    return (
      <div
        className={`flex h-full w-full flex-col items-center justify-center gap-2 rounded-xl border border-red-500/30 p-6 text-center ${
          isDark ? "bg-[#FFFFED] text-[#1F1A14]" : "bg-[#0F1E3D] text-[#F1F5F9]"
        }`}
      >
        <p className="font-mono text-xs uppercase tracking-wider text-red-400">
          3D Preview Unavailable
        </p>
        <p className={`max-w-sm text-xs ${isDark ? "text-[#4B3F31]" : "text-[#CBD5E1]"}`}>{webglError}</p>
      </div>
    );
  }

  function raycastSurface(clientX: number, clientY: number): {
    surface: PrintSide;
    xPercent: number;
    yPercent: number;
    valid: boolean;
  } | null {
    const container = containerRef.current;
    const rc = raycastCtxRef.current;
    if (!container || !rc) return null;
    const rect = container.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const ndcX = ((clientX - rect.left) / rect.width) * 2 - 1;
    const ndcY = -((clientY - rect.top) / rect.height) * 2 + 1;
    rc.raycaster.setFromCamera(new THREE.Vector2(ndcX, ndcY), rc.camera);

    const allowed = allowedSurfacesRef.current;
    const candidates = allowed
      ? rc.surfaces.filter((s) => allowed.includes(s.surface))
      : rc.surfaces;

    const hits = rc.raycaster.intersectObjects(
      candidates.map((s) => s.mesh),
      false
    );
    if (hits.length === 0) return null;
    const hit = hits[0];
    const match = candidates.find((s) => s.mesh === hit.object);
    if (!match || !hit.uv) return null;

    const xPercent = Math.max(0.02, Math.min(0.98, Number(hit.uv.x.toFixed(4))));
    const yPercent = Math.max(0.02, Math.min(0.98, Number((1 - hit.uv.y).toFixed(4))));
    const valid = xPercent >= 0.06 && xPercent <= 0.94 && yPercent >= 0.06 && yPercent <= 0.94;
    return { surface: match.surface, xPercent, yPercent, valid };
  }

  function findLayerAtHit(surface: PrintSide, xPercent: number, yPercent: number): StudioLayerItem | null {
    const { zw, zh } = getZoneSize(surface);
    const candidates = [...layers].reverse().filter((l) => l.surface === surface && l.visible);
    for (const l of candidates) {
      const dxCm = (xPercent - l.xPercent) * zw;
      const dyCm = (yPercent - l.yPercent) * zh;
      const rad = (-l.rotationDeg * Math.PI) / 180;
      const localX = dxCm * Math.cos(rad) - dyCm * Math.sin(rad);
      const localY = dxCm * Math.sin(rad) + dyCm * Math.cos(rad);
      const halfWCm = Math.max(1.8, l.widthCm / 2);
      const halfHCm = Math.max(1.8, l.heightCm / 2);
      if (Math.abs(localX) <= halfWCm && Math.abs(localY) <= halfHCm) {
        return l;
      }
    }
    return null;
  }

  function isPointerOverTrash(clientX: number, clientY: number): boolean {
    const el = trashZoneRef.current;
    if (!el) return false;
    const r = el.getBoundingClientRect();
    const pad = 12;
    return (
      clientX >= r.left - pad &&
      clientX <= r.right + pad &&
      clientY >= r.top - pad &&
      clientY <= r.bottom + pad
    );
  }

  function startStickerResize(e: React.PointerEvent) {
    e.preventDefault();
    e.stopPropagation();
    const layer = activeGizmoLayer;
    if (!layer || layer.locked || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const cx = rect.left + gizmoCenterRef.current.x;
    const cy = rect.top + gizmoCenterRef.current.y;
    const startDist = Math.max(12, Math.hypot(e.clientX - cx, e.clientY - cy));
    const startW = layer.widthCm;
    const startH = layer.heightCm;
    const startFont = layer.fontSizeCm ?? 3.2;
    const { zw, zh } = getZoneSize(layer.surface);
    handleDragActiveRef.current = true;
    let latestPatch: Partial<StudioLayerItem> | null = null;

    const onMove = (ev: PointerEvent) => {
      const dist = Math.max(8, Math.hypot(ev.clientX - cx, ev.clientY - cy));
      const ratio = dist / startDist;
      const widthCm = Math.max(2.5, Math.min(zw, Number((startW * ratio).toFixed(1))));
      const heightCm = Math.max(2.5, Math.min(zh, Number((startH * ratio).toFixed(1))));
      const clamped = clampLayerCenter(layer.xPercent, layer.yPercent, widthCm, heightCm, zw, zh);
      const patch: Partial<StudioLayerItem> = {
        widthCm,
        heightCm,
        xPercent: clamped.xPercent,
        yPercent: clamped.yPercent,
      };
      if (layer.kind === "text") {
        patch.fontSizeCm = Math.max(1.2, Math.min(8, Number((startFont * ratio).toFixed(1))));
      }
      latestPatch = patch;
      onUpdateLayerRef.current?.(layer.id, patch, false);
    };

    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      handleDragActiveRef.current = false;
      if (latestPatch) onUpdateLayerRef.current?.(layer.id, latestPatch, true);
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  }

  function startStickerEdgeResize(e: React.PointerEvent, axis: "w" | "h") {
    e.preventDefault();
    e.stopPropagation();
    const layer = activeGizmoLayer;
    if (!layer || layer.locked || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const cx = rect.left + gizmoCenterRef.current.x;
    const cy = rect.top + gizmoCenterRef.current.y;
    const rad = (layer.rotationDeg * Math.PI) / 180;
    const dirX = axis === "w" ? Math.cos(rad) : -Math.sin(rad);
    const dirY = axis === "w" ? Math.sin(rad) : Math.cos(rad);
    const startProj = Math.max(12, Math.abs((e.clientX - cx) * dirX + (e.clientY - cy) * dirY));
    const startVal = axis === "w" ? layer.widthCm : layer.heightCm;
    const { zw, zh } = getZoneSize(layer.surface);
    const maxVal = axis === "w" ? zw : zh;
    handleDragActiveRef.current = true;
    let latestPatch: Partial<StudioLayerItem> | null = null;

    const onMove = (ev: PointerEvent) => {
      const proj = Math.max(8, Math.abs((ev.clientX - cx) * dirX + (ev.clientY - cy) * dirY));
      const next = Math.max(2.5, Math.min(maxVal, Number((startVal * (proj / startProj)).toFixed(1))));
      const nextW = axis === "w" ? next : layer.widthCm;
      const nextH = axis === "h" ? next : layer.heightCm;
      const clamped = clampLayerCenter(layer.xPercent, layer.yPercent, nextW, nextH, zw, zh);
      latestPatch =
        axis === "w"
          ? { widthCm: next, xPercent: clamped.xPercent, yPercent: clamped.yPercent }
          : { heightCm: next, xPercent: clamped.xPercent, yPercent: clamped.yPercent };
      onUpdateLayerRef.current?.(layer.id, latestPatch, false);
    };

    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      handleDragActiveRef.current = false;
      if (latestPatch) onUpdateLayerRef.current?.(layer.id, latestPatch, true);
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  }

  function startStickerRotate(e: React.PointerEvent) {
    e.preventDefault();
    e.stopPropagation();
    const layer = activeGizmoLayer;
    if (!layer || layer.locked || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const cx = rect.left + gizmoCenterRef.current.x;
    const cy = rect.top + gizmoCenterRef.current.y;
    const startAngle = Math.atan2(e.clientY - cy, e.clientX - cx);
    const startDeg = layer.rotationDeg;
    handleDragActiveRef.current = true;
    let latestDeg = startDeg;

    const onMove = (ev: PointerEvent) => {
      const angle = Math.atan2(ev.clientY - cy, ev.clientX - cx);
      let deg = Math.round(startDeg + ((angle - startAngle) * 180) / Math.PI);
      if (ev.shiftKey) deg = Math.round(deg / 15) * 15;
      deg = ((deg % 360) + 360) % 360;
      latestDeg = deg;
      setLiveRotateDeg(deg);
      onUpdateLayerRef.current?.(layer.id, { rotationDeg: deg }, false);
    };

    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      handleDragActiveRef.current = false;
      setLiveRotateDeg(null);
      onUpdateLayerRef.current?.(layer.id, { rotationDeg: latestDeg }, true);
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  }

  const cursorClass = isDraggingSticker
    ? "cursor-grabbing"
    : hoveringSticker
      ? "cursor-grab"
      : "cursor-grab active:cursor-grabbing";

  return (
    <div
      ref={containerRef}
      style={{ background: stageBackdrop }}
      className={`relative w-full h-full select-none touch-none overflow-hidden rounded-xl ${cursorClass}`}
      onDoubleClick={() => {
        moveCameraToAngle("front", baseFitDistRef.current);
      }}
      onPointerDownCapture={(e) => {
        if (!isEditable) return;
        if (handleDragActiveRef.current || gizmoHoverRef.current) return;
        const target = e.target as HTMLElement | null;
        if (target?.closest("[data-gizmo-ui='true']")) return;

        const hit = raycastSurface(e.clientX, e.clientY);
        if (hit) {
          const hitLayer = findLayerAtHit(hit.surface, hit.xPercent, hit.yPercent);
          if (hitLayer) {
            e.stopPropagation();
            pointerDownPosRef.current = { x: e.clientX, y: e.clientY, hitEmpty: false };
            onSelectLayer?.(hitLayer.id);
            if (!hitLayer.locked) {
              dragStickerRef.current = { layerId: hitLayer.id, surface: hitLayer.surface };
              isDraggingStickerRef.current = true;
              setIsDraggingSticker(true);
              if (controlsRef.current) controlsRef.current.enabled = false;
              e.currentTarget.setPointerCapture(e.pointerId);
            }
            return;
          }
          pointerDownPosRef.current = { x: e.clientX, y: e.clientY, hitEmpty: true };
        } else {
          pointerDownPosRef.current = { x: e.clientX, y: e.clientY, hitEmpty: true };
        }
      }}
      onPointerMove={(e) => {
        if (!isEditable) return;

        if (dragStickerRef.current) {
          const over = isPointerOverTrash(e.clientX, e.clientY);
          if (over !== overTrashRef.current) {
            overTrashRef.current = over;
            setIsOverTrash(over);
          }

          if (!over) {
            const hit = raycastSurface(e.clientX, e.clientY);
            if (hit && hit.surface === dragStickerRef.current.surface) {
              const movedLayer = layersRef.current.find((l) => l.id === dragStickerRef.current?.layerId);
              const { zw, zh } = getZoneSize(hit.surface);
              const clamped = clampLayerCenter(
                hit.xPercent,
                hit.yPercent,
                movedLayer?.widthCm ?? 6,
                movedLayer?.heightCm ?? 6,
                zw,
                zh
              );
              onMoveLayer?.(
                dragStickerRef.current.layerId,
                hit.surface,
                clamped.xPercent,
                clamped.yPercent
              );
            }
          }
          return;
        }

        // Update hover cursor (grab when over a placed sticker)
        const hit = raycastSurface(e.clientX, e.clientY);
        const hovering = Boolean(hit && findLayerAtHit(hit.surface, hit.xPercent, hit.yPercent));
        if (hovering !== hoveringSticker) setHoveringSticker(hovering);
      }}
      onPointerUp={(e) => {
        if (!isEditable) return;
        const down = pointerDownPosRef.current;
        const dragging = dragStickerRef.current;

        if (dragging && isPointerOverTrash(e.clientX, e.clientY)) {
          const idToDelete = dragging.layerId;
          setDeletingLayerId(idToDelete);
          window.setTimeout(() => {
            onDeleteLayerRef.current?.(idToDelete, { viaTrash: true });
            setDeletingLayerId(null);
          }, 150);
        } else if (down && down.hitEmpty) {
          const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
          if (moved < 5) {
            onSelectLayer?.(null);
          }
        }

        pointerDownPosRef.current = null;
        dragStickerRef.current = null;
        isDraggingStickerRef.current = false;
        overTrashRef.current = false;
        setIsDraggingSticker(false);
        setIsOverTrash(false);
        if (controlsRef.current) controlsRef.current.enabled = true;
        setActiveGuide(null);
      }}
      onPointerCancel={() => {
        pointerDownPosRef.current = null;
        dragStickerRef.current = null;
        isDraggingStickerRef.current = false;
        overTrashRef.current = false;
        setIsDraggingSticker(false);
        setIsOverTrash(false);
        if (controlsRef.current) controlsRef.current.enabled = true;
        setActiveGuide(null);
      }}
      onDragOver={(e) => {
        if (!isEditable) return;
        const types = e.dataTransfer.types;
        if (
          types.includes("application/x-vybex-design") ||
          types.includes("application/x-vybex-sticker")
        ) {
          e.preventDefault();
          const hit = raycastSurface(e.clientX, e.clientY);
          if (hit) {
            const { zw } = getZoneSize(hit.surface);
            const defSz = Math.round(zw * 0.22 * 10) / 10;
            setActiveGuide({
              surface: hit.surface,
              xPercent: hit.xPercent,
              yPercent: hit.yPercent,
              valid: hit.valid,
              widthCm: defSz,
              heightCm: defSz,
            });
          } else {
            setActiveGuide(null);
          }
        }
      }}
      onDragLeave={() => {
        if (!dragStickerRef.current) setActiveGuide(null);
      }}
      onDrop={(e) => {
        if (!isEditable) return;
        const rawDesign = e.dataTransfer.getData("application/x-vybex-design");
        const rawSticker = e.dataTransfer.getData("application/x-vybex-sticker");
        setActiveGuide(null);
        if (!rawDesign && !rawSticker) return;
        e.preventDefault();
        e.stopPropagation();
        const hit = raycastSurface(e.clientX, e.clientY);
        if (hit && onDropPayload) {
          onDropPayload(hit.surface, hit.xPercent, hit.yPercent, rawDesign, rawSticker);
        }
      }}
    >
      {/* Dedicated interactive WebGL canvas host */}
      <div ref={canvasHostRef} className="w-full h-full" />

      {!sceneReady && (
        <div
          className={`pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-2 ${
            isDark ? "bg-[#FFFFED]/90 text-[#1F1A14]" : "bg-[#0F1E3D]/90 text-[#F1F5F9]"
          }`}
        >
          <div
            className={`h-7 w-7 animate-spin rounded-full border-2 border-t-transparent ${
              isDark ? "border-[#1F1A14]" : "border-[#F1F5F9]"
            }`}
          />
          <span className="font-mono text-[10px] uppercase tracking-[0.2em]">
            Building 3D Garment…
          </span>
        </div>
      )}

      {/* Direct-on-Garment Selection Gizmo + Compact 3-Button Toolbar (editable mode only) */}
      {isEditable && activeGizmoLayer && (
        <>
          <div
            ref={gizmoBoxRef}
            data-gizmo-ui="true"
            style={{
              display: "none",
              transition: rotatePulse ? "transform 150ms cubic-bezier(0.22,1,0.36,1)" : undefined,
            }}
            onMouseEnter={() => {
              gizmoHoverRef.current = true;
            }}
            onMouseLeave={() => {
              gizmoHoverRef.current = false;
            }}
            className="pointer-events-none absolute z-20"
          >
            <div className="relative w-full h-full rounded-[4px] border border-dashed border-[#D4B475]">
              {!activeGizmoLayer.locked && !isDraggingSticker && (
                <>
                  {/* Top free-rotate handle */}
                  <button
                    type="button"
                    data-gizmo-ui="true"
                    data-no-star-border="true"
                    title="Drag to rotate (Shift snaps 15°)"
                    aria-label="Free rotate sticker"
                    onPointerDown={startStickerRotate}
                    className="no-pill pointer-events-auto absolute -top-9 left-1/2 -translate-x-1/2 w-6 h-6 rounded-full bg-[#D4B475] text-[#0C0C10] border-2 border-[#181512] shadow-lg flex items-center justify-center cursor-grab active:cursor-grabbing hover:scale-110 transition-transform"
                  >
                    <RotateCw className="w-3 h-3" />
                  </button>
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2 w-0.5 h-3 bg-[#D4B475]" />

                  {liveRotateDeg !== null && (
                    <span className="pointer-events-none absolute -top-16 left-1/2 -translate-x-1/2 rounded bg-[#0C0C10] border border-[#2C2C3A] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#EFE3C8] shadow whitespace-nowrap tabular-nums">
                      {liveRotateDeg}°
                    </span>
                  )}

                  {/* Edge Resize Handles */}
                  <button
                    type="button"
                    data-gizmo-ui="true"
                    aria-label="Adjust width left"
                    onPointerDown={(e) => startStickerEdgeResize(e, "w")}
                    className="pointer-events-auto absolute top-1/2 -left-1.5 -translate-y-1/2 w-2.5 h-5 rounded-full bg-white border border-[#14161A] shadow cursor-ew-resize hover:scale-110 transition-transform"
                  />
                  <button
                    type="button"
                    data-gizmo-ui="true"
                    aria-label="Adjust width right"
                    onPointerDown={(e) => startStickerEdgeResize(e, "w")}
                    className="pointer-events-auto absolute top-1/2 -right-1.5 -translate-y-1/2 w-2.5 h-5 rounded-full bg-white border border-[#14161A] shadow cursor-ew-resize hover:scale-110 transition-transform"
                  />
                  <button
                    type="button"
                    data-gizmo-ui="true"
                    aria-label="Adjust height top"
                    onPointerDown={(e) => startStickerEdgeResize(e, "h")}
                    className="pointer-events-auto absolute -top-1.5 left-1/2 -translate-x-1/2 w-5 h-2.5 rounded-full bg-white border border-[#14161A] shadow cursor-ns-resize hover:scale-110 transition-transform"
                  />
                  <button
                    type="button"
                    data-gizmo-ui="true"
                    aria-label="Adjust height bottom"
                    onPointerDown={(e) => startStickerEdgeResize(e, "h")}
                    className="pointer-events-auto absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-5 h-2.5 rounded-full bg-white border border-[#14161A] shadow cursor-ns-resize hover:scale-110 transition-transform"
                  />

                  {/* Corner Resize Handles */}
                  {(
                    [
                      "-top-2 -left-2 cursor-nwse-resize",
                      "-top-2 -right-2 cursor-nesw-resize",
                      "-bottom-2 -left-2 cursor-nesw-resize",
                      "-bottom-2 -right-2 cursor-nwse-resize",
                    ] as const
                  ).map((posClass, idx) => (
                    <button
                      key={idx}
                      type="button"
                      data-gizmo-ui="true"
                      title="Drag to resize"
                      aria-label="Resize sticker"
                      onPointerDown={startStickerResize}
                      className={`pointer-events-auto absolute ${posClass} w-3.5 h-3.5 rounded-full bg-white border-2 border-[#14161A] shadow hover:scale-125 transition-transform`}
                    />
                  ))}
                </>
              )}
            </div>
          </div>

          {/* Compact 3-Button Floating Toolbar: [ size label ] [ Rotate ] [ Duplicate ] [ Delete ] */}
          <div
            ref={gizmoToolbarRef}
            data-gizmo-ui="true"
            style={{ display: "none" }}
            onMouseEnter={() => {
              gizmoHoverRef.current = true;
            }}
            onMouseLeave={() => {
              gizmoHoverRef.current = false;
            }}
            onPointerDown={(e) => e.stopPropagation()}
            className="pointer-events-auto absolute z-30 flex items-center gap-1.5 rounded-full border border-[#2C2C3A] bg-[#0C0C10]/95 px-2.5 py-1.5 shadow-[0_14px_34px_-10px_rgba(0,0,0,0.85)]"
          >
            <span className="px-2 font-mono text-[11px] font-bold text-[#D4B475] whitespace-nowrap select-none tabular-nums">
              {activeGizmoLayer.widthCm}×{activeGizmoLayer.heightCm} CM
            </span>

            <span className="h-5 w-px bg-white/15 shrink-0" aria-hidden="true" />

            <ToolbarIconButton label="Rotate 90 degrees" onClick={rotateSelected90}>
              <RotateCw className="w-4 h-4" />
            </ToolbarIconButton>

            <ToolbarIconButton
              label="Duplicate"
              onClick={() => onDuplicateLayerRef.current?.(activeGizmoLayer.id)}
            >
              <Copy className="w-4 h-4" />
            </ToolbarIconButton>

            <ToolbarIconButton
              label="Delete"
              danger
              onClick={() => onDeleteLayerRef.current?.(activeGizmoLayer.id)}
            >
              <Trash2 className="w-4 h-4" />
            </ToolbarIconButton>
          </div>
        </>
      )}

      {/* Drag-to-Delete Trash Zone in bottom-right corner */}
      {isEditable && (
        <div
          ref={trashZoneRef}
          aria-hidden={!isDraggingSticker}
          style={{
            width: TRASH_ZONE_SIZE_PX,
            height: TRASH_ZONE_SIZE_PX,
          }}
          className={`pointer-events-none absolute bottom-5 right-5 z-40 flex items-center justify-center rounded-full border-2 transition-all duration-150 ${
            isDraggingSticker ? "opacity-100" : "opacity-0 scale-75"
          } ${
            isOverTrash
              ? "scale-110 border-red-300 bg-red-600 text-white shadow-[0_0_28px_rgba(220,38,38,0.65)]"
              : "border-white/25 bg-[#0E1117]/90 text-zinc-200 shadow-xl"
          }`}
        >
          <Trash2 className="w-6 h-6" />
        </div>
      )}
    </div>
  );
}
