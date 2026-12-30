import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import {
  DEFAULT_BULK_VOLUME_TIERS,
  buildQuoteReference,
  calculateBulkQuote,
  estimateDtfRollMeters,
  normalizeBulkVolumeTiers,
  type BulkQuotePricingParams,
} from "@/lib/bulk-quote";
import { CUSTOM_BULK_MIN_SHIRTS } from "@/lib/constants";

const BASE_PRICING: BulkQuotePricingParams = {
  baseBlankPriceMinor: 100000, // ₹1,000
  oversizedDeltaMinor: 15000, // ₹150
  dualSidePrintFeeMinor: 25000, // ₹250
  shippingFlatMinor: 10000, // ₹100
  freeShippingThresholdMinor: 2000000, // ₹20,000
  currencyCode: "INR",
  currencySymbol: "₹",
  rollWidthCm: null,
  rollSafeMarginCm: 1.5,
  tiers: DEFAULT_BULK_VOLUME_TIERS,
  pricingIsPlaceholder: false,
};

function readProjectFile(relPath: string): string {
  return fs.readFileSync(path.join(process.cwd(), relPath), "utf8");
}

describe("Phase 06 — Smart Bulk Quote engine", () => {
  it("rejects fewer than 10 total shirts and accepts 10 mixed Black/White Regular/Oversized", () => {
    const nine = calculateBulkQuote(
      {
        lines: [
          { color: "black", fit: "regular", size: "M", quantity: 5 },
          { color: "white", fit: "oversized", size: "L", quantity: 4 },
        ],
        printSides: "FRONT_ONLY",
        productionMethod: "DTF_ROLL",
      },
      BASE_PRICING
    );
    expect(CUSTOM_BULK_MIN_SHIRTS).toBe(10);
    expect(nine.valid).toBe(false);
    expect(nine.totalShirts).toBe(9);
    expect(nine.discountPercent).toBe(0);
    expect(nine.validationError).toContain("10");

    const tenMixed = calculateBulkQuote(
      {
        lines: [
          { color: "black", fit: "regular", size: "S", quantity: 2 },
          { color: "black", fit: "oversized", size: "M", quantity: 3 },
          { color: "white", fit: "regular", size: "L", quantity: 2 },
          { color: "white", fit: "oversized", size: "XL", quantity: 3 },
        ],
        printSides: "FRONT_ONLY",
        productionMethod: "DTF_ROLL",
      },
      BASE_PRICING
    );
    expect(tenMixed.valid).toBe(true);
    expect(tenMixed.totalShirts).toBe(10);
    expect(tenMixed.colorSplit).toEqual({ black: 5, white: 5 });
    expect(tenMixed.fitSplit).toEqual({ regular: 4, oversized: 6 });
    expect(tenMixed.activeTier?.discountPercent).toBe(5);
    expect(tenMixed.discountMinor).toBeGreaterThan(0);
    expect(tenMixed.validationError).toBeNull();
  });

  it("applies exact volume discount tier boundaries", () => {
    const cases: Array<[number, number]> = [
      [10, 5],
      [24, 5],
      [25, 10],
      [49, 10],
      [50, 15],
      [99, 15],
      [100, 20],
      [249, 20],
      [250, 25],
    ];

    for (const [qty, expectedDiscount] of cases) {
      const result = calculateBulkQuote(
        {
          lines: [{ color: "black", fit: "regular", size: "L", quantity: qty }],
          printSides: "FRONT_ONLY",
          productionMethod: "DTF_ROLL",
        },
        BASE_PRICING
      );
      expect(result.valid).toBe(true);
      expect(result.discountPercent).toBe(expectedDiscount);
    }
  });

  it("calculates dual-side print fees, oversized surcharges, and method adjustments", () => {
    const dtf = calculateBulkQuote(
      {
        lines: [{ color: "black", fit: "oversized", size: "L", quantity: 10 }],
        printSides: "BOTH_SIDES",
        productionMethod: "DTF_ROLL",
      },
      BASE_PRICING
    );
    expect(dtf.blanksSubtotalMinor).toBe(1000000);
    expect(dtf.fitSurchargeMinor).toBe(150000);
    expect(dtf.printFeeSubtotalMinor).toBe(250000);
    expect(dtf.methodAdjustmentMinor).toBe(0);
    expect(dtf.grossSubtotalMinor).toBe(1400000);
    expect(dtf.discountMinor).toBe(70000); // 5% of 1400000
    expect(dtf.discountedSubtotalMinor).toBe(1330000);

    const embroidery = calculateBulkQuote(
      {
        lines: [{ color: "black", fit: "oversized", size: "L", quantity: 10 }],
        printSides: "BOTH_SIDES",
        productionMethod: "EMBROIDERY",
      },
      BASE_PRICING
    );
    expect(embroidery.methodAdjustmentMinor).toBe(85000);
    expect(embroidery.estimatedTotalMinor).toBeGreaterThan(dtf.estimatedTotalMinor);

    const screenPrint = calculateBulkQuote(
      {
        lines: [{ color: "black", fit: "regular", size: "L", quantity: 10 }],
        printSides: "FRONT_ONLY",
        productionMethod: "SCREEN_PRINT",
      },
      BASE_PRICING
    );
    expect(screenPrint.methodAdjustmentMinor).toBe(-30000);
  });

  it("never uses a silent 58 cm fallback when DTF roll width is unconfigured", () => {
    const unconfigured = estimateDtfRollMeters({
      totalShirts: 20,
      printSides: "BOTH_SIDES",
      productionMethod: "DTF_ROLL",
      frontWidthCm: 24,
      frontHeightCm: 30,
      backWidthCm: 26,
      backHeightCm: 34,
      rollWidthCm: null,
      rollSafeMarginCm: 1.5,
    });
    expect(unconfigured).toBeNull();

    const configured = estimateDtfRollMeters({
      totalShirts: 20,
      printSides: "BOTH_SIDES",
      productionMethod: "DTF_ROLL",
      frontWidthCm: 24,
      frontHeightCm: 30,
      backWidthCm: 26,
      backHeightCm: 34,
      rollWidthCm: 60,
      rollSafeMarginCm: 1.5,
    });
    expect(configured).not.toBeNull();
    expect(configured!).toBeGreaterThan(0);

    const breakdown = calculateBulkQuote(
      {
        lines: [{ color: "white", fit: "regular", size: "M", quantity: 15 }],
        printSides: "FRONT_ONLY",
        productionMethod: "DTF_ROLL",
      },
      { ...BASE_PRICING, rollWidthCm: null }
    );
    expect(breakdown.rollWidthConfigured).toBe(false);
    expect(breakdown.estimatedRollMeters).toBeNull();
  });

  it("normalizes invalid custom volume tiers safely", () => {
    const normalized = normalizeBulkVolumeTiers([
      { minQty: 5, maxQty: 9, discountPercent: 10, label: "Too Low" },
      { minQty: 30, maxQty: 20, discountPercent: 10, label: "Inverted" },
      { minQty: 20, maxQty: 49, discountPercent: 12, label: "Valid A" },
      { minQty: 10, maxQty: 19, discountPercent: 6, label: "Valid B" },
    ]);
    expect(normalized).toHaveLength(2);
    expect(normalized[0].minQty).toBe(10);
    expect(normalized[1].minQty).toBe(20);

    expect(normalizeBulkVolumeTiers([])).toEqual(DEFAULT_BULK_VOLUME_TIERS);
  });

  it("formats quote references with VBQ- prefix", () => {
    const ref = buildQuoteReference(new Date("2026-12-30T10:00:00Z"), "ab12");
    expect(ref).toBe("VBQ-20261230-AB12");
  });
});

