/**
 * dtf-client.ts
 * Pure math and quality evaluation functions safe for browser/client bundles.
 * Zero Node.js or Sharp imports. Mirrors the logic in src/lib/dtf.ts using src/lib/types.ts.
 */

import { CM_PER_INCH } from "@/lib/constants";
import type {
  DpiAssessment,
  PrintSide,
  PrintSideConfig,
  SideQualityReport,
  StudioLayerItem,
} from "@/lib/types";

export interface DtfRollSettingsSnapshot {
  dtfRollWidthCm: number;
  rollSafeMarginCm: number;
  maxSinglePrintHeightCm: number;
  targetPrintDpi: number;
  minAcceptableDpi: number;
  recommendedDpi: number;
  mirrorOutputForFilm: boolean;
}

export const DEFAULT_DTF_SETTINGS: DtfRollSettingsSnapshot = {
  dtfRollWidthCm: 58,
  rollSafeMarginCm: 1.5,
  maxSinglePrintHeightCm: 45,
  targetPrintDpi: 300,
  minAcceptableDpi: 150,
  recommendedDpi: 300,
  mirrorOutputForFilm: true,
};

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
): { widthCm: number; heightCm: number } | null {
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

  return {
    widthCm: Math.max(0, Number((maxX - minX).toFixed(2))),
    heightCm: Math.max(0, Number((maxY - minY).toFixed(2))),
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

  // Multi-layer evaluation mirroring src/lib/dtf.ts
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
