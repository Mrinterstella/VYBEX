"use client";

import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import {
  FlipHorizontal2,
  FlipVertical2,
  Pencil,
  RefreshCw,
  RotateCw,
  Trash2,
  X,
} from "lucide-react";
import { RealisticTeeStudio, type GarmentVisualMode } from "@/components/garment/RealisticTeeStudio";
import type { PrintSide, StudioLayerItem } from "@/lib/types";

export type GarmentAnglePreset = "front" | "back" | "left" | "right";

export interface Continuous3DStudioGarmentProps {
  isDark: boolean;
  fitCode: "regular" | "oversized";
  visualMode: GarmentVisualMode;
  targetAngle: GarmentAnglePreset;
  zoomScale: number;
  resetSignal: number;
  layers: StudioLayerItem[];
  selectedLayerId: string | null;
  autoRotate?: boolean;
  autoRotateSpeed?: number;
  syncedRot?: { y: number; x: number } | null;
  onUserRotate?: (rot: { y: number; x: number }) => void;
  interactivePlacement?: boolean;
  allowedSurfaces?: PrintSide[];
  fontOptions?: Array<{ id: string; label: string }>;
  onSelectLayer?: (layerId: string) => void;
  onMoveLayer?: (layerId: string, surface: PrintSide, xPercent: number, yPercent: number) => void;
  onUpdateLayer?: (
    layerId: string,
    patch: Partial<StudioLayerItem>,
    commit?: boolean
  ) => void;
  onDeleteLayer?: (layerId: string) => void;
  onRequestReplace?: (layerId: string) => void;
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

const ANGLE_MAP: Record<GarmentAnglePreset, number> = {
  front: 0,
  right: -Math.PI / 2,
  back: Math.PI,
  left: Math.PI / 2,
};

function createJerseyBumpTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#808080";
    ctx.fillRect(0, 0, 64, 64);
    for (let y = 0; y < 64; y += 2) {
      for (let x = 0; x < 64; x += 2) {
        const v = 118 + ((x * 5 + y * 9) % 20);
        ctx.fillStyle = `rgb(${v},${v},${v})`;
        ctx.fillRect(x, y, 1, 2);
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(18, 20);
  return tex;
}

function sampleTorsoPoint(
  u: number,
  v: number,
  isOversized: boolean
): { x: number; y: number; z: number } {
  const baseW = isOversized ? 0.54 : 0.46;
  const baseD = isOversized ? 0.22 : 0.19;
  const yBot = -0.64;
  const yTop = 0.54;
  const th = u * Math.PI * 2;
  const cosT = Math.cos(th);
  const sinT = Math.sin(th);

  const widthScale = isOversized
    ? 1.01 - v * 0.02 + (v > 0.7 ? (v - 0.7) * 0.17 : 0)
    : 1.0 - Math.sin(v * Math.PI) * 0.065 + (v > 0.7 ? (v - 0.7) * 0.18 : 0);
  const neckTaper = v > 0.87 ? 1 - ((v - 0.87) / 0.13) * 0.55 : 1;

  const rx = baseW * widthScale * neckTaper;
  const rz = baseD * (0.94 + 0.075 * Math.sin(v * Math.PI));

  let x = Math.sign(cosT) * Math.pow(Math.abs(cosT), 0.78) * rx;
  let z = Math.sign(sinT) * Math.pow(Math.abs(sinT), 0.88) * rz;

  if (sinT > 0 && v > 0.36 && v < 0.86) {
    z += sinT * Math.sin(((v - 0.36) / 0.5) * Math.PI) * 0.025;
  }
  const fold = Math.sin(th * 6 + v * 3.5) * (1 - v) * (isOversized ? 0.009 : 0.0055);
  x += cosT * fold;
  z += sinT * fold;

  let y = THREE.MathUtils.lerp(yBot, yTop, v);
  if (v > 0.76) {
    const s = (v - 0.76) / 0.24;
    const ax = Math.abs(cosT);
    y -= ax * ax * s * (isOversized ? 0.088 : 0.072);
    const center = Math.max(0, 1 - ax * 1.6);
    y -= center * s * (sinT > 0 ? sinT * 0.13 : Math.abs(sinT) * 0.035);
  }
  return { x, y, z };
}

function buildSculptedTorso(isOversized: boolean): THREE.BufferGeometry {
  const radial = 64;
  const height = 40;
  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];

  for (let iy = 0; iy <= height; iy++) {
    const v = iy / height;
    for (let ix = 0; ix <= radial; ix++) {
      const u = ix / radial;
      const p = sampleTorsoPoint(u, v, isOversized);
      pos.push(p.x, p.y, p.z);
      uvs.push(u, v);
    }
  }

  for (let iy = 0; iy < height; iy++) {
    for (let ix = 0; ix < radial; ix++) {
      const a = iy * (radial + 1) + ix;
      const b = a + radial + 1;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function sampleSleevePoint(
  t: number,
  th: number,
  isOversized: boolean,
  side: -1 | 1,
  outset = 0
): { x: number; y: number; z: number } {
  const len = isOversized ? 0.42 : 0.34;
  const rRootY = isOversized ? 0.175 : 0.15;
  const rRootZ = isOversized ? 0.165 : 0.14;
  const rCuffY = isOversized ? 0.145 : 0.118;
  const rCuffZ = isOversized ? 0.138 : 0.112;

  // Root tucked cleanly inside torso shoulder armhole to guarantee zero underarm/shoulder gap
  const rootX = side * (isOversized ? 0.39 : 0.33);
  const rootY = isOversized ? 0.335 : 0.355;

  const radY = THREE.MathUtils.lerp(rRootY, rCuffY, t) + outset;
  const radZ = THREE.MathUtils.lerp(rRootZ, rCuffZ, t) + outset;
  const along = t * len;

  const cx = rootX + side * along * 0.88;
  const cy = rootY - along * 0.48 - t * t * 0.032;

  const cosA = Math.cos(th);
  const sinA = Math.sin(th);
  const ly = cosA * radY;
  // Blend the inner shoulder ring smoothly upward onto shoulder slope
  const shoulderContour = t < 0.22 && cosA > 0 ? (1 - t / 0.22) * cosA * 0.025 : 0;

  return {
    x: cx - side * ly * 0.34,
    y: cy + ly * 0.92 + shoulderContour,
    z: sinA * radZ,
  };
}

function buildDrapedSleeve(isOversized: boolean, side: -1 | 1): THREE.BufferGeometry {
  const segsR = 32;
  const segsL = 14;
  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];

  for (let il = 0; il <= segsL; il++) {
    const t = il / segsL;
    for (let ir = 0; ir <= segsR; ir++) {
      const th = (ir / segsR) * Math.PI * 2;
      const p = sampleSleevePoint(t, th, isOversized, side, 0);
      pos.push(p.x, p.y, p.z);
      uvs.push(ir / segsR, t);
    }
  }

  for (let il = 0; il < segsL; il++) {
    for (let ir = 0; ir < segsR; ir++) {
      const a = il * (segsR + 1) + ir;
      const b = a + segsR + 1;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function buildCurvedChestPatch(side: "front" | "back", isOversized: boolean): THREE.BufferGeometry {
  const segX = 28;
  const segY = 28;
  // Cover the entire front (+Z -> u=0.25) or entire back (-Z -> u=0.75) from hem to collar & side to side
  const uCenter = side === "front" ? 0.25 : 0.75;
  const uSpan = isOversized ? 0.21 : 0.205;
  const vMin = 0.05;
  const vMax = 0.87;

  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];

  for (let iy = 0; iy <= segY; iy++) {
    const ty = iy / segY;
    const v = THREE.MathUtils.lerp(vMin, vMax, ty);
    for (let ix = 0; ix <= segX; ix++) {
      const tx = ix / segX;
      // Front reads left->right (+X) which corresponds to cosT moving + -> - across u=0.25
      const u =
        side === "front"
          ? THREE.MathUtils.lerp(uCenter + uSpan, uCenter - uSpan, tx)
          : THREE.MathUtils.lerp(uCenter + uSpan, uCenter - uSpan, tx);
      const baseP = sampleTorsoPoint(u, v, isOversized);
      // Offset gently along outward cylindrical direction so print hugs cotton surface cleanly
      const lenXZ = Math.hypot(baseP.x, baseP.z) || 1;
      const ox = (baseP.x / lenXZ) * 0.0055;
      const oz = (baseP.z / lenXZ) * 0.0055;
      pos.push(baseP.x + ox, baseP.y, baseP.z + oz);
      uvs.push(tx, ty);
    }
  }

  for (let iy = 0; iy < segY; iy++) {
    for (let ix = 0; ix < segX; ix++) {
      const a = iy * (segX + 1) + ix;
      const b = a + segX + 1;
      idx.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function buildCurvedSleevePatch(isOversized: boolean, side: -1 | 1): THREE.BufferGeometry {
  const segX = 14;
  const segY = 12;
  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];

  for (let iy = 0; iy <= segY; iy++) {
    const ty = iy / segY;
    // Along sleeve length: upper shoulder toward cuff (t inverted so top of texture is shoulder)
    const t = THREE.MathUtils.lerp(0.84, 0.24, ty);
    for (let ix = 0; ix <= segX; ix++) {
      const tx = ix / segX;
      // Outer bicep face centered at th=0 (top-outer sleeve), sweeping across +-0.95 rad
      const th = THREE.MathUtils.lerp(side > 0 ? -0.95 : 0.95, side > 0 ? 0.95 : -0.95, tx);
      const p = sampleSleevePoint(t, th, isOversized, side, 0.005);
      pos.push(p.x, p.y, p.z);
      uvs.push(tx, ty);
    }
  }

  for (let iy = 0; iy < segY; iy++) {
    for (let ix = 0; ix < segX; ix++) {
      const a = iy * (segX + 1) + ix;
      const b = a + segX + 1;
      idx.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

async function paintSurfaceTexture(params: {
  canvas: HTMLCanvasElement;
  surface: PrintSide;
  layers: StudioLayerItem[];
  selectedLayerId: string | null;
  visualMode: GarmentVisualMode;
  isDark: boolean;
  zoneWidthCm: number;
  zoneHeightCm: number;
}) {
  const { canvas, surface, layers, selectedLayerId, visualMode, isDark, zoneWidthCm, zoneHeightCm } =
    params;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const W = canvas.width;
  const H = canvas.height;
  ctx.clearRect(0, 0, W, H);

  if (visualMode === "hologram" || visualMode === "print-area") {
    ctx.save();
    ctx.strokeStyle =
      visualMode === "hologram"
        ? "rgba(16, 185, 129, 0.78)"
        : isDark
          ? "rgba(200, 255, 0, 0.72)"
          : "rgba(10, 10, 10, 0.5)";
    ctx.lineWidth = 4;
    ctx.setLineDash([14, 10]);
    ctx.strokeRect(8, 8, W - 16, H - 16);
    ctx.restore();
  }

  const surfaceLayers = layers.filter((l) => l.surface === surface && l.visible);

  for (const layer of surfaceLayers) {
    const cx = layer.xPercent * W;
    const cy = layer.yPercent * H;
    const drawW = Math.min(W * 0.92, Math.max(38, (layer.widthCm / zoneWidthCm) * W));
    const drawH = Math.min(H * 0.92, Math.max(38, (layer.heightCm / zoneHeightCm) * H));

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate((layer.rotationDeg * Math.PI) / 180);

    // Blue occupied-area highlight ONLY behind placed artwork/text in hologram mode
    if (visualMode === "hologram") {
      ctx.fillStyle = "rgba(59, 130, 246, 0.42)";
      ctx.fillRect(-drawW / 2, -drawH / 2, drawW, drawH);
      ctx.strokeStyle = layer.id === selectedLayerId ? "#93C5FD" : "#3B82F6";
      ctx.lineWidth = layer.id === selectedLayerId ? 6 : 4;
      ctx.strokeRect(-drawW / 2, -drawH / 2, drawW, drawH);
    }

    ctx.scale(layer.flipX ? -1 : 1, layer.flipY ? -1 : 1);

    if (layer.kind === "text" && layer.text?.trim()) {
      const px = Math.max(22, Math.round(((layer.fontSizeCm ?? 3.2) / zoneHeightCm) * H));
      ctx.font = `${layer.fontWeight ?? 700} ${px}px "${layer.fontFamily || "Space Grotesk"}", sans-serif`;
      ctx.fillStyle = visualMode === "hologram" ? "#EFF6FF" : layer.colorHex || "#C8FF00";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      if (visualMode === "realistic") {
        ctx.globalAlpha = 0.94;
      }
      ctx.fillText(layer.text.trim(), 0, 0, W * 0.9);
    } else if (layer.src) {
      try {
        const img = await new Promise<HTMLImageElement>((resolve, reject) => {
          const el = new Image();
          el.crossOrigin = "anonymous";
          el.onload = () => resolve(el);
          el.onerror = reject;
          el.src = layer.src!;
        });

        const nw = img.naturalWidth || 512;
        const nh = img.naturalHeight || 512;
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
        if (visualMode === "realistic") {
          ctx.globalAlpha = 0.95;
        }
        ctx.drawImage(img, sx, sy, sw, sh, -fw / 2, -fh / 2, fw, fh);
      } catch {
        // Ignore transient image load error
      }
    }

    ctx.restore();
  }

  // Realistic cotton weave integration over printed ink so decals sit inside fabric grain
  if (visualMode === "realistic" && surfaceLayers.length > 0) {
    ctx.save();
    ctx.globalCompositeOperation = "source-atop";
    ctx.fillStyle = isDark ? "rgba(18, 18, 18, 0.1)" : "rgba(255, 255, 255, 0.08)";
    for (let y = 0; y < H; y += 3) {
      ctx.fillRect(0, y, W, 1);
    }
    ctx.restore();
  }
}

function drawPlacementGuide(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  guide: PlacementGuideState,
  zoneWidthCm: number,
  zoneHeightCm: number
) {
  const cx = guide.xPercent * W;
  const cy = guide.yPercent * H;
  const gw = Math.min(W * 0.9, Math.max(48, (guide.widthCm / zoneWidthCm) * W));
  const gh = Math.min(H * 0.9, Math.max(48, (guide.heightCm / zoneHeightCm) * H));

  ctx.save();
  const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, Math.max(gw, gh) * 0.72);
  if (guide.valid) {
    grad.addColorStop(0, "rgba(59, 130, 246, 0.45)");
    grad.addColorStop(0.65, "rgba(37, 99, 235, 0.22)");
    grad.addColorStop(1, "rgba(37, 99, 235, 0)");
  } else {
    grad.addColorStop(0, "rgba(239, 68, 68, 0.42)");
    grad.addColorStop(1, "rgba(239, 68, 68, 0)");
  }
  ctx.fillStyle = grad;
  ctx.fillRect(cx - gw * 0.8, cy - gh * 0.8, gw * 1.6, gh * 1.6);

  ctx.strokeStyle = guide.valid ? "#60A5FA" : "#F87171";
  ctx.lineWidth = 4;
  ctx.setLineDash([10, 6]);
  ctx.strokeRect(cx - gw / 2, cy - gh / 2, gw, gh);
  ctx.restore();
}

function createSculptedTeeCore(isDark: boolean, fitCode: "regular" | "oversized") {
  const isOversized = fitCode === "oversized";
  const bumpTex = createJerseyBumpTexture();
  const garmentMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(isDark ? "#0A0A0A" : "#FFFFFF"),
    roughness: 0.86,
    sheen: 0.45,
    sheenColor: new THREE.Color(isDark ? "#333333" : "#FFFFFF"),
    sheenRoughness: 0.72,
    bumpMap: bumpTex,
    bumpScale: 0.0022,
    transparent: false,
    opacity: 1,
    side: THREE.DoubleSide,
  });

  const torsoGeo = buildSculptedTorso(isOversized);
  const slvGeoL = buildDrapedSleeve(isOversized, -1);
  const slvGeoR = buildDrapedSleeve(isOversized, 1);
  const collarGeo = new THREE.TorusGeometry(isOversized ? 0.172 : 0.156, 0.021, 14, 42);
  collarGeo.rotateX(Math.PI / 2 + 0.16);
  collarGeo.translate(0, 0.515, 0.014);

  return { isOversized, bumpTex, garmentMat, torsoGeo, slvGeoL, slvGeoR, collarGeo };
}

/**
 * Builds a standalone sculpted Three.js T-shirt group for studio viewers.
 */
export function createSculptedTeeObject(options?: {
  isDark?: boolean;
  fitCode?: "regular" | "oversized";
}): THREE.Group {
  const { garmentMat, torsoGeo, slvGeoL, slvGeoR, collarGeo } = createSculptedTeeCore(
    Boolean(options?.isDark),
    options?.fitCode === "oversized" ? "oversized" : "regular"
  );
  const teeGroup = new THREE.Group();
  teeGroup.name = "vybex-sculpted-tee";
  teeGroup.add(
    new THREE.Mesh(torsoGeo, garmentMat),
    new THREE.Mesh(slvGeoL, garmentMat),
    new THREE.Mesh(slvGeoR, garmentMat),
    new THREE.Mesh(collarGeo, garmentMat)
  );
  return teeGroup;
}

function samplePatchLocalPoint(
  side: "front" | "back",
  xPercent: number,
  yPercent: number,
  isOversized: boolean
): THREE.Vector3 {
  const uCenter = side === "front" ? 0.25 : 0.75;
  const uSpan = isOversized ? 0.21 : 0.205;
  const v = THREE.MathUtils.lerp(0.05, 0.87, 1 - yPercent);
  const u = THREE.MathUtils.lerp(uCenter + uSpan, uCenter - uSpan, xPercent);
  const p = sampleTorsoPoint(u, v, isOversized);
  const lenXZ = Math.hypot(p.x, p.z) || 1;
  return new THREE.Vector3(
    p.x + (p.x / lenXZ) * 0.006,
    p.y,
    p.z + (p.z / lenXZ) * 0.006
  );
}

export function Continuous3DStudioGarment({
  isDark,
  fitCode,
  visualMode,
  targetAngle,
  zoomScale,
  resetSignal,
  layers,
  selectedLayerId,
  autoRotate = false,
  autoRotateSpeed = 0.4,
  syncedRot,
  onUserRotate,
  interactivePlacement = false,
  allowedSurfaces,
  fontOptions = [],
  onSelectLayer,
  onMoveLayer,
  onUpdateLayer,
  onDeleteLayer,
  onRequestReplace,
  onDropPayload,
}: Continuous3DStudioGarmentProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasHostRef = useRef<HTMLDivElement>(null);
  const gizmoBoxRef = useRef<HTMLDivElement>(null);
  const gizmoToolbarRef = useRef<HTMLDivElement>(null);
  const gizmoCenterRef = useRef<{ x: number; y: number; boxW: number; boxH: number }>({
    x: 0,
    y: 0,
    boxW: 80,
    boxH: 80,
  });

  const [webglOk, setWebglOk] = useState(true);
  const [activeGuide, setActiveGuide] = useState<PlacementGuideState | null>(null);
  const [hoveredLayerId, setHoveredLayerId] = useState<string | null>(null);
  const [pinnedLayerId, setPinnedLayerId] = useState<string | null>(null);
  const [inlineEditLayerId, setInlineEditLayerId] = useState<string | null>(null);
  const [liveRotateDeg, setLiveRotateDeg] = useState<number | null>(null);

  const targetRotRef = useRef({ y: 0, x: 0.06 });
  const currentRotRef = useRef({ y: 0, x: 0.06 });
  const targetZoomRef = useRef(2.75);
  const draggingRef = useRef(false);
  const dragStickerRef = useRef<{ layerId: string; surface: PrintSide } | null>(null);
  const gizmoHoverRef = useRef(false);
  const handleDragActiveRef = useRef(false);
  const lastPtrRef = useRef({ x: 0, y: 0 });

  const layersRef = useRef(layers);
  layersRef.current = layers;
  const isOversizedRef = useRef(fitCode === "oversized");
  isOversizedRef.current = fitCode === "oversized";
  const allowedSurfacesRef = useRef(allowedSurfaces);
  allowedSurfacesRef.current = allowedSurfaces;
  const interactivePlacementRef = useRef(interactivePlacement);
  interactivePlacementRef.current = interactivePlacement;

  const onUserRotateRef = useRef(onUserRotate);
  onUserRotateRef.current = onUserRotate;
  const onUpdateLayerRef = useRef(onUpdateLayer);
  onUpdateLayerRef.current = onUpdateLayer;
  const onDeleteLayerRef = useRef(onDeleteLayer);
  onDeleteLayerRef.current = onDeleteLayer;
  const onRequestReplaceRef = useRef(onRequestReplace);
  onRequestReplaceRef.current = onRequestReplace;

  const activeGizmoId = hoveredLayerId ?? inlineEditLayerId ?? pinnedLayerId;
  const activeGizmoLayer =
    interactivePlacement && activeGizmoId
      ? layers.find(
          (l) =>
            l.id === activeGizmoId &&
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
    front: { canvas: HTMLCanvasElement; tex: THREE.CanvasTexture };
    back: { canvas: HTMLCanvasElement; tex: THREE.CanvasTexture };
    leftSleeve: { canvas: HTMLCanvasElement; tex: THREE.CanvasTexture };
    rightSleeve: { canvas: HTMLCanvasElement; tex: THREE.CanvasTexture };
  } | null>(null);

  const garmentMatRef = useRef<THREE.MeshPhysicalMaterial | null>(null);
  const wireMatRef = useRef<THREE.MeshBasicMaterial | null>(null);

  useEffect(() => {
    targetRotRef.current.y = ANGLE_MAP[targetAngle];
  }, [targetAngle]);

  useEffect(() => {
    if (syncedRot) {
      targetRotRef.current.y = syncedRot.y;
      targetRotRef.current.x = syncedRot.x;
    }
  }, [syncedRot]);

  useEffect(() => {
    targetZoomRef.current = 2.75 / Math.max(0.75, Math.min(1.5, zoomScale));
  }, [zoomScale]);

  useEffect(() => {
    targetRotRef.current = { y: ANGLE_MAP[targetAngle], x: 0.06 };
    targetZoomRef.current = 2.75;
  }, [resetSignal, targetAngle]);

  useEffect(() => {
    const container = containerRef.current;
    const canvasHost = canvasHostRef.current;
    if (!container || !canvasHost) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: "high-performance",
      });
    } catch {
      setWebglOk(false);
      return;
    }

    const w = Math.max(260, container.clientWidth);
    const h = Math.max(260, container.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.setSize(w, h);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    canvasHost.innerHTML = "";
    canvasHost.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, w / h, 0.1, 20);
    camera.position.set(0, 0.02, 2.75);

    const hemi = new THREE.HemisphereLight(0xffffff, 0xe0d8cc, 1.25);
    const key = new THREE.DirectionalLight(0xffffff, 1.45);
    key.position.set(2.2, 2.6, 3.0);
    const rim = new THREE.DirectionalLight(0xf3f4f6, 0.85);
    rim.position.set(-2.4, 1.4, -2.5);
    scene.add(hemi, key, rim);

    const group = new THREE.Group();
    scene.add(group);

    const { isOversized, bumpTex, garmentMat, torsoGeo, slvGeoL, slvGeoR, collarGeo } =
      createSculptedTeeCore(true, fitCode);
    garmentMatRef.current = garmentMat;

    const wireMat = new THREE.MeshBasicMaterial({
      color: 0x10b981,
      wireframe: true,
      transparent: true,
      opacity: 0.15,
    });
    wireMatRef.current = wireMat;

    group.add(
      new THREE.Mesh(torsoGeo, garmentMat),
      new THREE.Mesh(torsoGeo, wireMat),
      new THREE.Mesh(slvGeoL, garmentMat),
      new THREE.Mesh(slvGeoR, garmentMat),
      new THREE.Mesh(collarGeo, garmentMat)
    );

    const makeTex = (cw: number, ch: number) => {
      const canvas = document.createElement("canvas");
      canvas.width = cw;
      canvas.height = ch;
      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      return { canvas, tex };
    };

    const frontT = makeTex(512, 640);
    const backT = makeTex(512, 640);
    const leftT = makeTex(256, 256);
    const rightT = makeTex(256, 256);
    texRef.current = {
      front: frontT,
      back: backT,
      leftSleeve: leftT,
      rightSleeve: rightT,
    };

    const makeDecalMat = (tex: THREE.CanvasTexture) =>
      new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      });

    const frontPatch = buildCurvedChestPatch("front", isOversized);
    const backPatch = buildCurvedChestPatch("back", isOversized);
    const leftPatch = buildCurvedSleevePatch(isOversized, -1);
    const rightPatch = buildCurvedSleevePatch(isOversized, 1);

    const frontMat = makeDecalMat(frontT.tex);
    const backMat = makeDecalMat(backT.tex);
    const leftMat = makeDecalMat(leftT.tex);
    const rightMat = makeDecalMat(rightT.tex);

    const frontMesh = new THREE.Mesh(frontPatch, frontMat);
    const backMesh = new THREE.Mesh(backPatch, backMat);
    const leftMesh = new THREE.Mesh(leftPatch, leftMat);
    const rightMesh = new THREE.Mesh(rightPatch, rightMat);

    group.add(frontMesh, backMesh, leftMesh, rightMesh);

    raycastCtxRef.current = {
      camera,
      raycaster: new THREE.Raycaster(),
      surfaces: [
        { surface: "front", mesh: frontMesh },
        { surface: "back", mesh: backMesh },
        { surface: "leftSleeve", mesh: leftMesh },
        { surface: "rightSleeve", mesh: rightMesh },
      ],
    };

    const ro = new ResizeObserver((entries) => {
      const e = entries[0];
      if (!e) return;
      const nw = Math.max(240, e.contentRect.width);
      const nh = Math.max(240, e.contentRect.height);
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    });
    ro.observe(container);

    let rafId = 0;
    let lastFrameTime = performance.now();
    const animate = (time: number) => {
      rafId = requestAnimationFrame(animate);
      const deltaSeconds = Math.min(Math.max((time - lastFrameTime) / 1000, 0), 0.05);
      lastFrameTime = time;
      if (autoRotate && !draggingRef.current) {
        targetRotRef.current.y += autoRotateSpeed * deltaSeconds;
      }
      currentRotRef.current.y +=
        (targetRotRef.current.y - currentRotRef.current.y) * 0.14;
      currentRotRef.current.x +=
        (targetRotRef.current.x - currentRotRef.current.x) * 0.14;
      camera.position.z += (targetZoomRef.current - camera.position.z) * 0.14;

      group.rotation.y = currentRotRef.current.y;
      group.rotation.x = currentRotRef.current.x;
      renderer.render(scene, camera);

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
        interactivePlacementRef.current &&
        (gLayer.surface === "front" || gLayer.surface === "back")
      ) {
        const normal = new THREE.Vector3(0, 0, gLayer.surface === "front" ? 1 : -1).applyQuaternion(
          group.quaternion
        );
        if (normal.z <= 0.12) {
          gizmoBox.style.display = "none";
          gizmoToolbar.style.display = "none";
        } else {
          group.updateMatrixWorld();
          const cw = container.clientWidth;
          const ch = container.clientHeight;
          const isOv = isOversizedRef.current;
          const zw = gLayer.surface === "front" ? 28 : 30;
          const zh = gLayer.surface === "front" ? 36 : 40;
          const halfW = Math.min(0.45, Math.max(0.05, gLayer.widthCm / zw / 2));
          const halfH = Math.min(0.45, Math.max(0.05, gLayer.heightCm / zh / 2));

          const projectPt = (xp: number, yp: number) => {
            const v = samplePatchLocalPoint(gLayer.surface as "front" | "back", xp, yp, isOv)
              .applyMatrix4(group.matrixWorld)
              .project(camera);
            return { x: (v.x * 0.5 + 0.5) * cw, y: (-v.y * 0.5 + 0.5) * ch };
          };

          const center = projectPt(gLayer.xPercent, gLayer.yPercent);
          const left = projectPt(Math.max(0.02, gLayer.xPercent - halfW), gLayer.yPercent);
          const right = projectPt(Math.min(0.98, gLayer.xPercent + halfW), gLayer.yPercent);
          const top = projectPt(gLayer.xPercent, Math.max(0.02, gLayer.yPercent - halfH));
          const bot = projectPt(gLayer.xPercent, Math.min(0.98, gLayer.yPercent + halfH));

          const boxW = Math.max(46, Math.hypot(right.x - left.x, right.y - left.y));
          const boxH = Math.max(46, Math.hypot(bot.x - top.x, bot.y - top.y));

          gizmoBox.style.display = "block";
          gizmoBox.style.left = `${center.x}px`;
          gizmoBox.style.top = `${center.y}px`;
          gizmoBox.style.width = `${boxW}px`;
          gizmoBox.style.height = `${boxH}px`;
          gizmoBox.style.transform = `translate(-50%, -50%) rotate(${gLayer.rotationDeg}deg)`;

          const rad = (gLayer.rotationDeg * Math.PI) / 180;
          const rotHalfH =
            Math.abs(Math.sin(rad)) * (boxW / 2) + Math.abs(Math.cos(rad)) * (boxH / 2);
          const toolbarY = Math.max(48, center.y - rotHalfH - 36);
          gizmoToolbar.style.display = "flex";
          gizmoToolbar.style.left = `${Math.max(96, Math.min(cw - 96, center.x))}px`;
          gizmoToolbar.style.top = `${toolbarY}px`;

          gizmoCenterRef.current = { x: center.x, y: center.y, boxW, boxH };
        }
      } else {
        if (gizmoBox) gizmoBox.style.display = "none";
        if (gizmoToolbar) gizmoToolbar.style.display = "none";
      }
    };
    animate(lastFrameTime);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      torsoGeo.dispose();
      slvGeoL.dispose();
      slvGeoR.dispose();
      collarGeo.dispose();
      frontPatch.dispose();
      backPatch.dispose();
      leftPatch.dispose();
      rightPatch.dispose();
      frontMat.dispose();
      backMat.dispose();
      leftMat.dispose();
      rightMat.dispose();
      bumpTex.dispose();
      garmentMat.dispose();
      wireMat.dispose();
      frontT.tex.dispose();
      backT.tex.dispose();
      leftT.tex.dispose();
      rightT.tex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === canvasHost) {
        canvasHost.removeChild(renderer.domElement);
      }
      texRef.current = null;
    };
  }, [fitCode, autoRotate, autoRotateSpeed]);

  useEffect(() => {
    const mat = garmentMatRef.current;
    const wire = wireMatRef.current;
    if (!mat || !wire) return;

    if (visualMode === "hologram") {
      mat.color.set("#10B981");
      mat.transparent = true;
      mat.opacity = 0.52;
      wire.visible = true;
    } else {
      mat.color.set(isDark ? "#0A0A0A" : "#FFFFFF");
      mat.sheenColor = new THREE.Color(isDark ? "#333333" : "#FFFFFF");
      mat.transparent = false;
      mat.opacity = 1;
      wire.visible = false;
    }
    mat.needsUpdate = true;
  }, [isDark, visualMode]);

  useEffect(() => {
    const tex = texRef.current;
    if (!tex) return;
    let cancelled = false;

    async function syncAll() {
      if (!tex || cancelled) return;
      await Promise.all([
        paintSurfaceTexture({
          canvas: tex.front.canvas,
          surface: "front",
          layers,
          selectedLayerId,
          visualMode,
          isDark,
          zoneWidthCm: 28,
          zoneHeightCm: 36,
        }),
        paintSurfaceTexture({
          canvas: tex.back.canvas,
          surface: "back",
          layers,
          selectedLayerId,
          visualMode,
          isDark,
          zoneWidthCm: 30,
          zoneHeightCm: 40,
        }),
        paintSurfaceTexture({
          canvas: tex.leftSleeve.canvas,
          surface: "leftSleeve",
          layers,
          selectedLayerId,
          visualMode,
          isDark,
          zoneWidthCm: 12,
          zoneHeightCm: 12,
        }),
        paintSurfaceTexture({
          canvas: tex.rightSleeve.canvas,
          surface: "rightSleeve",
          layers,
          selectedLayerId,
          visualMode,
          isDark,
          zoneWidthCm: 12,
          zoneHeightCm: 12,
        }),
      ]);
      if (!cancelled) {
        if (activeGuide) {
          const target = tex[activeGuide.surface];
          const gCtx = target.canvas.getContext("2d");
          if (gCtx) {
            const zw =
              activeGuide.surface === "front"
                ? 28
                : activeGuide.surface === "back"
                  ? 30
                  : 12;
            const zh =
              activeGuide.surface === "front"
                ? 36
                : activeGuide.surface === "back"
                  ? 40
                  : 12;
            drawPlacementGuide(
              gCtx,
              target.canvas.width,
              target.canvas.height,
              activeGuide,
              zw,
              zh
            );
          }
        }
        tex.front.tex.needsUpdate = true;
        tex.back.tex.needsUpdate = true;
        tex.leftSleeve.tex.needsUpdate = true;
        tex.rightSleeve.tex.needsUpdate = true;
      }
    }

    syncAll();
    return () => {
      cancelled = true;
    };
  }, [layers, selectedLayerId, visualMode, isDark, activeGuide]);

  if (!webglOk) {
    const fallbackSide: PrintSide =
      targetAngle === "back"
        ? "back"
        : targetAngle === "left"
          ? "leftSleeve"
          : targetAngle === "right"
            ? "rightSleeve"
            : "front";
    return (
      <RealisticTeeStudio
        isDark={isDark}
        fitCode={fitCode}
        activeSide={fallbackSide}
        visualMode={visualMode}
      />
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

    const xPercent = Math.max(0.05, Math.min(0.95, Number(hit.uv.x.toFixed(3))));
    const yPercent = Math.max(0.05, Math.min(0.95, Number((1 - hit.uv.y).toFixed(3))));
    const valid = xPercent >= 0.1 && xPercent <= 0.9 && yPercent >= 0.1 && yPercent <= 0.9;
    return { surface: match.surface, xPercent, yPercent, valid };
  }

  function findLayerAtHit(surface: PrintSide, xPercent: number, yPercent: number): StudioLayerItem | null {
    const zw = surface === "front" ? 28 : surface === "back" ? 30 : 12;
    const zh = surface === "front" ? 36 : surface === "back" ? 40 : 12;
    const candidates = [...layers].reverse().filter((l) => l.surface === surface && l.visible);
    for (const l of candidates) {
      const halfW = Math.max(0.08, l.widthCm / zw / 2);
      const halfH = Math.max(0.08, l.heightCm / zh / 2);
      if (
        Math.abs(xPercent - l.xPercent) <= halfW &&
        Math.abs(yPercent - l.yPercent) <= halfH
      ) {
        return l;
      }
    }
    return null;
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
    const zw = layer.surface === "front" ? 28 : layer.surface === "back" ? 30 : 12;
    const zh = layer.surface === "front" ? 36 : layer.surface === "back" ? 40 : 12;
    handleDragActiveRef.current = true;
    let latestPatch: Partial<StudioLayerItem> | null = null;

    const onMove = (ev: PointerEvent) => {
      const dist = Math.max(8, Math.hypot(ev.clientX - cx, ev.clientY - cy));
      const ratio = dist / startDist;
      const widthCm = Math.max(3, Math.min(zw, Number((startW * ratio).toFixed(1))));
      const heightCm = Math.max(3, Math.min(zh, Number((startH * ratio).toFixed(1))));
      const patch: Partial<StudioLayerItem> = { widthCm, heightCm };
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
      if (latestPatch) {
        onUpdateLayerRef.current?.(layer.id, latestPatch, true);
      }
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
    const startPtrAngle = Math.atan2(e.clientY - cy, e.clientX - cx);
    const startRot = layer.rotationDeg;
    handleDragActiveRef.current = true;
    setLiveRotateDeg(startRot);
    let latestRot = startRot;

    const onMove = (ev: PointerEvent) => {
      const curAngle = Math.atan2(ev.clientY - cy, ev.clientX - cx);
      let deg = startRot + ((curAngle - startPtrAngle) * 180) / Math.PI;
      while (deg > 180) deg -= 360;
      while (deg < -180) deg += 360;
      let rounded = Math.round(deg);
      for (const snap of [-180, -90, 0, 90, 180]) {
        if (Math.abs(rounded - snap) <= 2) {
          rounded = snap === -180 ? 180 : snap;
          break;
        }
      }
      latestRot = rounded;
      setLiveRotateDeg(rounded);
      onUpdateLayerRef.current?.(layer.id, { rotationDeg: rounded }, false);
    };

    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      handleDragActiveRef.current = false;
      setLiveRotateDeg(null);
      onUpdateLayerRef.current?.(layer.id, { rotationDeg: latestRot }, true);
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  }

  return (
    <div
      ref={containerRef}
      role="img"
      aria-label="Continuous 360-degree 3D VYBEX T-shirt Studio. Drag garment to rotate or hover and drag stickers directly on surface."
      className={`relative w-full h-full touch-none select-none overflow-hidden ${
        hoveredLayerId ? "cursor-move" : "cursor-grab active:cursor-grabbing"
      }`}
      onPointerDown={(e) => {
        if (handleDragActiveRef.current) return;
        lastPtrRef.current = { x: e.clientX, y: e.clientY };
        if (interactivePlacement) {
          const hit = raycastSurface(e.clientX, e.clientY);
          if (hit) {
            const hitLayer = findLayerAtHit(hit.surface, hit.xPercent, hit.yPercent);
            if (hitLayer) {
              setHoveredLayerId(hitLayer.id);
              if (e.pointerType !== "mouse") {
                setPinnedLayerId(hitLayer.id);
              }
              onSelectLayer?.(hitLayer.id);
              if (!hitLayer.locked) {
                dragStickerRef.current = { layerId: hitLayer.id, surface: hit.surface };
                setActiveGuide({
                  surface: hit.surface,
                  xPercent: hit.xPercent,
                  yPercent: hit.yPercent,
                  valid: hit.valid,
                  widthCm: hitLayer.widthCm,
                  heightCm: hitLayer.heightCm,
                });
              }
              e.currentTarget.setPointerCapture(e.pointerId);
              return;
            }
          }
          setPinnedLayerId(null);
          setInlineEditLayerId(null);
        }
        draggingRef.current = true;
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        if (handleDragActiveRef.current) return;
        if (dragStickerRef.current) {
          const hit = raycastSurface(e.clientX, e.clientY);
          const activeL = layers.find((l) => l.id === dragStickerRef.current?.layerId);
          if (hit && hit.surface === dragStickerRef.current.surface) {
            setActiveGuide({
              surface: hit.surface,
              xPercent: hit.xPercent,
              yPercent: hit.yPercent,
              valid: hit.valid,
              widthCm: activeL?.widthCm ?? 14,
              heightCm: activeL?.heightCm ?? 14,
            });
            if (hit.valid) {
              onMoveLayer?.(
                dragStickerRef.current.layerId,
                hit.surface,
                hit.xPercent,
                hit.yPercent
              );
            }
          } else if (activeL) {
            setActiveGuide({
              surface: dragStickerRef.current.surface,
              xPercent: activeL.xPercent,
              yPercent: activeL.yPercent,
              valid: false,
              widthCm: activeL.widthCm,
              heightCm: activeL.heightCm,
            });
          }
          return;
        }
        if (draggingRef.current) {
          const dx = e.clientX - lastPtrRef.current.x;
          const dy = e.clientY - lastPtrRef.current.y;
          lastPtrRef.current = { x: e.clientX, y: e.clientY };
          targetRotRef.current.y += dx * 0.012;
          targetRotRef.current.x = Math.max(
            -0.45,
            Math.min(0.45, targetRotRef.current.x + dy * 0.006)
          );
          onUserRotateRef.current?.({ ...targetRotRef.current });
          return;
        }
        if (interactivePlacement && !gizmoHoverRef.current) {
          const hit = raycastSurface(e.clientX, e.clientY);
          const hitLayer = hit ? findLayerAtHit(hit.surface, hit.xPercent, hit.yPercent) : null;
          setHoveredLayerId(hitLayer ? hitLayer.id : null);
        }
      }}
      onPointerUp={() => {
        draggingRef.current = false;
        dragStickerRef.current = null;
        setActiveGuide(null);
      }}
      onPointerCancel={() => {
        draggingRef.current = false;
        dragStickerRef.current = null;
        setActiveGuide(null);
      }}
      onPointerLeave={() => {
        if (!handleDragActiveRef.current && !gizmoHoverRef.current && !inlineEditLayerId) {
          setHoveredLayerId(null);
        }
      }}
      onDragOver={(e) => {
        if (!interactivePlacement) return;
        if (
          e.dataTransfer.types.includes("application/x-vybex-design") ||
          e.dataTransfer.types.includes("application/x-vybex-sticker")
        ) {
          e.preventDefault();
          const hit = raycastSurface(e.clientX, e.clientY);
          if (hit) {
            setActiveGuide({
              surface: hit.surface,
              xPercent: hit.xPercent,
              yPercent: hit.yPercent,
              valid: hit.valid,
              widthCm: 14,
              heightCm: 14,
            });
          } else {
            setActiveGuide(null);
          }
        }
      }}
      onDragLeave={() => {
        setActiveGuide(null);
      }}
      onDrop={(e) => {
        setActiveGuide(null);
        if (!interactivePlacement) return;
        const rawDesign = e.dataTransfer.getData("application/x-vybex-design");
        const rawSticker = e.dataTransfer.getData("application/x-vybex-sticker");
        if (!rawDesign && !rawSticker) return;
        e.preventDefault();
        e.stopPropagation();
        const hit = raycastSurface(e.clientX, e.clientY);
        const defaultSurf = allowedSurfaces?.[0] ?? "front";
        const surf = hit ? hit.surface : defaultSurf;
        const xp = hit ? hit.xPercent : 0.5;
        const yp = hit ? hit.yPercent : 0.44;
        onDropPayload?.(surf, xp, yp, rawDesign, rawSticker);
      }}
    >
      <div ref={canvasHostRef} className="w-full h-full" />

      {/* On-Sticker Hover Gizmo: Resize Corners + Rotate Knob */}
      <div
        ref={gizmoBoxRef}
        onPointerEnter={() => {
          gizmoHoverRef.current = true;
        }}
        onPointerLeave={() => {
          gizmoHoverRef.current = false;
        }}
        style={{ display: "none" }}
        className="pointer-events-none absolute z-20 border-2 border-dashed border-[#C8FF00] shadow-[0_0_0_1px_rgba(10,10,12,0.7)]"
      >
        {activeGizmoLayer && !activeGizmoLayer.locked && (
          <>
            {/* Top Rotation Handle */}
            <div className="pointer-events-none absolute left-1/2 -top-7 -translate-x-1/2 flex flex-col items-center">
              <button
                type="button"
                aria-label="Drag to rotate sticker"
                title="Drag to rotate"
                onPointerDown={startStickerRotate}
                className="pointer-events-auto w-6 h-6 rounded-full bg-[#0A0A0C] text-[#C8FF00] border border-[#C8FF00] shadow-md flex items-center justify-center cursor-grab active:cursor-grabbing hover:scale-110"
              >
                <RotateCw className="w-3 h-3" />
              </button>
              <div className="w-px h-2 bg-[#C8FF00]" />
            </div>

            {liveRotateDeg !== null && (
              <div className="pointer-events-none absolute left-1/2 -top-14 -translate-x-1/2 px-2 py-0.5 rounded bg-[#0A0A0C] text-[#F4F4F5] border border-[#383A45] font-mono text-[10px] font-bold">
                {liveRotateDeg}°
              </div>
            )}

            {/* 4 Corner Resize Handles */}
            <button
              type="button"
              aria-label="Resize sticker top left"
              title="Drag to resize"
              onPointerDown={startStickerResize}
              className="pointer-events-auto absolute -top-2 -left-2 w-4 h-4 rounded-full bg-[#FFFFFF] border-2 border-[#0A0A0C] shadow cursor-nwse-resize"
            />
            <button
              type="button"
              aria-label="Resize sticker top right"
              title="Drag to resize"
              onPointerDown={startStickerResize}
              className="pointer-events-auto absolute -top-2 -right-2 w-4 h-4 rounded-full bg-[#FFFFFF] border-2 border-[#0A0A0C] shadow cursor-nesw-resize"
            />
            <button
              type="button"
              aria-label="Resize sticker bottom left"
              title="Drag to resize"
              onPointerDown={startStickerResize}
              className="pointer-events-auto absolute -bottom-2 -left-2 w-4 h-4 rounded-full bg-[#FFFFFF] border-2 border-[#0A0A0C] shadow cursor-nesw-resize"
            />
            <button
              type="button"
              aria-label="Resize sticker bottom right"
              title="Drag to resize"
              onPointerDown={startStickerResize}
              className="pointer-events-auto absolute -bottom-2 -right-2 w-4 h-4 rounded-full bg-[#FFFFFF] border-2 border-[#0A0A0C] shadow cursor-nwse-resize"
            />
          </>
        )}
      </div>

      {/* Upright Floating Edit / Delete Pill & Inline Editor */}
      <div
        ref={gizmoToolbarRef}
        onPointerEnter={() => {
          gizmoHoverRef.current = true;
        }}
        onPointerLeave={() => {
          gizmoHoverRef.current = false;
        }}
        onPointerDown={(e) => e.stopPropagation()}
        style={{ display: "none", transform: "translate(-50%, -100%)" }}
        className="pointer-events-auto absolute z-30 flex-col items-center gap-2"
      >
        {activeGizmoLayer && (
          <>
            <div className="flex items-center gap-1.5 rounded-full bg-[#0A0A0C] text-[#F4F4F5] border border-[#383A45] px-2.5 py-1 shadow-xl font-mono text-[10px] uppercase">
              <span className="max-w-[110px] truncate text-[#C8FF00] font-bold px-1">
                {activeGizmoLayer.widthCm.toFixed(0)}×{activeGizmoLayer.heightCm.toFixed(0)} cm
              </span>
              {!activeGizmoLayer.locked ? (
                <button
                  type="button"
                  onClick={() =>
                    setInlineEditLayerId((prev) =>
                      prev === activeGizmoLayer.id ? null : activeGizmoLayer.id
                    )
                  }
                  className="inline-flex items-center gap-1 px-2 py-0.5 bg-[#1D1E26] text-[#FFFFFF] hover:bg-[#2E303D] rounded-full"
                >
                  <Pencil className="w-3 h-3" /> Edit
                </button>
              ) : (
                <span className="px-2 py-0.5 text-[#FBBF24]">Locked</span>
              )}
              <button
                type="button"
                aria-label="Remove sticker"
                onClick={() => {
                  const id = activeGizmoLayer.id;
                  setInlineEditLayerId(null);
                  setHoveredLayerId(null);
                  setPinnedLayerId(null);
                  onDeleteLayerRef.current?.(id);
                }}
                className="p-1 text-[#FCA5A5] hover:text-[#FFFFFF] hover:bg-[#7F1D1D] rounded-full"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </div>

            {inlineEditLayerId === activeGizmoLayer.id && !activeGizmoLayer.locked && (
              <div className="w-64 rounded-2xl bg-[#0F1016] text-[#F4F4F5] border border-[#383A45] p-3 shadow-2xl space-y-2.5 text-xs font-mono">
                <div className="flex items-center justify-between border-b border-[#26272E] pb-1.5">
                  <span className="text-[10px] uppercase tracking-wider text-[#C8FF00] font-bold truncate">
                    Edit {activeGizmoLayer.kind}
                  </span>
                  <button
                    type="button"
                    aria-label="Close inline editor"
                    onClick={() => setInlineEditLayerId(null)}
                    className="p-0.5 text-[#B9BAC3] hover:text-[#FFFFFF]"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                {activeGizmoLayer.kind === "text" && (
                  <div className="space-y-2">
                    <input
                      type="text"
                      value={activeGizmoLayer.text ?? ""}
                      onChange={(e) => {
                        const val = e.target.value;
                        onUpdateLayerRef.current?.(
                          activeGizmoLayer.id,
                          {
                            text: val,
                            name: `Text: ${val.trim().slice(0, 14) || "Text"}`,
                          },
                          true
                        );
                      }}
                      className="w-full bg-[#17181F] text-[#F4F4F5] border border-[#383A45] px-2 py-1.5 text-xs"
                      placeholder="Edit text…"
                    />
                    <div className="grid grid-cols-3 gap-1.5">
                      {fontOptions.length > 0 && (
                        <select
                          value={activeGizmoLayer.fontFamily ?? fontOptions[0]?.id}
                          onChange={(e) =>
                            onUpdateLayerRef.current?.(
                              activeGizmoLayer.id,
                              { fontFamily: e.target.value },
                              true
                            )
                          }
                          className="col-span-2 bg-[#17181F] text-[#F4F4F5] border border-[#383A45] px-1.5 py-1 text-[10px]"
                        >
                          {fontOptions.map((f) => (
                            <option key={f.id} value={f.id}>
                              {f.label}
                            </option>
                          ))}
                        </select>
                      )}
                      <input
                        type="color"
                        value={activeGizmoLayer.colorHex ?? "#C8FF00"}
                        onChange={(e) =>
                          onUpdateLayerRef.current?.(
                            activeGizmoLayer.id,
                            { colorHex: e.target.value },
                            true
                          )
                        }
                        className="w-full h-7 bg-[#17181F] border border-[#383A45]"
                      />
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-1.5 text-[10px] uppercase">
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateLayerRef.current?.(
                        activeGizmoLayer.id,
                        { flipX: !activeGizmoLayer.flipX },
                        true
                      )
                    }
                    className={`py-1.5 px-2 border inline-flex items-center justify-center gap-1 ${
                      activeGizmoLayer.flipX
                        ? "border-[#C8FF00] bg-[#C8FF00] text-[#0A0A0C] font-bold"
                        : "border-[#383A45] bg-[#17181F] text-[#F4F4F5]"
                    }`}
                  >
                    <FlipHorizontal2 className="w-3 h-3" /> Flip H
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateLayerRef.current?.(
                        activeGizmoLayer.id,
                        { flipY: !activeGizmoLayer.flipY },
                        true
                      )
                    }
                    className={`py-1.5 px-2 border inline-flex items-center justify-center gap-1 ${
                      activeGizmoLayer.flipY
                        ? "border-[#C8FF00] bg-[#C8FF00] text-[#0A0A0C] font-bold"
                        : "border-[#383A45] bg-[#17181F] text-[#F4F4F5]"
                    }`}
                  >
                    <FlipVertical2 className="w-3 h-3" /> Flip V
                  </button>
                  {activeGizmoLayer.kind !== "text" && onRequestReplaceRef.current && (
                    <button
                      type="button"
                      onClick={() => {
                        const id = activeGizmoLayer.id;
                        setInlineEditLayerId(null);
                        onRequestReplaceRef.current?.(id);
                      }}
                      className="col-span-2 py-1.5 px-2 border border-[#383A45] bg-[#17181F] text-[#F4F4F5] hover:border-[#F4F4F5] inline-flex items-center justify-center gap-1"
                    >
                      <RefreshCw className="w-3 h-3" /> Replace Graphic
                    </button>
                  )}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
