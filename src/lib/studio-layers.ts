import {
  createDefaultCustomConfig,
  createDefaultSideConfig,
  type PrintSide,
  type PrintSideConfig,
  type StudioLayerItem,
  type TShirtCustomConfig,
} from "@/lib/types";

export function uid(prefix = "lyr"): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 9)}`;
}

/**
 * Extracts flat ordered StudioLayerItem[] from a TShirtCustomConfig
 * (preserving legacy single-artwork/text configs if no layers array is present).
 */
export function extractLayersFromConfig(cfg: TShirtCustomConfig): StudioLayerItem[] {
  const result: StudioLayerItem[] = [];
  for (const surf of ["front", "back", "leftSleeve", "rightSleeve"] as PrintSide[]) {
    const sc =
      surf === "front"
        ? cfg.front
        : surf === "back"
          ? cfg.back
          : surf === "leftSleeve"
            ? cfg.leftSleeve
            : cfg.rightSleeve;
    if (!sc) continue;

    if (sc.layers && sc.layers.length > 0) {
      result.push(...sc.layers);
      continue;
    }

    if (sc.artwork.sourceType !== "none") {
      result.push({
        id: `${surf}-primary-art`,
        name: sc.artwork.designTitle || sc.artwork.uploadFilename || `${surf} Artwork`,
        kind: sc.artwork.sourceType === "upload" ? "artwork" : "design",
        surface: surf,
        xPercent: sc.artwork.xPercent,
        yPercent: sc.artwork.yPercent,
        widthCm: sc.artwork.widthCm,
        heightCm: sc.artwork.heightCm,
        defaultWidthCm: sc.artwork.widthCm,
        defaultHeightCm: sc.artwork.heightCm,
        rotationDeg: sc.artwork.rotationDeg,
        visible: true,
        locked: false,
        src:
          sc.artwork.sourceType === "upload"
            ? sc.artwork.uploadPreviewUrl
            : sc.artwork.designPath,
        designSlug: sc.artwork.designSlug,
        uploadId: sc.artwork.uploadId,
        uploadFilename: sc.artwork.uploadFilename,
        nativeWidthPx: sc.artwork.nativeWidthPx,
        nativeHeightPx: sc.artwork.nativeHeightPx,
        hasAlpha: sc.artwork.hasAlpha,
        avgLuminance: sc.artwork.avgLuminance,
      });
    }

    if (sc.text.enabled && sc.text.text.trim()) {
      result.push({
        id: `${surf}-primary-text`,
        name: `Text: ${sc.text.text.trim().slice(0, 16)}`,
        kind: "text",
        surface: surf,
        xPercent: sc.text.xPercent,
        yPercent: sc.text.yPercent,
        widthCm: 18,
        heightCm: sc.text.fontSizeCm * 1.4,
        defaultWidthCm: 18,
        defaultHeightCm: sc.text.fontSizeCm * 1.4,
        rotationDeg: sc.text.rotationDeg,
        visible: true,
        locked: false,
        text: sc.text.text,
        fontFamily: sc.text.fontFamily,
        fontWeight: sc.text.fontWeight,
        thickness: sc.text.thickness ?? 2,
        colorHex: sc.text.colorHex,
        fontSizeCm: sc.text.fontSizeCm,
      });
    }
  }
  return result;
}

/**
 * Syncs multi-layer array back into TShirtCustomConfig so both legacy backend
 * endpoints/DTF exporters AND multi-layer Studio persist cleanly.
 */
export function buildConfigFromLayers(
  base: TShirtCustomConfig,
  layers: StudioLayerItem[]
): TShirtCustomConfig {
  const buildSide = (surf: PrintSide): PrintSideConfig => {
    const sideCfg = createDefaultSideConfig();
    const surfLayers = layers.filter((l) => l.surface === surf);
    sideCfg.layers = surfLayers;

    const visibleArt = surfLayers.find(
      (l) => l.visible && l.kind !== "text" && l.src
    );
    if (visibleArt) {
      sideCfg.artwork = {
        sourceType: visibleArt.uploadId ? "upload" : "library",
        designSlug: visibleArt.designSlug ?? (visibleArt.uploadId ? null : visibleArt.id),
        designTitle: visibleArt.uploadId ? null : visibleArt.name,
        designPath: visibleArt.uploadId ? null : (visibleArt.src ?? null),
        uploadId: visibleArt.uploadId ?? null,
        uploadPreviewUrl: visibleArt.uploadId ? (visibleArt.src ?? null) : null,
        uploadFilename: visibleArt.uploadFilename ?? null,
        nativeWidthPx: visibleArt.nativeWidthPx ?? null,
        nativeHeightPx: visibleArt.nativeHeightPx ?? null,
        hasAlpha: visibleArt.hasAlpha ?? true,
        opaqueBoxSuspected: false,
        avgLuminance: visibleArt.avgLuminance ?? null,
        xPercent: visibleArt.xPercent,
        yPercent: visibleArt.yPercent,
        widthCm: visibleArt.widthCm,
        heightCm: visibleArt.heightCm,
        rotationDeg: visibleArt.rotationDeg,
      };
    }

    const visibleText = surfLayers.find((l) => l.visible && l.kind === "text" && l.text?.trim());
    if (visibleText) {
      sideCfg.text = {
        enabled: true,
        text: visibleText.text ?? "",
        fontFamily: visibleText.fontFamily ?? "Space Grotesk",
        fontWeight: visibleText.fontWeight ?? 700,
        thickness: visibleText.thickness ?? 2,
        colorHex: visibleText.colorHex ?? "#C8FF00",
        fontSizeCm: visibleText.fontSizeCm ?? 3.2,
        letterSpacingEm: 0.08,
        xPercent: visibleText.xPercent,
        yPercent: visibleText.yPercent,
        rotationDeg: visibleText.rotationDeg,
      };
    }

    return sideCfg;
  };

  const out = createDefaultCustomConfig();
  out.front = buildSide("front");
  out.back = buildSide("back");
  out.leftSleeve = buildSide("leftSleeve");
  out.rightSleeve = buildSide("rightSleeve");
  out.rightsDeclared = base.rightsDeclared;
  out.rightsDeclaredAt = base.rightsDeclaredAt;
  out.customerPrintNotes = base.customerPrintNotes;
  return out;
}

export const PRINT_SIDE_ORDER: PrintSide[] = [
  "front",
  "back",
  "leftSleeve",
  "rightSleeve",
];

export const PRINT_SIDE_JOB_LABEL: Record<
  PrintSide,
  "FRONT" | "BACK" | "LEFT_SLEEVE" | "RIGHT_SLEEVE"
> = {
  front: "FRONT",
  back: "BACK",
  leftSleeve: "LEFT_SLEEVE",
  rightSleeve: "RIGHT_SLEEVE",
};

export function getSideConfigByName(
  cfg: TShirtCustomConfig,
  side: PrintSide
): PrintSideConfig | undefined {
  if (side === "front") return cfg.front;
  if (side === "back") return cfg.back;
  if (side === "leftSleeve") return cfg.leftSleeve;
  return cfg.rightSleeve;
}

export function getAllConfiguredSides(
  cfg: TShirtCustomConfig
): Array<{ side: PrintSide; config: PrintSideConfig }> {
  const entries: Array<{ side: PrintSide; config: PrintSideConfig }> = [];
  for (const side of PRINT_SIDE_ORDER) {
    const config = getSideConfigByName(cfg, side);
    if (config) entries.push({ side, config });
  }
  return entries;
}

export function sideHasUploadedArtwork(side?: PrintSideConfig | null): boolean {
  if (!side) return false;
  if (side.layers && side.layers.length > 0) {
    return side.layers.some(
      (layer) =>
        layer.visible !== false &&
        layer.kind !== "text" &&
        (Boolean(layer.uploadId) || layer.kind === "artwork")
    );
  }
  return side.artwork.sourceType === "upload" || Boolean(side.artwork.uploadId);
}

export function hasAnyUploadedArtwork(cfg: TShirtCustomConfig): boolean {
  return getAllConfiguredSides(cfg).some(({ config }) =>
    sideHasUploadedArtwork(config)
  );
}

export function collectUploadedArtworkIds(
  cfg: TShirtCustomConfig,
  onlySide?: PrintSide
): string[] {
  const ids = new Set<string>();
  const targets = onlySide
    ? (() => {
        const c = getSideConfigByName(cfg, onlySide);
        return c ? [{ side: onlySide, config: c }] : [];
      })()
    : getAllConfiguredSides(cfg);

  for (const { config } of targets) {
    if (config.artwork.uploadId) ids.add(config.artwork.uploadId);
    for (const layer of config.layers ?? []) {
      if (layer.visible !== false && layer.uploadId) {
        ids.add(layer.uploadId);
      }
    }
  }
  return Array.from(ids);
}
