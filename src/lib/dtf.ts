import sharp from "sharp";
import path from "node:path";
import fs from "node:fs/promises";
import { CM_PER_INCH } from "@/lib/constants";
import { resolveFontThickness } from "@/lib/fonts";
import type {
  DpiAssessment,
  PrintSide,
  PrintSideConfig,
  SideQualityReport,
  StudioLayerItem,
} from "@/lib/types";
import { sanitizeSvgBuffer, savePrivateBuffer } from "@/lib/storage";

export interface DtfRollSettingsSnapshot {
  dtfRollWidthCm: number;
  rollSafeMarginCm: number;
  maxSinglePrintHeightCm: number;
  targetPrintDpi: number;
  minAcceptableDpi: number;
  recommendedDpi: number;
  mirrorOutputForFilm: boolean;
}

function getDefaultZoneSizeCm(side: PrintSide): { widthCm: number; heightCm: number } {
  if (side === "leftSleeve" || side === "rightSleeve") {
    return { widthCm: 12, heightCm: 12 };
  }
  return { widthCm: 28, heightCm: 36 };
}

function isSvgLayer(layer: StudioLayerItem): boolean {
  const filename = (layer.uploadFilename ?? "").toLowerCase();
  const src = (layer.src ?? "").toLowerCase();
  return (
    filename.endsWith(".svg") ||
    src.startsWith("data:image/svg+xml") ||
    src.includes(".svg")
  );
}

function estimateTextLayerBoxCm(
  layer: StudioLayerItem,
  zoneWidthCm: number
): { widthCm: number; heightCm: number } {
  const fontSizeCm = Math.max(0.8, layer.fontSizeCm ?? 3.2);
  const text = (layer.text ?? "").trim();
  const estW = Math.min(zoneWidthCm, Math.max(4, text.length * fontSizeCm * 0.58));
  const estH = Math.max(2.5, fontSizeCm * 1.4);
  return {
    widthCm: Math.max(estW, layer.widthCm || 0),
    heightCm: Math.max(estH, layer.heightCm || 0),
  };
}

function computeVisibleLayersBoundsCm(
  layers: StudioLayerItem[],
  zoneWidthCm: number,
  zoneHeightCm: number
): {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  widthCm: number;
  heightCm: number;
  centerX: number;
  centerY: number;
} | null {
  if (layers.length === 0) return null;

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const layer of layers) {
    const cx = layer.xPercent * zoneWidthCm;
    const cy = layer.yPercent * zoneHeightCm;
    const box =
      layer.kind === "text"
        ? estimateTextLayerBoxCm(layer, zoneWidthCm)
        : {
            widthCm: Math.max(0.5, layer.widthCm),
            heightCm: Math.max(0.5, layer.heightCm),
          };
    minX = Math.min(minX, cx - box.widthCm / 2);
    maxX = Math.max(maxX, cx + box.widthCm / 2);
    minY = Math.min(minY, cy - box.heightCm / 2);
    maxY = Math.max(maxY, cy + box.heightCm / 2);
  }

  const widthCm = Math.max(0, Number((maxX - minX).toFixed(2)));
  const heightCm = Math.max(0, Number((maxY - minY).toFixed(2)));
  return {
    minX,
    minY,
    maxX,
    maxY,
    widthCm,
    heightCm,
    centerX: (minX + maxX) / 2,
    centerY: (minY + maxY) / 2,
  };
}

export function computeEffectiveDpi(params: {
  nativeWidthPx: number | null;
  nativeHeightPx: number | null;
  physicalWidthCm: number;
  physicalHeightCm: number;
}): number {
  if (
    !params.nativeWidthPx ||
    !params.nativeHeightPx ||
    params.physicalWidthCm <= 0 ||
    params.physicalHeightCm <= 0
  ) {
    return 300;
  }
  const widthInches = params.physicalWidthCm / CM_PER_INCH;
  const heightInches = params.physicalHeightCm / CM_PER_INCH;
  const dpiX = params.nativeWidthPx / widthInches;
  const dpiY = params.nativeHeightPx / heightInches;
  return Math.round(Math.min(dpiX, dpiY));
}

