import * as THREE from "three";
import type { PrintSideConfig } from "@/lib/types";
import { sideHasPrintContent } from "@/lib/pricing";

export interface TShirtModelOptions {
  isDark: boolean;
  fitCode: "regular" | "oversized";
  showPrintGuide?: boolean;
  zoneWidthCm?: number;
  zoneHeightCm?: number;
}

/**
 * Generates a subtle procedural woven cotton normal/bump texture
 * so the 3D garment catches light like real heavyweight jersey knit.
 */
function createCottonWeaveTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#808080";
    ctx.fillRect(0, 0, 128, 128);
    for (let y = 0; y < 128; y += 2) {
      for (let x = 0; x < 128; x += 2) {
        const v = 118 + ((x * 7 + y * 13) % 20);
        ctx.fillStyle = `rgb(${v},${v},${v})`;
        ctx.fillRect(x, y, 1, 2);
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 16);
  return tex;
}

/**
 * Builds a sculptural parametric torso mesh with anatomical chest/back depth,
 * crew-neck scoop, sloped shoulders, and subtle organic cloth drape.
 */
function buildTorsoGeometry(isOversized: boolean): THREE.BufferGeometry {
  const radialSegs = 72;
  const heightSegs = 44;

  const baseWidth = isOversized ? 0.56 : 0.48;
  const baseDepth = isOversized ? 0.23 : 0.2;
  const bottomY = -0.68;
  const topY = 0.56;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iy = 0; iy <= heightSegs; iy++) {
    const v = iy / heightSegs; // 0 = hem, 1 = shoulder/neck
    const yBase = THREE.MathUtils.lerp(bottomY, topY, v);

    // Silhouette taper: regular has subtle waist taper; oversized is boxy
    let widthScale = 1.0;
    if (isOversized) {
      widthScale = v < 0.2 ? 1.02 - v * 0.08 : 0.99 + (v - 0.2) * 0.06;
    } else {
      const waistDip = Math.sin(v * Math.PI) * 0.07;
      widthScale = 1.0 - waistDip + (v > 0.72 ? (v - 0.72) * 0.14 : 0);
    }

    // Neck narrowing near top
    const topNarrow = v > 0.86 ? 1 - ((v - 0.86) / 0.14) * 0.55 : 1;

    for (let ix = 0; ix <= radialSegs; ix++) {
      const u = ix / radialSegs;
      const theta = u * Math.PI * 2; // 0 = +X, PI/2 = +Z (front), PI = -X, 3PI/2 = -Z (back)
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);

      // Superellipse cross-section for natural apparel torso
      const rx = baseWidth * widthScale * topNarrow;
      const rz = baseDepth * (0.94 + 0.08 * Math.sin(v * Math.PI));

      let x = Math.sign(cosT) * Math.pow(Math.abs(cosT), 0.78) * rx;
      let z = Math.sign(sinT) * Math.pow(Math.abs(sinT), 0.88) * rz;

      // Subtle chest projection on front (+Z)
      if (sinT > 0 && v > 0.35 && v < 0.85) {
        z += sinT * Math.sin(((v - 0.35) / 0.5) * Math.PI) * 0.028;
      }

      // Subtle organic cloth drape folds near lower torso
      const foldAmp = (1 - v) * (isOversized ? 0.011 : 0.006);
      const fold = Math.sin(theta * 6 + v * 4) * foldAmp;
      x += cosT * fold;
      z += sinT * fold;

      // Shoulder slope + crew neck scoop at top
      let y = yBase;
      if (v > 0.76) {
        const shoulderFactor = (v - 0.76) / 0.24;
        const absX = Math.abs(cosT);
        // Sloped shoulders downward toward armholes
        y -= absX * absX * shoulderFactor * (isOversized ? 0.095 : 0.08);
        // Front crew neck scoop (+Z) vs higher back neck (-Z)
        const centerFactor = Math.max(0, 1 - absX * 1.6);
        if (sinT > 0) {
          y -= centerFactor * sinT * shoulderFactor * 0.14;
        } else {
          y -= centerFactor * Math.abs(sinT) * shoulderFactor * 0.035;
        }
      }

      positions.push(x, y, z);
      uvs.push(u, v);
    }
  }

  for (let iy = 0; iy < heightSegs; iy++) {
    for (let ix = 0; ix < radialSegs; ix++) {
      const a = iy * (radialSegs + 1) + ix;
      const b = a + radialSegs + 1;
      const c = a + 1;
      const d = b + 1;
      indices.push(a, b, c);
      indices.push(c, b, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a single tapered tubular sleeve anchored cleanly into the torso shoulder.
 */
function buildSleeveGeometry(isOversized: boolean, side: 1 | -1): THREE.BufferGeometry {
  const length = isOversized ? 0.42 : 0.32;
  const rStart = isOversized ? 0.165 : 0.142;
  const rEnd = isOversized ? 0.145 : 0.115;

  const geo = new THREE.CylinderGeometry(rEnd, rStart, length, 32, 12, true);
  // Orient cylinder along +X / -X and tilt downward
  geo.translate(0, length / 2, 0);
  const angle = isOversized ? -1.16 : -1.04; // dropped shoulder vs structured
  geo.rotateZ(side * angle);

  const anchorX = side * (isOversized ? 0.44 : 0.39);
  const anchorY = isOversized ? 0.36 : 0.38;
  geo.translate(anchorX, anchorY, 0.0);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a curved front or back DTF print-zone patch sitting flush on the torso.
 */
function buildPrintZonePatch(
  side: "front" | "back",
  isOversized: boolean
): THREE.BufferGeometry {
  const segsX = 24;
  const segsY = 24;
  const halfW = isOversized ? 0.255 : 0.23;
  const yMin = -0.22;
  const yMax = 0.34;
  const baseDepth = isOversized ? 0.23 : 0.2;
  const signZ = side === "front" ? 1 : -1;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iy = 0; iy <= segsY; iy++) {
    const v = iy / segsY;
    const y = THREE.MathUtils.lerp(yMin, yMax, v);
    const normY = (y + 0.68) / (0.56 + 0.68);

    for (let ix = 0; ix <= segsX; ix++) {
      const u = ix / segsX;
      const x = THREE.MathUtils.lerp(-halfW, halfW, u);

      // Match approximate chest/back curvature + 0.011 proud offset
      const nx = x / (isOversized ? 0.56 : 0.48);
      const curveZ = Math.sqrt(Math.max(0.05, 1 - nx * nx * 0.72)) * baseDepth;
      const chestExtra =
        side === "front" && normY > 0.35 && normY < 0.85
          ? Math.sin(((normY - 0.35) / 0.5) * Math.PI) * 0.026
          : 0;
      const z = signZ * (curveZ + chestExtra + 0.012);

      positions.push(x, y, z);
      // Flip U on back so text/artwork reads left-to-right when viewing back
      uvs.push(side === "front" ? u : 1 - u, v);
    }
  }

  for (let iy = 0; iy < segsY; iy++) {
    for (let ix = 0; ix < segsX; ix++) {
      const a = iy * (segsX + 1) + ix;
      const b = a + segsX + 1;
      const c = a + 1;
      const d = b + 1;
      if (side === "front") {
        indices.push(a, c, b);
        indices.push(c, d, b);
      } else {
        indices.push(a, b, c);
        indices.push(c, b, d);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Renders a PrintSideConfig (artwork + text + optional studio guide)
 * onto an offscreen canvas for live Three.js CanvasTexture mapping.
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
    ctx.strokeStyle = isDark ? "rgba(200, 255, 0, 0.55)" : "rgba(10, 10, 12, 0.35)";
    ctx.lineWidth = 4;
    ctx.setLineDash([16, 12]);
    ctx.strokeRect(8, 8, W - 16, H - 16);
    ctx.restore();
  }

  if (!sideConfig || !sideHasPrintContent(sideConfig)) {
    return;
  }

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
        // Preserve aspect ratio inside requested box
        const imgAspect = img.naturalWidth > 0 && img.naturalHeight > 0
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
        // Ignore transient image load failure on 3D texture
      }
    }
  }

  if (text.enabled && text.text.trim().length > 0) {
    const pxSize = Math.max(24, Math.round((text.fontSizeCm / zoneHeightCm) * H));
    const cx = text.xPercent * W;
    const cy = text.yPercent * H;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate((text.rotationDeg * Math.PI) / 180);
    ctx.font = `${text.fontWeight} ${pxSize}px "${text.fontFamily}", sans-serif`;
    ctx.fillStyle = text.colorHex;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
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

  const weaveTex = createCottonWeaveTexture();
  const fabricMat = new THREE.MeshPhysicalMaterial({
    color: options.isDark ? new THREE.Color("#131317") : new THREE.Color("#F4F3EF"),
    roughness: options.isDark ? 0.85 : 0.88,
    metalness: 0.02,
    sheen: options.isDark ? 0.55 : 0.4,
    sheenRoughness: 0.68,
    sheenColor: options.isDark ? new THREE.Color("#3D404B") : new THREE.Color("#FFFFFF"),
    bumpMap: weaveTex,
    bumpScale: 0.0025,
    side: THREE.DoubleSide,
  });

  const chromeMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color("#D4D7DF"),
    metalness: 0.92,
    roughness: 0.2,
  });

  // 1. Torso
  const torsoGeo = buildTorsoGeometry(isOversized);
  const torsoMesh = new THREE.Mesh(torsoGeo, fabricMat);
  torsoMesh.castShadow = true;
  torsoMesh.receiveShadow = true;
  group.add(torsoMesh);

  // 2. Sleeves
  const leftGeo = buildSleeveGeometry(isOversized, -1);
  const rightGeo = buildSleeveGeometry(isOversized, 1);
  const leftSleeve = new THREE.Mesh(leftGeo, fabricMat);
  const rightSleeve = new THREE.Mesh(rightGeo, fabricMat);
  leftSleeve.castShadow = true;
  rightSleeve.castShadow = true;
  group.add(leftSleeve, rightSleeve);

  // 3. Collar rib
  const collarGeo = new THREE.TorusGeometry(isOversized ? 0.175 : 0.162, 0.022, 16, 48);
  collarGeo.rotateX(Math.PI / 2 + 0.18);
  const collarMesh = new THREE.Mesh(collarGeo, fabricMat);
  collarMesh.position.set(0, 0.525, 0.015);
  group.add(collarMesh);

  // 4. Subtle brushed-chrome studio neck tag inside back collar
  const tagGeo = new THREE.BoxGeometry(0.08, 0.032, 0.004);
  const tagMesh = new THREE.Mesh(tagGeo, chromeMat);
  tagMesh.position.set(0, 0.48, -0.092);
  group.add(tagMesh);

  // 5. Front & Back DTF Print Zone Decals
  const frontCanvas = document.createElement("canvas");
  frontCanvas.width = 768;
  frontCanvas.height = 960;
  const frontTexture = new THREE.CanvasTexture(frontCanvas);
  frontTexture.colorSpace = THREE.SRGBColorSpace;
  frontTexture.anisotropy = 4;

  const backCanvas = document.createElement("canvas");
  backCanvas.width = 768;
  backCanvas.height = 960;
  const backTexture = new THREE.CanvasTexture(backCanvas);
  backTexture.colorSpace = THREE.SRGBColorSpace;
  backTexture.anisotropy = 4;

  const frontMat = new THREE.MeshPhysicalMaterial({
    map: frontTexture,
    transparent: true,
    roughness: 0.42,
    clearcoat: 0.2,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });

  const backMat = new THREE.MeshPhysicalMaterial({
    map: backTexture,
    transparent: true,
    roughness: 0.42,
    clearcoat: 0.2,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });

  const frontPatchGeo = buildPrintZonePatch("front", isOversized);
  const backPatchGeo = buildPrintZonePatch("back", isOversized);
  const frontPatch = new THREE.Mesh(frontPatchGeo, frontMat);
  const backPatch = new THREE.Mesh(backPatchGeo, backMat);
  group.add(frontPatch, backPatch);

  const dispose = () => {
    torsoGeo.dispose();
    leftGeo.dispose();
    rightGeo.dispose();
    collarGeo.dispose();
    tagGeo.dispose();
    frontPatchGeo.dispose();
    backPatchGeo.dispose();
    weaveTex.dispose();
    frontTexture.dispose();
    backTexture.dispose();
    fabricMat.dispose();
    chromeMat.dispose();
    frontMat.dispose();
    backMat.dispose();
  };

  return {
    group,
    frontCanvas,
    backCanvas,
    frontTexture,
    backTexture,
    dispose,
  };
}
