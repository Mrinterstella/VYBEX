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