describe("Phase 05 & 06 — UI, theme token, and security guards", () => {
  it("enforces CUSTOM_BULK_MIN_SHIRTS in EnquiryForm", () => {
    const src = readProjectFile("src/components/EnquiryForm.tsx");
    expect(src).toContain("CUSTOM_BULK_MIN_SHIRTS");
    expect(src).not.toContain('type === "BULK" ? "25"');
    expect(src).toContain("min={CUSTOM_BULK_MIN_SHIRTS}");
  });

  it("uses semantic vx-* tokens on admin/quotes with zero hardcoded dark classes or #FF9FFC", () => {
    const src = readProjectFile("src/app/admin/quotes/page.tsx");
    expect(src).toContain("bg-vx-surface");
    expect(src).toContain("text-vx-heading");
    expect(src).not.toMatch(/bg-(black|zinc-900|neutral-900)/);
    expect(src.toLowerCase()).not.toContain("#ff9ffc");
  });

  it("keeps #FF9FFC out of BulkQuoteCalculator and wires AnimatedThemeToggler into AdminChrome", () => {
    const calc = readProjectFile("src/components/bulk/BulkQuoteCalculator.tsx");
    expect(calc.toLowerCase()).not.toContain("#ff9ffc");

    const toggler = readProjectFile("src/components/ui/AnimatedThemeToggler.tsx");
    expect(toggler).toContain("useReducedMotion");
    expect(toggler).toContain("aria-label");
    expect(toggler).toContain("aria-pressed");

    const chrome = readProjectFile("src/app/admin/AdminChrome.tsx");
    expect(chrome).toContain("AnimatedThemeToggler");
    expect(chrome).toContain("/admin/quotes");
  });

  it("does not expose raw WhatsApp number on public bulk quote config route", () => {
    const src = readProjectFile("src/app/api/bulk-quotes/config/route.ts");
    expect(src).toContain("whatsappConfigured");
    expect(src).not.toMatch(/whatsappNumber\s*:/);
  });
});