export function classifyDpi(
  effectiveDpi: number,
  sourceType: PrintSideConfig["artwork"]["sourceType"],
  mimeType?: string,
  minAcceptableDpi = 150,
  recommendedDpi = 300
): DpiAssessment {
  if (sourceType === "library" || mimeType === "image/svg+xml") {
    return {
      effectiveDpi: recommendedDpi,
      status: "VECTOR",
      message: `Vector artwork — scales cleanly to ${recommendedDpi} DPI.`,
    };
  }
  if (effectiveDpi >= recommendedDpi) {
    return {
      effectiveDpi,
      status: "EXCELLENT",
      message: `Print Ready (${effectiveDpi} DPI — meets ${recommendedDpi} DPI target).`,
    };
  }
  if (effectiveDpi >= minAcceptableDpi) {
    return {
      effectiveDpi,
      status: "ACCEPTABLE",
      message: `Acceptable (${effectiveDpi} DPI). ${recommendedDpi}+ DPI recommended for crisp DTF edges.`,
    };
  }
  return {
    effectiveDpi,
    status: "LOW_RES_WARNING",
    message: `Low Resolution Warning (${effectiveDpi} DPI < ${minAcceptableDpi} DPI minimum). Reduce print size or upload higher-resolution artwork.`,
  };
}

export function evaluateContrastWarning(params: {
  garmentIsDark: boolean;
  artworkLuminance: number | null;
  textEnabled: boolean;
  textColorHex: string;
}): string | null {
  const warnings: string[] = [];

  if (params.artworkLuminance !== null) {
    if (params.garmentIsDark && params.artworkLuminance < 0.2) {
      warnings.push(
        "Artwork has very dark tones that may blend into a Black tee unless outlined or printed with white underbase."
      );
    } else if (!params.garmentIsDark && params.artworkLuminance > 0.85) {
      warnings.push(
        "Artwork is very light and may have low contrast against a White tee."
      );
    }
  }

  if (params.textEnabled) {
    const hex = params.textColorHex.replace("#", "");
    if (hex.length === 6) {
      const r = parseInt(hex.slice(0, 2), 16) / 255;
      const g = parseInt(hex.slice(2, 4), 16) / 255;
      const b = parseInt(hex.slice(4, 6), 16) / 255;
      const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      if (params.garmentIsDark && lum < 0.16) {
        warnings.push("Custom text color is very dark on a Black garment.");
      } else if (!params.garmentIsDark && lum > 0.88) {
        warnings.push("Custom text color is very light on a White garment.");
      }
    }
  }

  return warnings.length > 0 ? warnings.join(" ") : null;
}

