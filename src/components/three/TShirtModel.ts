import * as THREE from "three";
import {
  ensureFontLoaded,
  getCanvasFontFamily,
  resolveFontThickness,
} from "@/lib/fonts";
import type { PrintSideConfig } from "@/lib/types";
import { sideHasPrintContent } from "@/lib/pricing";

export interface TShirtModelOptions {
  isDark: boolean;
  fitCode: "regular" | "oversized";
  showPrintGuide?: boolean;
  zoneWidthCm?: number;
  zoneHeightCm?: number;
}

// Strictly matte colors: ONLY White (#f2f2ef) and Black (#1a1a1c)
export const MATTE_WHITE_HEX = "#f2f2ef";
export const MATTE_BLACK_HEX = "#1a1a1c";

export const TEE_FLAT_HALF_Z = 0.25; // depth 0.26 / 2 + bevelThickness 0.12
export const TEE_PRINT_Z_OFFSET = 0.016;

/** Maps any saved/arbitrary color value strictly to the nearest of Black or White. */
export function normalizeTeeColorCode(raw?: string | null): "black" | "white" {
  const s = String(raw ?? "").trim().toLowerCase();
  if (!s) return "black";
  if (s.includes("white") || s === "w" || s === "pearl" || s === "cream" || s === "ivory" || s === "beige") {
    return "white";
  }
  if (s.includes("black") || s === "b" || s === "charcoal" || s === "obsidian" || s === "dark") {
    return "black";
  }
  // Hex brightness fallback
  const hexMatch = s.match(/^#?([0-9a-f]{6})$/i);
  if (hexMatch) {
    const num = parseInt(hexMatch[1], 16);
    const r = (num >> 16) & 255;
    const g = (num >> 8) & 255;
    const b = num & 255;
    const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    return luma >= 128 ? "white" : "black";
  }
  return "black";
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/** Crew neckline curve Y(x) for x in [-0.42, 0.42]. */
export function teeNecklineY(x: number): number {
  return 1.08 + 0.34 * Math.pow(Math.min(1, Math.abs(x) / 0.42), 2.4);
}

/** Chest bulge + sleeve taper factor F(x, y). */
export function teeBulgeF(x: number, y: number): number {
  const sleeveFactor = 1 - 0.3 * smoothstep(0.95, 1.4, Math.abs(x));
  const chestFactor =
    1 + 0.2 * Math.exp(-(Math.pow(x / 0.75, 2) + Math.pow((y - 0.35) / 0.95, 2)));
  return sleeveFactor * chestFactor;
}

/** Subtle fabric ripple W(x, y). */
export function teeRippleW(x: number, y: number): number {
  return 0.007 * Math.sin(3.6 * x + 2.2 * y) * Math.cos(3.1 * y - 1.7 * x);
}

/** Exact front/back surface Z displacement used by BOTH body mesh and decal patches. */
export function sampleTorsoSurfaceZ(
  x: number,
  y: number,
  side: "front" | "back",
  extraOffset = TEE_PRINT_Z_OFFSET
): number {
  const f = teeBulgeF(x, y);
  const w = teeRippleW(x, y);
  const zMag = TEE_FLAT_HALF_Z * f + w + extraOffset;
  return side === "front" ? zMag : -zMag;
}

/**
 * Realistic print patch bounds in tee local coordinates:
 * - front: centered on chest (28×36 cm ratio)
 * - back: high on the upper back starting ~3–4 cm below the collar rib (dip y≈1.04)
 *   and extending down between the shoulder blades (same width, slightly taller)
 */
export function getPrintPatchBounds(side: "front" | "back"): {
  halfW: number;
  yMin: number;
  yMax: number;
} {
  if (side === "back") {
    return { halfW: 0.68, yMin: -0.88, yMax: 1.0 };
  }
  return { halfW: 0.68, yMin: -0.95, yMax: 0.76 };
}

/**
 * Exact 2D T-shirt silhouette resampled to 320 evenly spaced points so extruded
 * side/bevel vertices are dense and match the subdivided front & back faces.
 */
export function buildTeeSilhouetteShape(): THREE.Shape {
  const raw = new THREE.Shape();
  raw.moveTo(-0.92, -1.5);
  raw.lineTo(0.92, -1.5);
  raw.lineTo(0.92, 0.5);
  raw.quadraticCurveTo(0.96, 0.3, 1.15, 0.22);
  raw.lineTo(1.4, 0.62);
  raw.quadraticCurveTo(1.12, 0.98, 0.78, 1.3);
  raw.lineTo(0.42, 1.42);

  for (let i = 1; i <= 24; i++) {
    const x = 0.42 - (0.84 * i) / 24;
    raw.lineTo(x, teeNecklineY(x));
  }

  raw.lineTo(-0.78, 1.3);
  raw.quadraticCurveTo(-1.12, 0.98, -1.4, 0.62);
  raw.lineTo(-1.15, 0.22);
  raw.quadraticCurveTo(-0.96, 0.3, -0.92, 0.5);
  raw.closePath();

  const spaced = raw.getSpacedPoints(320);
  // Drop duplicate closing point if present
  if (
    spaced.length > 2 &&
    spaced[0].distanceToSquared(spaced[spaced.length - 1]) < 1e-8
  ) {
    spaced.pop();
  }

  const resampled = new THREE.Shape();
  resampled.moveTo(spaced[0].x, spaced[0].y);
  for (let i = 1; i < spaced.length; i++) {
    resampled.lineTo(spaced[i].x, spaced[i].y);
  }
  resampled.closePath();
  return resampled;
}

/**
 * Subdivides ONLY flat front and back cap triangles (all 3 vertices share the same z)
 * by splitting each triangle into 4 using edge midpoints.
 */
function subdivideFlatCaps(
  geo: THREE.BufferGeometry,
  passes = 4
): THREE.BufferGeometry {
  const nonIndexed = geo.index ? geo.toNonIndexed() : geo;
  const srcPos = nonIndexed.getAttribute("position") as THREE.BufferAttribute;
  const totalSrcTris = Math.floor(srcPos.count / 3);

  const flatData: number[] = [];
  const sideData: number[] = [];

  for (let i = 0; i < totalSrcTris; i++) {
    const i0 = i * 3;
    const ax = srcPos.getX(i0);
    const ay = srcPos.getY(i0);
    const az = srcPos.getZ(i0);
    const bx = srcPos.getX(i0 + 1);
    const by = srcPos.getY(i0 + 1);
    const bz = srcPos.getZ(i0 + 1);
    const cx = srcPos.getX(i0 + 2);
    const cy = srcPos.getY(i0 + 2);
    const cz = srcPos.getZ(i0 + 2);

    const isFlatCap =
      Math.abs(az) > 0.2 &&
      Math.abs(az - bz) < 1e-4 &&
      Math.abs(bz - cz) < 1e-4;

    if (isFlatCap) {
      flatData.push(ax, ay, az, bx, by, bz, cx, cy, cz);
    } else {
      sideData.push(ax, ay, az, bx, by, bz, cx, cy, cz);
    }
  }

  let capArr = new Float32Array(flatData);
  for (let p = 0; p < passes; p++) {
    const triCount = capArr.length / 9;
    const next = new Float32Array(triCount * 4 * 9);
    let o = 0;
    for (let t = 0; t < triCount; t++) {
      const b = t * 9;
      const ax = capArr[b];
      const ay = capArr[b + 1];
      const az = capArr[b + 2];
      const bx = capArr[b + 3];
      const by = capArr[b + 4];
      const bz = capArr[b + 5];
      const cx = capArr[b + 6];
      const cy = capArr[b + 7];
      const cz = capArr[b + 8];

      const abx = (ax + bx) * 0.5;
      const aby = (ay + by) * 0.5;
      const abz = (az + bz) * 0.5;
      const bcx = (bx + cx) * 0.5;
      const bcy = (by + cy) * 0.5;
      const bcz = (bz + cz) * 0.5;
      const cax = (cx + ax) * 0.5;
      const cay = (cy + ay) * 0.5;
      const caz = (cz + az) * 0.5;

      // Tri 1: A, AB, CA
      next[o++] = ax; next[o++] = ay; next[o++] = az;
      next[o++] = abx; next[o++] = aby; next[o++] = abz;
      next[o++] = cax; next[o++] = cay; next[o++] = caz;
      // Tri 2: AB, B, BC
      next[o++] = abx; next[o++] = aby; next[o++] = abz;
      next[o++] = bx; next[o++] = by; next[o++] = bz;
      next[o++] = bcx; next[o++] = bcy; next[o++] = bcz;
      // Tri 3: CA, BC, C
      next[o++] = cax; next[o++] = cay; next[o++] = caz;
      next[o++] = bcx; next[o++] = bcy; next[o++] = bcz;
      next[o++] = cx; next[o++] = cy; next[o++] = cz;
      // Tri 4: AB, BC, CA
      next[o++] = abx; next[o++] = aby; next[o++] = abz;
      next[o++] = bcx; next[o++] = bcy; next[o++] = bcz;
      next[o++] = cax; next[o++] = cay; next[o++] = caz;
    }
    capArr = next;
  }

  const combined = new Float32Array(capArr.length + sideData.length);
  combined.set(capArr, 0);
  combined.set(sideData, capArr.length);

  if (nonIndexed !== geo) nonIndexed.dispose();

  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.BufferAttribute(combined, 3));
  return out;
}

/**
 * Welds coincident vertices (quantized to 1/4000) and computes smooth area-weighted
 * normals with UV = (x, y). Uses a fast numeric hash key to stay snappy at 170k+ tris.
 */
function weldAndComputeSmoothNormals(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  const pos = geo.getAttribute("position") as THREE.BufferAttribute;
  const count = pos.count;
  const triCount = Math.floor(count / 3);

  // Use a numeric spatial key (x, y, z in [-2, 2] -> quantized [-8000, 8000], shifted to [0, 16383] -> 14 bits each)
  const vertexIds = new Int32Array(count);
  const keyToId = new Map<number, number>();
  const uniquePositions: number[] = [];

  for (let i = 0; i < count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const qx = (Math.round(x * 4000) + 16384) & 0x7fff;
    const qy = (Math.round(y * 4000) + 16384) & 0x7fff;
    const qz = (Math.round(z * 4000) + 16384) & 0x7fff;
    // Pack into a 45-bit safe integer (< Number.MAX_SAFE_INTEGER)
    const key = qx * 1073741824 + qy * 32768 + qz;
    let id = keyToId.get(key);
    if (id === undefined) {
      id = uniquePositions.length / 3;
      keyToId.set(key, id);
      uniquePositions.push(x, y, z);
    }
    vertexIds[i] = id;
  }

  const uniqueCount = uniquePositions.length / 3;
  const accNX = new Float64Array(uniqueCount);
  const accNY = new Float64Array(uniqueCount);
  const accNZ = new Float64Array(uniqueCount);

  // Area-weighted face normal accumulation (unnormalized cross product = 2 * area * normal)
  for (let t = 0; t < triCount; t++) {
    const i0 = t * 3;
    const i1 = i0 + 1;
    const i2 = i0 + 2;

    const ax = pos.getX(i0);
    const ay = pos.getY(i0);
    const az = pos.getZ(i0);
    const e1x = pos.getX(i1) - ax;
    const e1y = pos.getY(i1) - ay;
    const e1z = pos.getZ(i1) - az;
    const e2x = pos.getX(i2) - ax;
    const e2y = pos.getY(i2) - ay;
    const e2z = pos.getZ(i2) - az;

    const nx = e1y * e2z - e1z * e2y;
    const ny = e1z * e2x - e1x * e2z;
    const nz = e1x * e2y - e1y * e2x;

    const id0 = vertexIds[i0];
    const id1 = vertexIds[i1];
    const id2 = vertexIds[i2];

    accNX[id0] += nx; accNY[id0] += ny; accNZ[id0] += nz;
    accNX[id1] += nx; accNY[id1] += ny; accNZ[id1] += nz;
    accNX[id2] += nx; accNY[id2] += ny; accNZ[id2] += nz;
  }

  const uPos = new Float32Array(uniquePositions);
  const uNor = new Float32Array(uniqueCount * 3);
  const uUv = new Float32Array(uniqueCount * 2);

  for (let id = 0; id < uniqueCount; id++) {
    const nx = accNX[id];
    const ny = accNY[id];
    const nz = accNZ[id];
    const len = Math.hypot(nx, ny, nz) || 1;
    const o3 = id * 3;
    uNor[o3] = nx / len;
    uNor[o3 + 1] = ny / len;
    uNor[o3 + 2] = nz / len;

    const o2 = id * 2;
    uUv[o2] = uPos[o3];
    uUv[o2 + 1] = uPos[o3 + 1];
  }

  const indices = new Uint32Array(count);
  for (let i = 0; i < count; i++) {
    indices[i] = vertexIds[i];
  }

  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.BufferAttribute(uPos, 3));
  out.setAttribute("normal", new THREE.BufferAttribute(uNor, 3));
  out.setAttribute("uv", new THREE.BufferAttribute(uUv, 2));
  out.setIndex(new THREE.BufferAttribute(indices, 1));
  return out;
}

