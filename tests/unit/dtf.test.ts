import { describe, expect, it } from "vitest";
import {
  classifyDpi,
  computeEffectiveDpi,
  evaluateSideQuality,
  planRollGangSheet,
} from "@/lib/dtf";
import { createDefaultSideConfig } from "@/lib/types";

describe("DTF calculations and roll gang-sheet planner", () => {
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
      settings: {
        dtfRollWidthCm: 58,
        rollSafeMarginCm: 1.5,
        maxSinglePrintHeightCm: 45,
        targetPrintDpi: 300,
        minAcceptableDpi: 150,
        recommendedDpi: 300,
        mirrorOutputForFilm: true,
      },
    });

    expect(report.hasContent).toBe(true);
    expect(report.dpi.status).toBe("LOW_RES_WARNING");
    expect(report.transparencyWarning).toBeTruthy();
    expect(report.contrastWarning).toBeTruthy();
    expect(report.rollWidthWarning).toContain("exceeds usable DTF roll width");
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
