import sharp from "sharp";
import path from "node:path";
import fs from "node:fs/promises";
import { CM_PER_INCH } from "@/lib/constants";
import type {
  DpiAssessment,
  PrintSide,
  PrintSideConfig,
  SideQualityReport,
} from "@/lib/types";
import { savePrivateBuffer } from "@/lib/storage";

export interface DtfRollSettingsSnapshot {
  dtfRollWidthCm: number;
  rollSafeMarginCm: number;
  maxSinglePrintHeightCm: number;
  targetPrintDpi: number;
  minAcceptableDpi: number;
  recommendedDpi: number;
  mirrorOutputForFilm: boolean;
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

  const usableRollWidthCm = Math.max(
    5,
    settings.dtfRollWidthCm - settings.rollSafeMarginCm * 2
  );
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

/**
 * Generates an exact physical-dimension transparent RGBA PNG ready for DTF RIP software.
 * Target pixel size = (physicalWidthCm / 2.54 * targetDpi) x (physicalHeightCm / 2.54 * targetDpi).
 */
export async function generateDtfProductionPng(params: {
  sideConfig: PrintSideConfig;
  physicalWidthCm: number;
  physicalHeightCm: number;
  targetDpi: number;
  mirrorOutputForFilm: boolean;
  uploadBuffer?: Buffer | null;
}): Promise<{ filename: string; pixelWidth: number; pixelHeight: number }> {
  const safeW = Math.max(4, params.physicalWidthCm);
  const safeH = Math.max(4, params.physicalHeightCm);
  const pixelWidth = Math.max(200, Math.round((safeW / CM_PER_INCH) * params.targetDpi));
  const pixelHeight = Math.max(200, Math.round((safeH / CM_PER_INCH) * params.targetDpi));

  const composites: Array<{ input: Buffer; gravity: "center" | "south" }> = [];

  const { artwork, text } = params.sideConfig;

  if (artwork.sourceType !== "none") {
    let artSourceBuffer: Buffer | null = params.uploadBuffer ?? null;
    if (!artSourceBuffer && artwork.sourceType === "library" && artwork.designPath) {
      const publicPath = path.resolve(
        process.cwd(),
        "public",
        artwork.designPath.replace(/^\/+/, "")
      );
      if (publicPath.startsWith(path.resolve(process.cwd(), "public"))) {
        artSourceBuffer = await fs.readFile(publicPath);
      }
    }

    if (artSourceBuffer) {
      const artTargetW = Math.max(
        64,
        Math.round((artwork.widthCm / CM_PER_INCH) * params.targetDpi)
      );
      const artTargetH = Math.max(
        64,
        Math.round((artwork.heightCm / CM_PER_INCH) * params.targetDpi)
      );
      let artLayer = sharp(artSourceBuffer, { density: params.targetDpi })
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
      const artBuf = await artLayer.png().toBuffer();
      composites.push({ input: artBuf, gravity: "center" });
    }
  }

  if (text.enabled && text.text.trim().length > 0) {
    const fontPx = Math.max(28, Math.round((text.fontSizeCm / CM_PER_INCH) * params.targetDpi));
    const textHeightPx = Math.min(pixelHeight, Math.round(fontPx * 2.2));
    const textSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="${pixelWidth}" height="${textHeightPx}">
      <text
        x="50%"
        y="55%"
        dominant-baseline="middle"
        text-anchor="middle"
        font-family="${escapeXml(text.fontFamily)}, Arial, sans-serif"
        font-weight="${text.fontWeight}"
        font-size="${fontPx}"
        fill="${escapeXml(text.colorHex)}"
        letter-spacing="${(text.letterSpacingEm * fontPx).toFixed(1)}"
        transform="rotate(${text.rotationDeg} ${pixelWidth / 2} ${textHeightPx / 2})"
      >${escapeXml(text.text.trim())}</text>
    </svg>`;
    const textBuf = await sharp(Buffer.from(textSvg, "utf8")).png().toBuffer();
    composites.push({
      input: textBuf,
      gravity: artwork.sourceType !== "none" ? "south" : "center",
    });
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
  if (params.mirrorOutputForFilm) {
    baseCanvas = baseCanvas.flop();
  }

  const outBuffer = await baseCanvas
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