export interface ExtrudedTeeGeometries {
  bodyGeo: THREE.BufferGeometry;
  collarFrontGeo: THREE.BufferGeometry;
  collarBackGeo: THREE.BufferGeometry;
  collarCapGeo: THREE.BufferGeometry;
  collarCapPositions: THREE.Vector3[];
  neckBackGeo: THREE.BufferGeometry;
}

/**
 * Builds the exact closed, puffy procedural T-shirt geometry with sealed collar band
 * and recessed inner back neck panel.
 */
export function buildExtrudedTeeGeometries(): ExtrudedTeeGeometries {
  const shape = buildTeeSilhouetteShape();

  const rawExtrude = new THREE.ExtrudeGeometry(shape, {
    depth: 0.26,
    bevelEnabled: true,
    bevelThickness: 0.12,
    bevelSize: 0.09,
    bevelOffset: -0.09,
    bevelSegments: 8,
    steps: 1,
  });
  rawExtrude.translate(0, 0, -0.13);

  const subdivided = subdivideFlatCaps(rawExtrude, 4);
  rawExtrude.dispose();

  // Apply chest bulge & subtle fabric ripple to all vertices with |z| > 0.05
  const pos = subdivided.getAttribute("position") as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    if (Math.abs(z) > 0.05) {
      const nextZ = z * teeBulgeF(x, y) + Math.sign(z) * teeRippleW(x, y);
      pos.setZ(i, nextZ);
    }
  }
  pos.needsUpdate = true;

  const bodyGeo = weldAndComputeSmoothNormals(subdivided);
  subdivided.dispose();

  // Collar rib: front and back TubeGeometry bands + 4 end-cap spheres so zero open ends exist
  const frontPts: THREE.Vector3[] = [];
  const backPts: THREE.Vector3[] = [];
  for (let i = 0; i < 25; i++) {
    const x = -0.42 + (0.84 * i) / 24;
    const y = teeNecklineY(x) + 0.025;
    const zMag = 0.17 * teeBulgeF(x, y);
    frontPts.push(new THREE.Vector3(x, y, zMag));
    backPts.push(new THREE.Vector3(x, y, -zMag));
  }

  const frontCurve = new THREE.CatmullRomCurve3(frontPts);
  const backCurve = new THREE.CatmullRomCurve3(backPts);
  const collarFrontGeo = new THREE.TubeGeometry(frontCurve, 48, 0.04, 8, false);
  const collarBackGeo = new THREE.TubeGeometry(backCurve, 48, 0.04, 8, false);
  const collarCapGeo = new THREE.SphereGeometry(0.04, 12, 12);
  const collarCapPositions = [
    frontPts[0].clone(),
    frontPts[frontPts.length - 1].clone(),
    backPts[0].clone(),
    backPts[backPts.length - 1].clone(),
  ];

  // Inside back panel visible through the crew neckline
  const innerShape = new THREE.Shape();
  for (let i = 0; i <= 28; i++) {
    const x = -0.46 + (0.92 * i) / 28;
    const y = teeNecklineY(x);
    if (i === 0) innerShape.moveTo(x, y);
    else innerShape.lineTo(x, y);
  }
  innerShape.quadraticCurveTo(0, 1.52, -0.46, teeNecklineY(-0.46));
  const neckBackGeo = new THREE.ShapeGeometry(innerShape, 24);
  neckBackGeo.translate(0, 0, -0.08);

  return {
    bodyGeo,
    collarFrontGeo,
    collarBackGeo,
    collarCapGeo,
    collarCapPositions,
    neckBackGeo,
  };
}