export function evaluateSideQuality(params: {
  side: PrintSide;
  config: PrintSideConfig;
  garmentIsDark: boolean;
  settings: DtfRollSettingsSnapshot;
}): SideQualityReport {
  const { config, settings } = params;
  const usableRollWidthCm = Math.max(
    5,
    settings.dtfRollWidthCm - settings.rollSafeMarginCm * 2
  );

  // Multi-layer evaluation when layers[] is populated
  if (config.layers && config.layers.length > 0) {
    const visibleLayers = config.layers.filter((l) => l.visible !== false);
    const activeLayers = visibleLayers.filter(
      (l) => l.kind !== "text" || Boolean(l.text?.trim())
    );
    const artLayers = activeLayers.filter((l) => l.kind !== "text");
    const uploadLayers = artLayers.filter(
      (l) => Boolean(l.uploadId) || l.kind === "artwork"
    );
    const rasterUploadLayers = uploadLayers.filter((l) => !isSvgLayer(l));
    const textLayers = activeLayers.filter(
      (l) => l.kind === "text" && Boolean(l.text?.trim())
    );

    const hasContent = activeLayers.length > 0;
    const zone = getDefaultZoneSizeCm(params.side);
    const bounds = computeVisibleLayersBoundsCm(activeLayers, zone.widthCm, zone.heightCm);
    const physicalWidthCm = bounds?.widthCm ?? 0;
    const physicalHeightCm = bounds?.heightCm ?? 0;

    let dpi: DpiAssessment;
    if (rasterUploadLayers.length > 0) {
      let minEffectiveDpi = Infinity;
      for (const layer of rasterUploadLayers) {
        const layerDpi = computeEffectiveDpi({
          nativeWidthPx: layer.nativeWidthPx ?? null,
          nativeHeightPx: layer.nativeHeightPx ?? null,
          physicalWidthCm: layer.widthCm,
          physicalHeightCm: layer.heightCm,
        });
        if (layerDpi < minEffectiveDpi) minEffectiveDpi = layerDpi;
      }
      dpi = classifyDpi(
        Number.isFinite(minEffectiveDpi) ? minEffectiveDpi : settings.recommendedDpi,
        "upload",
        undefined,
        settings.minAcceptableDpi,
        settings.recommendedDpi
      );
    } else if (artLayers.length > 0) {
      dpi = classifyDpi(
        settings.recommendedDpi,
        "library",
        "image/svg+xml",
        settings.minAcceptableDpi,
        settings.recommendedDpi
      );
    } else {
      dpi = classifyDpi(
        settings.recommendedDpi,
        "none",
        undefined,
        settings.minAcceptableDpi,
        settings.recommendedDpi
      );
    }

    let transparencyWarning: string | null = null;
    if (rasterUploadLayers.some((l) => l.hasAlpha === false)) {
      transparencyWarning =
        "One or more uploaded layers have no transparent background (solid background will be printed unless removed in production review).";
    } else if (
      rasterUploadLayers.length > 0 &&
      config.artwork.sourceType === "upload" &&
      config.artwork.opaqueBoxSuspected
    ) {
      transparencyWarning =
        "Artwork edges appear mostly opaque despite alpha channel — verify no unintended background box remains.";
    }

    const contrastWarnings = new Set<string>();
    for (const layer of artLayers) {
      if (typeof layer.avgLuminance === "number") {
        const w = evaluateContrastWarning({
          garmentIsDark: params.garmentIsDark,
          artworkLuminance: layer.avgLuminance,
          textEnabled: false,
          textColorHex: "#FFFFFF",
        });
        if (w) contrastWarnings.add(w);
      }
    }
    for (const layer of textLayers) {
      const w = evaluateContrastWarning({
        garmentIsDark: params.garmentIsDark,
        artworkLuminance: null,
        textEnabled: true,
        textColorHex: layer.colorHex || "#C8FF00",
      });
      if (w) contrastWarnings.add(w);
    }
    const contrastWarning =
      contrastWarnings.size > 0 ? Array.from(contrastWarnings).join(" ") : null;

    let rollWidthWarning: string | null = null;
    if (physicalWidthCm > usableRollWidthCm) {
      rollWidthWarning = `Print width (${physicalWidthCm.toFixed(1)} cm) exceeds usable DTF roll width (${usableRollWidthCm.toFixed(1)} cm).`;
    } else if (physicalHeightCm > settings.maxSinglePrintHeightCm) {
      rollWidthWarning = `Print height (${physicalHeightCm.toFixed(1)} cm) exceeds single platen limit (${settings.maxSinglePrintHeightCm.toFixed(1)} cm).`;
    }

    return {
      side: params.side,
      hasContent,
      dpi,
      transparencyWarning,
      contrastWarning,
      rollWidthWarning,
      physicalWidthCm,
      physicalHeightCm,
    };
  }

  // Legacy single artwork + text fallback
  const hasArtwork = config.artwork.sourceType !== "none";
  const hasText = config.text.enabled && config.text.text.trim().length > 0;
  const hasContent = hasArtwork || hasText;

  const physicalWidthCm = hasArtwork
    ? config.artwork.widthCm
    : hasText
      ? Math.min(26, Math.max(8, config.text.text.trim().length * config.text.fontSizeCm * 0.58))
      : 0;
  const physicalHeightCm = hasArtwork
    ? config.artwork.heightCm
    : hasText
      ? Math.max(3, config.text.fontSizeCm * 1.4)
      : 0;

  const effectiveDpi = hasArtwork
    ? config.artwork.sourceType === "library"
      ? settings.recommendedDpi
      : computeEffectiveDpi({
          nativeWidthPx: config.artwork.nativeWidthPx,
          nativeHeightPx: config.artwork.nativeHeightPx,
          physicalWidthCm: config.artwork.widthCm,
          physicalHeightCm: config.artwork.heightCm,
        })
    : settings.recommendedDpi;

  const dpi = classifyDpi(
    effectiveDpi,
    config.artwork.sourceType,
    config.artwork.sourceType === "library" ? "image/svg+xml" : undefined,
    settings.minAcceptableDpi,
    settings.recommendedDpi
  );

  let transparencyWarning: string | null = null;
  if (config.artwork.sourceType === "upload") {
    if (!config.artwork.hasAlpha) {
      transparencyWarning =
        "Uploaded file has no transparent background (solid background will be printed unless removed in production review).";
    } else if (config.artwork.opaqueBoxSuspected) {
      transparencyWarning =
        "Artwork edges appear mostly opaque despite alpha channel — verify no unintended background box remains.";
    }
  }

  const contrastWarning = hasContent
    ? evaluateContrastWarning({
        garmentIsDark: params.garmentIsDark,
        artworkLuminance: hasArtwork ? config.artwork.avgLuminance : null,
        textEnabled: hasText,
        textColorHex: config.text.colorHex,
      })
    : null;

  let rollWidthWarning: string | null = null;
  if (physicalWidthCm > usableRollWidthCm) {
    rollWidthWarning = `Print width (${physicalWidthCm.toFixed(1)} cm) exceeds usable DTF roll width (${usableRollWidthCm.toFixed(1)} cm).`;
  } else if (physicalHeightCm > settings.maxSinglePrintHeightCm) {
    rollWidthWarning = `Print height (${physicalHeightCm.toFixed(1)} cm) exceeds single platen limit (${settings.maxSinglePrintHeightCm.toFixed(1)} cm).`;
  }

  return {
    side: params.side,
    hasContent,
    dpi,
    transparencyWarning,
    contrastWarning,
    rollWidthWarning,
    physicalWidthCm,
    physicalHeightCm,
  };
}

