"use client";

import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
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
  syncedRot?: { y: number; x: number } | null;
  onUserRotate?: (rot: { y: number; x: number }) => void;
  interactivePlacement?: boolean;
  onSelectLayer?: (layerId: string) => void;
  onMoveLayer?: (layerId: string, surface: PrintSide, xPercent: number, yPercent: number) => void;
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
const DEFAULT_CAMERA_DISTANCE = 3.15;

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
  tex.repeat.set(8, 10);
  return tex;
}

function createGarmentShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const gradient = ctx.createRadialGradient(64, 32, 4, 64, 32, 62);
    gradient.addColorStop(0, "rgba(25, 30, 38, 0.24)");
    gradient.addColorStop(0.55, "rgba(25, 30, 38, 0.11)");
    gradient.addColorStop(1, "rgba(25, 30, 38, 0)");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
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

  const shoulderT = THREE.MathUtils.smoothstep(v, 0.78, 1);
  const widthScale = isOversized
    ? 1.01 - v * 0.02 + (v > 0.7 ? (v - 0.7) * 0.17 : 0)
    : 1.0 - Math.sin(v * Math.PI) * 0.065 + (v > 0.7 ? (v - 0.7) * 0.18 : 0);
  const neckTaper = THREE.MathUtils.lerp(1, 0.45, shoulderT);

  const rx = baseW * widthScale * neckTaper;
  const rz = baseD * (0.94 + 0.075 * Math.sin(v * Math.PI));

  let x = Math.sign(cosT) * Math.pow(Math.abs(cosT), 0.78) * rx;
  let z = Math.sign(sinT) * Math.pow(Math.abs(sinT), 0.88) * rz;

  if (sinT > 0 && v > 0.36 && v < 0.86) {
    z += sinT * Math.sin(((v - 0.36) / 0.5) * Math.PI) * 0.025;
  }
  const fold =
    (Math.sin(th * 5 + v * 5) * 0.65 + Math.sin(th * 9 - v * 3) * 0.35) *
    (1 - v) *
    (isOversized ? 0.02 : 0.016);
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
  const len = isOversized ? 0.42 : 0.28;
  const rRootY = isOversized ? 0.175 : 0.15;
  const rRootZ = isOversized ? 0.165 : 0.14;
  const rCuffY = isOversized ? 0.145 : 0.128;
  const rCuffZ = isOversized ? 0.138 : 0.121;

  // Root tucked cleanly inside torso shoulder armhole to guarantee zero underarm/shoulder gap
  const rootX = side * (isOversized ? 0.39 : 0.29);
  const rootY = isOversized ? 0.335 : 0.22;

  const radY = THREE.MathUtils.lerp(rRootY, rCuffY, t) + outset;
  const radZ = THREE.MathUtils.lerp(rRootZ, rCuffZ, t) + outset;
  const along = t * len;

  const cx = rootX + side * along * 0.88;
  const cy = rootY - along * 0.2 - t * t * 0.025;

  const cosA = Math.cos(th);
  const sinA = Math.sin(th);
  const ly = cosA * radY;
  // Blend the inner shoulder ring smoothly upward onto shoulder slope
  const shoulderContour = t < 0.22 && cosA > 0 ? (1 - t / 0.22) * cosA * 0.025 : 0;

  return {
    x: cx - side * ly * 0.12,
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

function buildSleeveCuffSeam(isOversized: boolean, side: -1 | 1): THREE.TubeGeometry {
  const points = Array.from({ length: 48 }, (_, index) =>
    sampleSleevePoint(0.985, (index / 48) * Math.PI * 2, isOversized, side, 0.001)
  ).map((point) => new THREE.Vector3(point.x, point.y, point.z));
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points, true), 64, 0.0035, 5, true);
}

function buildBottomHemSeam(isOversized: boolean): THREE.TubeGeometry {
  const points = Array.from({ length: 64 }, (_, index) =>
    sampleTorsoPoint(index / 64, 0.018, isOversized)
  ).map((point) => new THREE.Vector3(point.x, point.y, point.z));
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points, true), 80, 0.004, 5, true);
}

function buildSideSeam(isOversized: boolean, u: number): THREE.TubeGeometry {
  const points = Array.from({ length: 42 }, (_, index) => {
    const point = sampleTorsoPoint(u, THREE.MathUtils.lerp(0.06, 0.82, index / 41), isOversized);
    const length = Math.hypot(point.x, point.z) || 1;
    return new THREE.Vector3(
      point.x + (point.x / length) * 0.002,
      point.y,
      point.z + (point.z / length) * 0.002
    );
  });
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 48, 0.0025, 5, false);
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
      ctx.fillStyle = visualMode === "hologram" ? "#EFF6FF" : layer.colorHex || "#B7F34A";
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