/**
 * Builds a subdivided decal patch (40×24) whose vertices hug the exact displaced
 * front (+Z) or back (-Z) torso surface plus 0.008 offset.
 */
export function buildCurvedDecalPatch(side: "front" | "back"): THREE.BufferGeometry {
  const segX = 40;
  const segY = 24;
  const { halfW, yMin, yMax } = getPrintPatchBounds(side);

  const pos = new Float32Array((segX + 1) * (segY + 1) * 3);
  const uvs = new Float32Array((segX + 1) * (segY + 1) * 2);
  const idx = new Uint32Array(segX * segY * 6);

  let pOff = 0;
  let uOff = 0;
  for (let iy = 0; iy <= segY; iy++) {
    const ty = iy / segY;
    const y = THREE.MathUtils.lerp(yMin, yMax, ty);
    for (let ix = 0; ix <= segX; ix++) {
      const tx = ix / segX;
      // Front reads left->right along +X; Back reads left->right along -X
      const x =
        side === "front"
          ? THREE.MathUtils.lerp(-halfW, halfW, tx)
          : THREE.MathUtils.lerp(halfW, -halfW, tx);
      const z = sampleTorsoSurfaceZ(x, y, side, TEE_PRINT_Z_OFFSET);
      pos[pOff++] = x;
      pos[pOff++] = y;
      pos[pOff++] = z;
      uvs[uOff++] = tx;
      uvs[uOff++] = ty;
    }
  }

  let iOff = 0;
  for (let iy = 0; iy < segY; iy++) {
    for (let ix = 0; ix < segX; ix++) {
      const a = iy * (segX + 1) + ix;
      const b = a + segX + 1;
      idx[iOff++] = a;
      idx[iOff++] = a + 1;
      idx[iOff++] = b;
      idx[iOff++] = a + 1;
      idx[iOff++] = b + 1;
      idx[iOff++] = b;
    }
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.computeVertexNormals();
  return g;
}

/** Creates the soft radial-gradient shadow plane texture (black 0.55 alpha center -> 0 edge). */
export function createGroundShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext("2d");
  if (ctx) {
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.save();
    ctx.translate(256, 128);
    ctx.scale(2, 1);
    const g = ctx.createRadialGradient(0, 0, 4, 0, 0, 124);
    g.addColorStop(0, "rgba(0, 0, 0, 0.55)");
    g.addColorStop(0.5, "rgba(0, 0, 0, 0.22)");
    g.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 124, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Helper to assemble the tee meshes & materials on a THREE.Group. */
export function assembleTeeGroup(
  geos: ExtrudedTeeGeometries,
  fabricMat: THREE.MeshLambertMaterial,
  innerMat: THREE.MeshLambertMaterial
): THREE.Group {
  const teeGroup = new THREE.Group();
  teeGroup.name = "vybex-matte-tee";

  const bodyMesh = new THREE.Mesh(geos.bodyGeo, fabricMat);
  const collarFrontMesh = new THREE.Mesh(geos.collarFrontGeo, fabricMat);
  const collarBackMesh = new THREE.Mesh(geos.collarBackGeo, fabricMat);
  const neckBackMesh = new THREE.Mesh(geos.neckBackGeo, innerMat);
  teeGroup.add(bodyMesh, collarFrontMesh, collarBackMesh, neckBackMesh);

  for (const capPos of geos.collarCapPositions) {
    const cap = new THREE.Mesh(geos.collarCapGeo, fabricMat);
    cap.position.copy(capPos);
    teeGroup.add(cap);
  }

  return teeGroup;
}

/** Exact auto-fit camera distance formula keeping the entire tee framed on any viewport. */
export function computeTeeFitDistance(fovDeg: number, aspect: number): number {
  const safeAspect = Math.max(0.35, aspect || 1);
  const t = Math.tan(THREE.MathUtils.degToRad(fovDeg) / 2);
  return Math.max(1.95 / t, 1.95 / (t * safeAspect)) * 1.1;
}

/** Adds balanced studio lighting with strong rim/back illumination so both black and white matte tees read clearly. */
export function addTeeStudioLights(scene: THREE.Scene): void {
  const hemi = new THREE.HemisphereLight(0xffffff, 0x3b4252, 1.15);
  const key = new THREE.DirectionalLight(0xffffff, 1.3);
  key.position.set(3, 3.5, 5.5);
  const rimLeft = new THREE.DirectionalLight(0xd2e4ff, 1.65);
  rimLeft.position.set(-4.5, 2.2, -3.5);
  const rimRight = new THREE.DirectionalLight(0xe6eeff, 1.45);
  rimRight.position.set(4.5, 1.8, -3.5);
  const fill = new THREE.DirectionalLight(0xffffff, 0.75);
  fill.position.set(-3.5, 0.2, 4.2);
  const back = new THREE.DirectionalLight(0xffffff, 1.25);
  back.position.set(0, 1.5, -5.5);
  scene.add(hemi, key, rimLeft, rimRight, fill, back);
}

/**
 * Renders a PrintSideConfig (artwork + text + optional flat print-area outline) onto a high-res canvas.
 */
export async function renderSideCanvasTexture(params: {
  canvas: HTMLCanvasElement;
  sideConfig?: PrintSideConfig;
  showPrintGuide: boolean;
  isDark: boolean;
  zoneWidthCm: number;
  zoneHeightCm: number;
}): Promise<void> {
  const { canvas, sideConfig, showPrintGuide, isDark, zoneWidthCm, zoneHeightCm } = params;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const W = canvas.width;
  const H = canvas.height;
  ctx.clearRect(0, 0, W, H);

  if (showPrintGuide) {
    ctx.save();
    ctx.strokeStyle = isDark ? "rgba(212, 180, 117, 0.82)" : "rgba(31, 27, 24, 0.55)";
    ctx.lineWidth = Math.max(3, Math.round(W * 0.0025));
    ctx.strokeRect(12, 12, W - 24, H - 24);
    ctx.restore();
  }

  if (!sideConfig || !sideHasPrintContent(sideConfig)) return;

  const { artwork, text } = sideConfig;

  if (artwork.sourceType !== "none") {
    const imgSrc =
      artwork.sourceType === "upload" ? artwork.uploadPreviewUrl : artwork.designPath;
    if (imgSrc) {
      try {
        const img = await new Promise<HTMLImageElement>((resolve, reject) => {
          const el = new Image();
          el.crossOrigin = "anonymous";
          el.onload = () => resolve(el);
          el.onerror = reject;
          el.src = imgSrc;
        });

        const drawW = Math.min(W * 0.94, Math.max(48, (artwork.widthCm / zoneWidthCm) * W));
        const drawH = Math.min(H * 0.94, Math.max(48, (artwork.heightCm / zoneHeightCm) * H));
        const cx = artwork.xPercent * W;
        const cy = artwork.yPercent * H;

        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate((artwork.rotationDeg * Math.PI) / 180);
        const imgAspect =
          img.naturalWidth > 0 && img.naturalHeight > 0
            ? img.naturalWidth / img.naturalHeight
            : 1;
        let finalW = drawW;
        let finalH = drawW / imgAspect;
        if (finalH > drawH) {
          finalH = drawH;
          finalW = drawH * imgAspect;
        }
        ctx.drawImage(img, -finalW / 2, -finalH / 2, finalW, finalH);
        ctx.restore();
      } catch {
        // Ignore transient image load error
      }
    }
  }

  if (text.enabled && text.text.trim().length > 0) {
    const pxSize = Math.max(36, Math.round((text.fontSizeCm / zoneHeightCm) * H));
    const cx = text.xPercent * W;
    const cy = text.yPercent * H;
    const resolved = resolveFontThickness(text.fontFamily, text.thickness ?? 2);
    const ready = await ensureFontLoaded(text.fontFamily, resolved.fontWeight, pxSize);
    const fontCss = ready ? getCanvasFontFamily(text.fontFamily) : "sans-serif";

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate((text.rotationDeg * Math.PI) / 180);
    ctx.font = `${resolved.fontWeight} ${pxSize}px ${fontCss}`;
    ctx.fillStyle = text.colorHex;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    if (resolved.fauxStrokeRatio > 0) {
      ctx.strokeStyle = text.colorHex;
      ctx.lineWidth = Math.max(2, pxSize * resolved.fauxStrokeRatio);
      ctx.lineJoin = "round";
      ctx.miterLimit = 2;
      ctx.strokeText(text.text.trim(), 0, 0, W * 0.92);
    }
    ctx.fillText(text.text.trim(), 0, 0, W * 0.92);
    ctx.restore();
  }
}

export interface BuiltTShirtRig {
  group: THREE.Group;
  frontCanvas: HTMLCanvasElement;
  backCanvas: HTMLCanvasElement;
  frontTexture: THREE.CanvasTexture;
  backTexture: THREE.CanvasTexture;
  dispose: () => void;
}

export function buildTShirtRig(options: TShirtModelOptions): BuiltTShirtRig {
  const isOversized = options.fitCode === "oversized";
  const group = new THREE.Group();

  const baseHex = options.isDark ? MATTE_BLACK_HEX : MATTE_WHITE_HEX;
  const fabricColor = new THREE.Color(baseHex);
  const innerColor = fabricColor.clone().multiplyScalar(0.55);

  // Strictly matte Lambert fabric — DoubleSide so cracks can never reveal background
  const fabricMat = new THREE.MeshLambertMaterial({
    color: fabricColor,
    side: THREE.DoubleSide,
  });
  const innerMat = new THREE.MeshLambertMaterial({
    color: innerColor,
    side: THREE.DoubleSide,
  });

  const geos = buildExtrudedTeeGeometries();
  const teeGroup = assembleTeeGroup(geos, fabricMat, innerMat);
  if (isOversized) {
    teeGroup.scale.set(1.06, 1.02, 1.04);
  }
  group.add(teeGroup);

  const frontCanvas = document.createElement("canvas");
  frontCanvas.width = 2048;
  frontCanvas.height = 2560;
  const frontTexture = new THREE.CanvasTexture(frontCanvas);
  frontTexture.colorSpace = THREE.SRGBColorSpace;
  frontTexture.minFilter = THREE.LinearMipmapLinearFilter;
  frontTexture.magFilter = THREE.LinearFilter;
  frontTexture.generateMipmaps = true;
  frontTexture.anisotropy = 8;

  const backCanvas = document.createElement("canvas");
  backCanvas.width = 2048;
  backCanvas.height = 2560;
  const backTexture = new THREE.CanvasTexture(backCanvas);
  backTexture.colorSpace = THREE.SRGBColorSpace;
  backTexture.minFilter = THREE.LinearMipmapLinearFilter;
  backTexture.magFilter = THREE.LinearFilter;
  backTexture.generateMipmaps = true;
  backTexture.anisotropy = 8;

  const decalMat = (map: THREE.CanvasTexture) =>
    new THREE.MeshBasicMaterial({
      map,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
    });

  const frontPatchGeo = buildCurvedDecalPatch("front");
  const backPatchGeo = buildCurvedDecalPatch("back");
  const frontMat = decalMat(frontTexture);
  const backMat = decalMat(backTexture);
  const frontMesh = new THREE.Mesh(frontPatchGeo, frontMat);
  const backMesh = new THREE.Mesh(backPatchGeo, backMat);
  frontMesh.renderOrder = 2;
  backMesh.renderOrder = 2;
  teeGroup.add(frontMesh, backMesh);

  const dispose = () => {
    geos.bodyGeo.dispose();
    geos.collarFrontGeo.dispose();
    geos.collarBackGeo.dispose();
    geos.collarCapGeo.dispose();
    geos.neckBackGeo.dispose();
    frontPatchGeo.dispose();
    backPatchGeo.dispose();
    frontTexture.dispose();
    backTexture.dispose();
    fabricMat.dispose();
    innerMat.dispose();
    frontMat.dispose();
    backMat.dispose();
  };

  return { group, frontCanvas, backCanvas, frontTexture, backTexture, dispose };
}