export async function inspectUploadedImageBuffer(
  buffer: Buffer,
  format: "png" | "jpeg" | "webp" | "svg"
): Promise<{
  pixelWidth: number;
  pixelHeight: number;
  hasAlpha: boolean;
  opaqueBoxSuspected: boolean;
  avgLuminance: number;
}> {
  if (format === "svg") {
    return {
      pixelWidth: 2400,
      pixelHeight: 2400,
      hasAlpha: true,
      opaqueBoxSuspected: false,
      avgLuminance: 0.5,
    };
  }

  const image = sharp(buffer, { limitInputPixels: 250000000 });
  const metadata = await image.metadata();
  const width = metadata.width ?? 1000;
  const height = metadata.height ?? 1000;
  const hasAlpha = Boolean(metadata.hasAlpha);

  // Sample down to max 64x64 RGBA for fast luminance & edge-opacity checks
  const { data, info } = await image
    .clone()
    .resize(64, 64, { fit: "inside" })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  let lumSum = 0;
  let visibleCount = 0;
  let edgeCount = 0;
  let opaqueEdgeCount = 0;

  for (let y = 0; y < info.height; y++) {
    for (let x = 0; x < info.width; x++) {
      const idx = (y * info.width + x) * 4;
      const r = data[idx] / 255;
      const g = data[idx + 1] / 255;
      const b = data[idx + 2] / 255;
      const a = data[idx + 3];

      const isEdge =
        x === 0 || y === 0 || x === info.width - 1 || y === info.height - 1;
      if (isEdge) {
        edgeCount++;
        if (a > 240) opaqueEdgeCount++;
      }
      if (a > 24) {
        lumSum += 0.2126 * r + 0.7152 * g + 0.0722 * b;
        visibleCount++;
      }
    }
  }

  const opaqueEdgeRatio = edgeCount > 0 ? opaqueEdgeCount / edgeCount : 0;
  const opaqueBoxSuspected = !hasAlpha || opaqueEdgeRatio > 0.92;
  const avgLuminance =
    visibleCount > 0 ? Number((lumSum / visibleCount).toFixed(3)) : 0.5;

  return {
    pixelWidth: width,
    pixelHeight: height,
    hasAlpha,
    opaqueBoxSuspected,
    avgLuminance,
  };
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function looksLikeSvg(buf: Buffer): boolean {
  const head = buf.subarray(0, 512).toString("utf8").trimStart().toLowerCase();
  return head.startsWith("<svg") || (head.startsWith("<?xml") && head.includes("<svg"));
}

function lookupUploadBuffer(
  uploadId: string | null | undefined,
  uploadBuffersById?: Record<string, Buffer> | Map<string, Buffer>,
  fallbackBuffer?: Buffer | null
): Buffer | null {
  if (!uploadId) return null;
  if (uploadBuffersById instanceof Map) {
    if (uploadBuffersById.has(uploadId)) return uploadBuffersById.get(uploadId) ?? null;
    if (uploadBuffersById.size > 0) return null;
  } else if (uploadBuffersById) {
    if (uploadId in uploadBuffersById) return uploadBuffersById[uploadId] ?? null;
    if (Object.keys(uploadBuffersById).length > 0) return null;
  }
  return fallbackBuffer ?? null;
}

async function resolveLayerImageBuffer(
  layer: StudioLayerItem,
  uploadBuffersById?: Record<string, Buffer> | Map<string, Buffer>,
  fallbackBuffer?: Buffer | null
): Promise<{ buffer: Buffer; isSvg: boolean } | null> {
  if (layer.uploadId) {
    const buf = lookupUploadBuffer(layer.uploadId, uploadBuffersById, fallbackBuffer);
    if (buf) {
      const svg = isSvgLayer(layer) || looksLikeSvg(buf);
      return { buffer: svg ? sanitizeSvgBuffer(buf) : buf, isSvg: svg };
    }
  }

  const src = (layer.src ?? "").trim();
  if (!src) return null;

  if (src.startsWith("data:")) {
    const commaIdx = src.indexOf(",");
    if (commaIdx === -1) return null;
    const header = src.slice(5, commaIdx).toLowerCase();
    const payload = src.slice(commaIdx + 1);

    if (header.startsWith("image/svg+xml")) {
      const raw = header.includes(";base64")
        ? Buffer.from(payload, "base64")
        : Buffer.from(decodeURIComponent(payload), "utf8");
      return { buffer: sanitizeSvgBuffer(raw), isSvg: true };
    }

    if (
      header.startsWith("image/png;base64") ||
      header.startsWith("image/jpeg;base64") ||
      header.startsWith("image/jpg;base64") ||
      header.startsWith("image/webp;base64")
    ) {
      return { buffer: Buffer.from(payload, "base64"), isSvg: false };
    }
    return null;
  }

  // Confined local public/ path only (reject protocol-relative or external URLs)
  if (src.startsWith("/") && !src.startsWith("//")) {
    const publicRoot = path.resolve(process.cwd(), "public");
    const rel = src.split("?")[0].replace(/^\/+/, "");
    const resolved = path.resolve(publicRoot, rel);
    if (resolved.startsWith(publicRoot + path.sep)) {
      try {
        const buf = await fs.readFile(resolved);
        const svg = rel.toLowerCase().endsWith(".svg") || looksLikeSvg(buf);
        return { buffer: svg ? sanitizeSvgBuffer(buf) : buf, isSvg: svg };
      } catch {
        return null;
      }
    }
  }

  return null;
}

async function clipOverlayToCanvas(params: {
  data: Buffer;
  width: number;
  height: number;
  centerX: number;
  centerY: number;
  canvasWidth: number;
  canvasHeight: number;
}): Promise<sharp.OverlayOptions | null> {
  const { data, width, height, centerX, centerY, canvasWidth, canvasHeight } = params;
  const rawLeft = Math.round(centerX - width / 2);
  const rawTop = Math.round(centerY - height / 2);

  const visibleLeft = Math.max(0, rawLeft);
  const visibleTop = Math.max(0, rawTop);
  const visibleRight = Math.min(canvasWidth, rawLeft + width);
  const visibleBottom = Math.min(canvasHeight, rawTop + height);

  const visibleW = visibleRight - visibleLeft;
  const visibleH = visibleBottom - visibleTop;
  if (visibleW <= 0 || visibleH <= 0) return null;

  if (visibleW === width && visibleH === height) {
    return { input: data, left: visibleLeft, top: visibleTop };
  }

  const cropped = await sharp(data)
    .extract({
      left: visibleLeft - rawLeft,
      top: visibleTop - rawTop,
      width: visibleW,
      height: visibleH,
    })
    .png()
    .toBuffer();

  return { input: cropped, left: visibleLeft, top: visibleTop };
}

function buildTextSvg(params: {
  text: string;
  fontFamily: string;
  thickness?: number;
  colorHex: string;
  fontSizeCm: number;
  letterSpacingEm?: number;
  rotationDeg: number;
  flipX?: boolean;
  flipY?: boolean;
  targetDpi: number;
  minWidthPx: number;
}): Buffer {
  const trimmed = params.text.trim();
  const fontPx = Math.max(16, Math.round((params.fontSizeCm / CM_PER_INCH) * params.targetDpi));
  const resolved = resolveFontThickness(params.fontFamily, params.thickness ?? 2);
  const letterSpacingPx = (params.letterSpacingEm ?? 0.08) * fontPx;
  const estWidthPx = Math.max(
    params.minWidthPx,
    Math.ceil(trimmed.length * (fontPx * 0.72 + Math.max(0, letterSpacingPx)) + fontPx * 2)
  );
  const estHeightPx = Math.ceil(fontPx * 2.2);

  const angleRad = (Math.abs(params.rotationDeg) * Math.PI) / 180;
  const rotW = Math.ceil(estWidthPx * Math.cos(angleRad) + estHeightPx * Math.sin(angleRad));
  const rotH = Math.ceil(estWidthPx * Math.sin(angleRad) + estHeightPx * Math.cos(angleRad));
  const svgW = Math.max(64, rotW);
  const svgH = Math.max(64, rotH);

  const sx = params.flipX ? -1 : 1;
  const sy = params.flipY ? -1 : 1;
  const strokeAttrs =
    resolved.fauxStrokeRatio > 0
      ? ` stroke="${escapeXml(params.colorHex)}" stroke-width="${(resolved.fauxStrokeRatio * fontPx).toFixed(2)}" paint-order="stroke fill" stroke-linejoin="round"`
      : "";

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${svgW}" height="${svgH}">
    <g transform="translate(${svgW / 2} ${svgH / 2}) rotate(${params.rotationDeg}) scale(${sx} ${sy})">
      <text
        x="0"
        y="0"
        dominant-baseline="central"
        text-anchor="middle"
        font-family="${escapeXml(params.fontFamily)}, Arial, sans-serif"
        font-weight="${resolved.fontWeight}"
        font-size="${fontPx}"
        fill="${escapeXml(params.colorHex)}"
        letter-spacing="${letterSpacingPx.toFixed(1)}"${strokeAttrs}
      >${escapeXml(trimmed)}</text>
    </g>
  </svg>`;
  return Buffer.from(svg, "utf8");
}

/**
 * Generates an exact physical-dimension transparent RGBA PNG ready for DTF RIP software.
 * Target pixel size = (physicalWidthCm / 2.54 * targetDpi) x (physicalHeightCm / 2.54 * targetDpi).
 */
export async function generateDtfProductionPng(params: {
  side?: PrintSide;
  sideConfig: PrintSideConfig;
  physicalWidthCm: number;
  physicalHeightCm: number;
  zoneWidthCm?: number;
  zoneHeightCm?: number;
  targetDpi: number;
  mirrorOutputForFilm: boolean;
  uploadBuffer?: Buffer | null;
  uploadBuffersById?: Record<string, Buffer> | Map<string, Buffer>;
}): Promise<{ filename: string; pixelWidth: number; pixelHeight: number }> {
  const safeW = Math.max(4, params.physicalWidthCm);
  const safeH = Math.max(4, params.physicalHeightCm);
  const pxPerCm = params.targetDpi / CM_PER_INCH;
  const pixelWidth = Math.max(200, Math.round(safeW * pxPerCm));
  const pixelHeight = Math.max(200, Math.round(safeH * pxPerCm));

  const defaultZone = getDefaultZoneSizeCm(params.side ?? "front");
  const zoneW = params.zoneWidthCm ?? defaultZone.widthCm;
  const zoneH = params.zoneHeightCm ?? defaultZone.heightCm;

  const composites: sharp.OverlayOptions[] = [];
  const { artwork, text, layers } = params.sideConfig;

  if (layers && layers.length > 0) {
    const visibleLayers = layers.filter(
      (l) => l.visible !== false && (l.kind !== "text" || Boolean(l.text?.trim()))
    );
    const bounds = computeVisibleLayersBoundsCm(visibleLayers, zoneW, zoneH);
    const bboxCenterX = bounds?.centerX ?? zoneW / 2;
    const bboxCenterY = bounds?.centerY ?? zoneH / 2;

    // Composite strictly in array z-order (bottom layer first, top layer last)
    for (const layer of visibleLayers) {
      const layerCenterX = pixelWidth / 2 + (layer.xPercent * zoneW - bboxCenterX) * pxPerCm;
      const layerCenterY = pixelHeight / 2 + (layer.yPercent * zoneH - bboxCenterY) * pxPerCm;

      if (layer.kind === "text") {
        const textSvg = buildTextSvg({
          text: layer.text ?? "",
          fontFamily: layer.fontFamily || "Space Grotesk",
          thickness: layer.thickness ?? 2,
          colorHex: layer.colorHex || "#C8FF00",
          fontSizeCm: Math.max(0.8, layer.fontSizeCm ?? 3.2),
          letterSpacingEm: text.letterSpacingEm ?? 0.08,
          rotationDeg: layer.rotationDeg || 0,
          flipX: Boolean(layer.flipX),
          flipY: Boolean(layer.flipY),
          targetDpi: params.targetDpi,
          minWidthPx: Math.round(Math.max(1, layer.widthCm) * pxPerCm),
        });
        const { data, info } = await sharp(textSvg)
          .ensureAlpha()
          .png()
          .toBuffer({ resolveWithObject: true });

        const overlay = await clipOverlayToCanvas({
          data,
          width: info.width,
          height: info.height,
          centerX: layerCenterX,
          centerY: layerCenterY,
          canvasWidth: pixelWidth,
          canvasHeight: pixelHeight,
        });
        if (overlay) composites.push(overlay);
        continue;
      }

      const resolvedSrc = await resolveLayerImageBuffer(
        layer,
        params.uploadBuffersById,
        params.uploadBuffer
      );
      if (!resolvedSrc) continue;

      let workingBuf = resolvedSrc.buffer;
      if (layer.crop) {
        const cropX = Math.max(0, Math.min(0.95, layer.crop.x));
        const cropY = Math.max(0, Math.min(0.95, layer.crop.y));
        const cropW = Math.max(0.05, Math.min(1 - cropX, layer.crop.w));
        const cropH = Math.max(0.05, Math.min(1 - cropY, layer.crop.h));
        const isCropped =
          cropX > 0.001 || cropY > 0.001 || cropW < 0.999 || cropH < 0.999;

        if (isCropped) {
          const rasterized = await sharp(workingBuf, {
            density: resolvedSrc.isSvg ? params.targetDpi : undefined,
          })
            .ensureAlpha()
            .png()
            .toBuffer({ resolveWithObject: true });

          const extractLeft = Math.max(
            0,
            Math.min(rasterized.info.width - 1, Math.round(cropX * rasterized.info.width))
          );
          const extractTop = Math.max(
            0,
            Math.min(rasterized.info.height - 1, Math.round(cropY * rasterized.info.height))
          );
          const extractWidth = Math.max(
            1,
            Math.min(rasterized.info.width - extractLeft, Math.round(cropW * rasterized.info.width))
          );
          const extractHeight = Math.max(
            1,
            Math.min(rasterized.info.height - extractTop, Math.round(cropH * rasterized.info.height))
          );

          workingBuf = await sharp(rasterized.data)
            .extract({
              left: extractLeft,
              top: extractTop,
              width: extractWidth,
              height: extractHeight,
            })
            .png()
            .toBuffer();
        }
      }

      const artTargetW = Math.max(8, Math.round(layer.widthCm * pxPerCm));
      const artTargetH = Math.max(8, Math.round(layer.heightCm * pxPerCm));

      let artLayer = sharp(workingBuf, {
        density: resolvedSrc.isSvg ? params.targetDpi : undefined,
      })
        .ensureAlpha()
        .resize(artTargetW, artTargetH, {
          fit: "contain",
          background: { r: 0, g: 0, b: 0, alpha: 0 },
        });

      if (layer.flipX) {
        artLayer = artLayer.flop();
      }
      if (layer.flipY) {
        artLayer = artLayer.flip();
      }
      if (Math.abs(layer.rotationDeg) > 0.1) {
        artLayer = artLayer.rotate(layer.rotationDeg, {
          background: { r: 0, g: 0, b: 0, alpha: 0 },
        });
      }

      const { data, info } = await artLayer.png().toBuffer({ resolveWithObject: true });
      const overlay = await clipOverlayToCanvas({
        data,
        width: info.width,
        height: info.height,
        centerX: layerCenterX,
        centerY: layerCenterY,
        canvasWidth: pixelWidth,
        canvasHeight: pixelHeight,
      });
      if (overlay) composites.push(overlay);
    }
  } else {
    // Legacy single artwork + text fallback
    if (artwork.sourceType !== "none") {
      let artSourceBuffer: Buffer | null =
        lookupUploadBuffer(artwork.uploadId, params.uploadBuffersById, params.uploadBuffer) ??
        params.uploadBuffer ??
        null;
      let artIsSvg = artSourceBuffer ? looksLikeSvg(artSourceBuffer) : false;

      if (!artSourceBuffer && artwork.sourceType === "library" && artwork.designPath) {
        const publicRoot = path.resolve(process.cwd(), "public");
        const publicPath = path.resolve(
          publicRoot,
          artwork.designPath.replace(/^\/+/, "")
        );
        if (publicPath.startsWith(publicRoot + path.sep)) {
          artSourceBuffer = await fs.readFile(publicPath);
          artIsSvg =
            artwork.designPath.toLowerCase().endsWith(".svg") ||
            looksLikeSvg(artSourceBuffer);
        }
      }

      if (artSourceBuffer) {
        const safeArtBuf = artIsSvg ? sanitizeSvgBuffer(artSourceBuffer) : artSourceBuffer;
        const artTargetW = Math.max(64, Math.round(artwork.widthCm * pxPerCm));
        const artTargetH = Math.max(64, Math.round(artwork.heightCm * pxPerCm));
        let artLayer = sharp(safeArtBuf, { density: params.targetDpi })
          .ensureAlpha()
          .resize(artTargetW, artTargetH, {
            fit: "contain",
            background: { r: 0, g: 0, b: 0, alpha: 0 },
          });
        if (Math.abs(artwork.rotationDeg) > 0.1) {
          artLayer = artLayer.rotate(artwork.rotationDeg, {
            background: { r: 0, g: 0, b: 0, alpha: 0 },
          });
        }
        const { data, info } = await artLayer.png().toBuffer({ resolveWithObject: true });
        const overlay = await clipOverlayToCanvas({
          data,
          width: info.width,
          height: info.height,
          centerX: pixelWidth / 2,
          centerY: pixelHeight / 2,
          canvasWidth: pixelWidth,
          canvasHeight: pixelHeight,
        });
        if (overlay) composites.push(overlay);
      }
    }

    if (text.enabled && text.text.trim().length > 0) {
      const textSvg = buildTextSvg({
        text: text.text,
        fontFamily: text.fontFamily,
        thickness: text.thickness ?? 2,
        colorHex: text.colorHex,
        fontSizeCm: text.fontSizeCm,
        letterSpacingEm: text.letterSpacingEm,
        rotationDeg: text.rotationDeg,
        targetDpi: params.targetDpi,
        minWidthPx: pixelWidth,
      });
      const { data, info } = await sharp(textSvg)
        .ensureAlpha()
        .png()
        .toBuffer({ resolveWithObject: true });
      const centerY =
        artwork.sourceType !== "none"
          ? pixelHeight - Math.round(info.height / 2)
          : pixelHeight / 2;
      const overlay = await clipOverlayToCanvas({
        data,
        width: info.width,
        height: info.height,
        centerX: pixelWidth / 2,
        centerY,
        canvasWidth: pixelWidth,
        canvasHeight: pixelHeight,
      });
      if (overlay) composites.push(overlay);
    }
  }

  let baseCanvas = sharp({
    create: {
      width: pixelWidth,
      height: pixelHeight,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    },
  });

  if (composites.length > 0) {
    baseCanvas = baseCanvas.composite(composites);
  }
  let outputCanvas = baseCanvas;
  if (params.mirrorOutputForFilm) {
    const compositedBuf = await baseCanvas.png().toBuffer();
    outputCanvas = sharp(compositedBuf).flop();
  }

  const outBuffer = await outputCanvas
    .withMetadata({ density: params.targetDpi })
    .png({ compressionLevel: 9 })
    .toBuffer();

  const saved = await savePrivateBuffer("production", "png", outBuffer);
  return { filename: saved.filename, pixelWidth, pixelHeight };
}

export interface GangSheetItemInput {
  id: string;
  label: string;
  widthCm: number;
  heightCm: number;
}

export interface GangSheetPlacement {
  id: string;
  label: string;
  xCm: number;
  yCm: number;
  widthCm: number;
  heightCm: number;
  rotated: boolean;
}

export interface GangSheetPlan {
  usableWidthCm: number;
  totalLengthCm: number;
  efficiencyPercent: number;
  placements: GangSheetPlacement[];
  unfitItems: string[];
}

/**
 * Shelf-packs approved DTF jobs onto a continuous roll of configurable width.
 */
export function planRollGangSheet(
  items: GangSheetItemInput[],
  rollWidthCm: number,
  rollMarginCm: number,
  gapCm = 1.0
): GangSheetPlan {
  const usableWidthCm = Math.max(1, Number((rollWidthCm - rollMarginCm * 2).toFixed(2)));
  const sorted = [...items].sort((a, b) => b.heightCm - a.heightCm);

  const placements: GangSheetPlacement[] = [];
  const unfitItems: string[] = [];

  let cursorX = 0;
  let cursorY = 0;
  let currentShelfHeight = 0;
  let placedArea = 0;

  for (const item of sorted) {
    let w = item.widthCm;
    let h = item.heightCm;
    let rotated = false;

    if (w > usableWidthCm && h <= usableWidthCm) {
      [w, h] = [h, w];
      rotated = true;
    }

    if (w > usableWidthCm) {
      unfitItems.push(item.label);
      continue;
    }

    if (cursorX > 0 && cursorX + w > usableWidthCm) {
      cursorX = 0;
      cursorY += currentShelfHeight + gapCm;
      currentShelfHeight = 0;
    }

    placements.push({
      id: item.id,
      label: item.label,
      xCm: Number((rollMarginCm + cursorX).toFixed(2)),
      yCm: Number(cursorY.toFixed(2)),
      widthCm: Number(w.toFixed(2)),
      heightCm: Number(h.toFixed(2)),
      rotated,
    });

    placedArea += w * h;
    cursorX += w + gapCm;
    currentShelfHeight = Math.max(currentShelfHeight, h);
  }

  const totalLengthCm = Number((cursorY + currentShelfHeight).toFixed(2));
  const rollArea = usableWidthCm * Math.max(1, totalLengthCm);
  const efficiencyPercent =
    placements.length > 0 ? Math.min(100, Math.round((placedArea / rollArea) * 100)) : 0;

  return {
    usableWidthCm,
    totalLengthCm,
    efficiencyPercent,
    placements,
    unfitItems,
  };
}