export function Continuous3DStudioGarment({
  isDark,
  fitCode,
  visualMode,
  targetAngle,
  zoomScale,
  resetSignal,
  layers,
  selectedLayerId,
  syncedRot,
  onUserRotate,
  interactivePlacement = false,
  onSelectLayer,
  onMoveLayer,
  onDropPayload,
}: Continuous3DStudioGarmentProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [webglOk, setWebglOk] = useState(true);
  const [activeGuide, setActiveGuide] = useState<PlacementGuideState | null>(null);

  const targetRotRef = useRef({ y: 0, x: 0.06 });
  const currentRotRef = useRef({ y: 0, x: 0.06 });
  const targetZoomRef = useRef(DEFAULT_CAMERA_DISTANCE);
  const draggingRef = useRef(false);
  const dragStickerRef = useRef<{ layerId: string; surface: PrintSide } | null>(null);
  const lastPtrRef = useRef({ x: 0, y: 0 });
  const onUserRotateRef = useRef(onUserRotate);
  onUserRotateRef.current = onUserRotate;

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
  const wireMatRef = useRef<THREE.LineSegments | null>(null);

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
    targetZoomRef.current = DEFAULT_CAMERA_DISTANCE;
  }, [resetSignal, targetAngle]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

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
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(w, h);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, w / h, 0.1, 20);
    camera.position.set(0, 0.02, DEFAULT_CAMERA_DISTANCE);
    const shadowTexture = createGarmentShadowTexture();
    const shadowGeometry = new THREE.PlaneGeometry(1.25, 0.52);
    const shadowMaterial = new THREE.MeshBasicMaterial({
      map: shadowTexture,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    });
    const softShadow = new THREE.Mesh(shadowGeometry, shadowMaterial);
    softShadow.rotation.x = -Math.PI / 2;
    softShadow.position.set(0, -0.652, 0);
    softShadow.renderOrder = 1;
    scene.add(softShadow);

    const hemi = new THREE.HemisphereLight(0xffffff, 0xd5d9df, 1.45);
    const key = new THREE.DirectionalLight(0xffffff, 1.7);
    key.position.set(2.2, 2.6, 3.0);
    const fill = new THREE.DirectionalLight(0xffffff, 0.55);
    fill.position.set(-1.8, 0.3, 2.7);
    const rim = new THREE.DirectionalLight(0xffffff, 1.05);
    rim.position.set(-2.4, 1.4, -2.5);
    scene.add(hemi, key, fill, rim);

    const group = new THREE.Group();
    scene.add(group);

    const isOversized = false;
    const bumpTex = createJerseyBumpTexture();
    const garmentMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color("#17191D"),
      roughness: 0.96,
      sheen: 0.38,
      sheenRoughness: 0.8,
      bumpMap: bumpTex,
      bumpScale: 0.0045,
      transparent: false,
      opacity: 1,
      side: THREE.DoubleSide,
    });
    garmentMatRef.current = garmentMat;

    const torsoGeo = buildSculptedTorso(isOversized);
    const slvGeoL = buildDrapedSleeve(isOversized, -1);
    const slvGeoR = buildDrapedSleeve(isOversized, 1);
    const cuffSeamGeoL = buildSleeveCuffSeam(isOversized, -1);
    const cuffSeamGeoR = buildSleeveCuffSeam(isOversized, 1);
    const hemSeamGeo = buildBottomHemSeam(isOversized);
    const sideSeamGeoL = buildSideSeam(isOversized, 0);
    const sideSeamGeoR = buildSideSeam(isOversized, 0.5);
    const collarGeo = new THREE.TorusGeometry(0.164, 0.019, 18, 64);
    collarGeo.rotateX(Math.PI / 2);
    collarGeo.translate(0, 0.512, 0.012);
    const collarStitchGeo = new THREE.TorusGeometry(0.148, 0.0035, 6, 64);
    collarStitchGeo.rotateX(Math.PI / 2);
    collarStitchGeo.translate(0, 0.512, 0.012);
    const holoEdges = new THREE.LineSegments(
      new THREE.EdgesGeometry(torsoGeo, 32),
      new THREE.LineBasicMaterial({
        color: 0x10b981,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
      })
    );
    holoEdges.visible = false;
    wireMatRef.current = holoEdges;

    group.add(
      new THREE.Mesh(torsoGeo, garmentMat),
      new THREE.Mesh(slvGeoL, garmentMat),
      new THREE.Mesh(slvGeoR, garmentMat),
      new THREE.Mesh(collarGeo, garmentMat),
      new THREE.Mesh(collarStitchGeo, garmentMat),
      new THREE.Mesh(cuffSeamGeoL, garmentMat),
      new THREE.Mesh(cuffSeamGeoR, garmentMat),
      new THREE.Mesh(hemSeamGeo, garmentMat),
      new THREE.Mesh(sideSeamGeoL, garmentMat),
      new THREE.Mesh(sideSeamGeoR, garmentMat),
      holoEdges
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
    const animate = () => {
      rafId = requestAnimationFrame(animate);
      currentRotRef.current.y +=
        (targetRotRef.current.y - currentRotRef.current.y) * 0.14;
      currentRotRef.current.x +=
        (targetRotRef.current.x - currentRotRef.current.x) * 0.14;
      camera.position.z += (targetZoomRef.current - camera.position.z) * 0.14;

      group.rotation.y = currentRotRef.current.y;
      group.rotation.x = currentRotRef.current.x;
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      torsoGeo.dispose();
      slvGeoL.dispose();
      slvGeoR.dispose();
      cuffSeamGeoL.dispose();
      cuffSeamGeoR.dispose();
      hemSeamGeo.dispose();
      sideSeamGeoL.dispose();
      sideSeamGeoR.dispose();
      collarGeo.dispose();
      collarStitchGeo.dispose();
      frontPatch.dispose();
      backPatch.dispose();
      leftPatch.dispose();
      rightPatch.dispose();
      frontMat.dispose();
      backMat.dispose();
      leftMat.dispose();
      rightMat.dispose();
      bumpTex.dispose();
      shadowGeometry.dispose();
      shadowMaterial.dispose();
      shadowTexture.dispose();
      garmentMat.dispose();
      if (wireMatRef.current) {
        wireMatRef.current.geometry.dispose();
        (wireMatRef.current.material as THREE.Material).dispose();
        wireMatRef.current = null;
      }
      frontT.tex.dispose();
      backT.tex.dispose();
      leftT.tex.dispose();
      rightT.tex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      texRef.current = null;
    };
  }, [fitCode]);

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
      mat.color.set(isDark ? "#17191D" : "#F7F7F3");
      mat.sheenColor = new THREE.Color(isDark ? "#41454B" : "#FFFFFF");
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

    const rafId = requestAnimationFrame(syncAll);
    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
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

    const hits = rc.raycaster.intersectObjects(
      rc.surfaces.map((s) => s.mesh),
      false
    );
    if (hits.length === 0) return null;
    const hit = hits[0];
    const match = rc.surfaces.find((s) => s.mesh === hit.object);
    if (!match || !hit.uv) return null;

    const xPercent = Math.max(0.05, Math.min(0.95, Number(hit.uv.x.toFixed(3))));
    const yPercent = Math.max(0.05, Math.min(0.95, Number((1 - hit.uv.y).toFixed(3))));
    const valid = xPercent >= 0.1 && xPercent <= 0.9 && yPercent >= 0.1 && yPercent <= 0.9;
    return { surface: match.surface, xPercent, yPercent, valid };
  }

  function findLayerAtHit(surface: PrintSide, xPercent: number, yPercent: number): StudioLayerItem | null {
    const zw = surface === "front" ? 28 : surface === "back" ? 30 : 12;
    const zh = surface === "front" ? 36 : surface === "back" ? 40 : 12;
    const candidates = [...layers].reverse().filter((l) => l.surface === surface && l.visible && !l.locked);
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

  return (
    <div
      ref={containerRef}
      role="img"
      aria-label="Continuous 360-degree 3D VYBEX T-shirt Studio. Drag garment to rotate or drag stickers directly on surface."
      className="relative w-full h-full touch-none select-none cursor-grab active:cursor-grabbing"
      onPointerDown={(e) => {
        lastPtrRef.current = { x: e.clientX, y: e.clientY };
        if (interactivePlacement) {
          const hit = raycastSurface(e.clientX, e.clientY);
          if (hit) {
            const hitLayer = findLayerAtHit(hit.surface, hit.xPercent, hit.yPercent);
            if (hitLayer) {
              dragStickerRef.current = { layerId: hitLayer.id, surface: hit.surface };
              onSelectLayer?.(hitLayer.id);
              setActiveGuide({
                surface: hit.surface,
                xPercent: hit.xPercent,
                yPercent: hit.yPercent,
                valid: hit.valid,
                widthCm: hitLayer.widthCm,
                heightCm: hitLayer.heightCm,
              });
              e.currentTarget.setPointerCapture(e.pointerId);
              return;
            }
          }
        }
        draggingRef.current = true;
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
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
        if (!draggingRef.current) return;
        const dx = e.clientX - lastPtrRef.current.x;
        const dy = e.clientY - lastPtrRef.current.y;
        lastPtrRef.current = { x: e.clientX, y: e.clientY };
        targetRotRef.current.y += dx * 0.012;
        targetRotRef.current.x = Math.max(
          -0.45,
          Math.min(0.45, targetRotRef.current.x + dy * 0.006)
        );
        onUserRotateRef.current?.({ ...targetRotRef.current });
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
        const surf = hit ? hit.surface : "front";
        const xp = hit ? hit.xPercent : 0.5;
        const yp = hit ? hit.yPercent : 0.44;
        onDropPayload?.(surf, xp, yp, rawDesign, rawSticker);
      }}
    />
  );
}
