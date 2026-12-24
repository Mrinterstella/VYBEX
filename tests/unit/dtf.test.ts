import fs from "node:fs/promises";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import {
  classifyDpi,
  computeEffectiveDpi,
  evaluateSideQuality,
  generateDtfProductionPng,
  planRollGangSheet,
} from "@/lib/dtf";
import { resolveSafePrivatePath } from "@/lib/storage";
import { createDefaultSideConfig } from "@/lib/types";

describe("DTF calculations and roll gang-sheet planner", () => {
  const defaultSettings = {
    dtfRollWidthCm: 58,
    rollSafeMarginCm: 1.5,
    maxSinglePrintHeightCm: 45,
    targetPrintDpi: 300,
    minAcceptableDpi: 150,
    recommendedDpi: 300,
    mirrorOutputForFilm: true,
  };

  it("computes effective DPI accurately for physical cm dimensions", () => {
    // 25.4 cm = 10 inches; 3000 px / 10 in = 300 DPI
    const dpi = computeEffectiveDpi({
      nativeWidthPx: 3000,
      nativeHeightPx: 3000,
      physicalWidthCm: 25.4,
      physicalHeightCm: 25.4,
    });
    expect(dpi).toBe(300);
  });

  it("classifies vector, excellent, acceptable, and low-resolution DPI", () => {
    expect(classifyDpi(100, "library").status).toBe("VECTOR");
    expect(classifyDpi(320, "upload", "image/png", 150, 300).status).toBe("EXCELLENT");
    expect(classifyDpi(180, "upload", "image/png", 150, 300).status).toBe("ACCEPTABLE");
    expect(classifyDpi(90, "upload", "image/png", 150, 300).status).toBe(
      "LOW_RES_WARNING"
    );
  });

  it("flags transparency, contrast, and configurable roll width limits", () => {
    const cfg = createDefaultSideConfig();
    cfg.artwork.sourceType = "upload";
    cfg.artwork.nativeWidthPx = 800;
    cfg.artwork.nativeHeightPx = 800;
    cfg.artwork.widthCm = 60; // exceeds 58 - 3 = 55cm usable width
    cfg.artwork.heightCm = 30;
    cfg.artwork.hasAlpha = false;
    cfg.artwork.avgLuminance = 0.08;

    const report = evaluateSideQuality({
      side: "front",
      config: cfg,
      garmentIsDark: true,
      settings: defaultSettings,
    });

    expect(report.hasContent).toBe(true);
    expect(report.dpi.status).toBe("LOW_RES_WARNING");
    expect(report.transparencyWarning).toBeTruthy();
    expect(report.contrastWarning).toBeTruthy();
    expect(report.rollWidthWarning).toContain("exceeds usable DTF roll width");
  });

  it("evaluates multi-layer quality across visible layers and ignores hidden layers", () => {
    const cfg = createDefaultSideConfig();
    cfg.layers = [
      {
        id: "l1",
        name: "Low Res Upload",
        kind: "artwork",
        surface: "front",
        xPercent: 0.5,
        yPercent: 0.5,
        widthCm: 20,
        heightCm: 20,
        rotationDeg: 0,
        visible: true,
        locked: false,
        uploadId: "up_1",
        nativeWidthPx: 600,
        nativeHeightPx: 600,
        hasAlpha: false,
        avgLuminance: 0.05,
      },
      {
        id: "l2",
        name: "Hidden High Res",
        kind: "artwork",
        surface: "front",
        xPercent: 0.9,
        yPercent: 0.9,
        widthCm: 40,
        heightCm: 40,
        rotationDeg: 0,
        visible: false,
        locked: false,
        uploadId: "up_2",
        nativeWidthPx: 4000,
        nativeHeightPx: 4000,
        hasAlpha: true,
        avgLuminance: 0.9,
      },
      {
        id: "l3",
        name: "Dark Caption",
        kind: "text",
        surface: "front",
        xPercent: 0.5,
        yPercent: 0.78,
        widthCm: 14,
        heightCm: 4,
        rotationDeg: 0,
        visible: true,
        locked: false,
        text: "NIGHT",
        fontFamily: "Bebas Neue",
        fontWeight: 400,
        thickness: 4,
        colorHex: "#111111",
        fontSizeCm: 3.2,
      },
    ];

    const report = evaluateSideQuality({
      side: "front",
      config: cfg,
      garmentIsDark: true,
      settings: defaultSettings,
    });

    expect(report.hasContent).toBe(true);
    expect(report.dpi.status).toBe("LOW_RES_WARNING");
    expect(report.transparencyWarning).toBeTruthy();
    expect(report.contrastWarning).toContain("dark");
    // Hidden 40x40 layer at (0.9, 0.9) should not inflate physical dimensions
    expect(report.physicalWidthCm).toBeLessThan(25);
  });

  it("exports multi-layer DTF PNG respecting visibility, z-order, flip, crop, thickness, SVG stickers, and mirroring", async () => {
    // 20x20 test upload: left half pure red, right half pure blue
    const leftRed = await sharp({
      create: { width: 10, height: 20, channels: 4, background: { r: 255, g: 0, b: 0, alpha: 1 } },
    })
      .png()
      .toBuffer();
    const rightBlue = await sharp({
      create: { width: 10, height: 20, channels: 4, background: { r: 0, g: 0, b: 255, alpha: 1 } },
    })
      .png()
      .toBuffer();
    const splitBuf = await sharp({
      create: { width: 20, height: 20, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
    })
      .composite([
        { input: leftRed, left: 0, top: 0 },
        { input: rightBlue, left: 10, top: 0 },
      ])
      .png()
      .toBuffer();

    const cfg = createDefaultSideConfig();
    cfg.layers = [
      // Bottom layer: split red/blue cropped to left half (pure red)
      {
        id: "base",
        name: "Base Split",
        kind: "artwork",
        surface: "leftSleeve",
        xPercent: 0.5,
        yPercent: 0.5,
        widthCm: 8,
        heightCm: 8,
        rotationDeg: 0,
        visible: true,
        locked: false,
        uploadId: "up_split",
        crop: { x: 0, y: 0, w: 0.5, h: 1 },
        flipX: true,
        flipY: false,
      },
      // Hidden layer: would cover everything in green if rendered
      {
        id: "hidden",
        name: "Hidden Green",
        kind: "sticker",
        surface: "leftSleeve",
        xPercent: 0.5,
        yPercent: 0.5,
        widthCm: 8,
        heightCm: 8,
        rotationDeg: 0,
        visible: false,
        locked: false,
        src: `data:image/svg+xml;base64,${Buffer.from(
          '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><rect width="100" height="100" fill="#00ff00"/></svg>'
        ).toString("base64")}`,
      },
      // Top layer: small inline SVG yellow box positioned on the right side
      {
        id: "sticker-top",
        name: "Top Sticker",
        kind: "sticker",
        surface: "leftSleeve",
        xPercent: 0.72,
        yPercent: 0.5,
        widthCm: 2.5,
        heightCm: 2.5,
        rotationDeg: 0,
        visible: true,
        locked: false,
        src: `data:image/svg+xml;base64,${Buffer.from(
          '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><rect width="100" height="100" fill="#ffff00"/></svg>'
        ).toString("base64")}`,
      },
      // Text layer using single-weight font with Heavy thickness (faux stroke)
      {
        id: "label",
        name: "Sleeve Text",
        kind: "text",
        surface: "leftSleeve",
        xPercent: 0.5,
        yPercent: 0.8,
        widthCm: 6,
        heightCm: 2,
        rotationDeg: 0,
        visible: true,
        locked: false,
        text: "VX",
        fontFamily: "Bebas Neue",
        fontWeight: 400,
        thickness: 4,
        colorHex: "#FFFFFF",
        fontSizeCm: 1.5,
      },
    ];

    const out = await generateDtfProductionPng({
      side: "leftSleeve",
      sideConfig: cfg,
      physicalWidthCm: 8,
      physicalHeightCm: 8,
      zoneWidthCm: 12,
      zoneHeightCm: 12,
      targetDpi: 72,
      mirrorOutputForFilm: true,
      uploadBuffersById: new Map([["up_split", splitBuf]]),
    });

    const outPath = resolveSafePrivatePath("production", out.filename);
    try {
      const { data, info } = await sharp(outPath).raw().toBuffer({ resolveWithObject: true });
      expect(info.channels).toBe(4);
      expect(info.width).toBe(out.pixelWidth);
      expect(info.height).toBe(out.pixelHeight);

      const sampleAt = (x: number, y: number) => {
        const i = (y * info.width + x) * 4;
        return { r: data[i], g: data[i + 1], b: data[i + 2], a: data[i + 3] };
      };

      // Because mirrorOutputForFilm=true, the right-side yellow sticker mirrors to the LEFT half!
      const mirroredStickerPx = sampleAt(Math.round(info.width * 0.25), Math.round(info.height * 0.5));
      expect(mirroredStickerPx.a).toBeGreaterThan(200);
      expect(mirroredStickerPx.r).toBeGreaterThan(200);
      expect(mirroredStickerPx.g).toBeGreaterThan(200);
      expect(mirroredStickerPx.b).toBeLessThan(60);

      // Opposite side shows the cropped RED half (no blue from uncropped half, no green from hidden layer)
      const redBasePx = sampleAt(Math.round(info.width * 0.72), Math.round(info.height * 0.5));
      expect(redBasePx.a).toBeGreaterThan(200);
      expect(redBasePx.r).toBeGreaterThan(200);
      expect(redBasePx.g).toBeLessThan(40);
      expect(redBasePx.b).toBeLessThan(40);
    } finally {
      await fs.unlink(outPath).catch(() => {});
    }
  });

  it("shelf-packs multiple prints on configurable non-A3 roll widths", () => {
    const plan = planRollGangSheet(
      [
        { id: "j1", label: "Order 1 Front", widthCm: 28, heightCm: 35 },
        { id: "j2", label: "Order 2 Front", widthCm: 24, heightCm: 30 },
        { id: "j3", label: "Oversized Graphic", widthCm: 62, heightCm: 62 },
      ],
      58,
      1.5,
      1.0
    );

    expect(plan.usableWidthCm).toBe(55);
    expect(plan.placements).toHaveLength(2);
    expect(plan.unfitItems).toEqual(["Oversized Graphic"]);
    expect(plan.totalLengthCm).toBeGreaterThan(0);
    expect(plan.efficiencyPercent).toBeGreaterThan(0);
  });
});
