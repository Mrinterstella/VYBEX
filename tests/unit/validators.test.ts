import { describe, expect, it } from "vitest";
import {
  addToCartSchema,
  createOrderSchema,
  enquirySchema,
  savedDesignUpsertSchema,
} from "@/lib/validators";
import { createDefaultCustomConfig } from "@/lib/types";
import { buildPresetCatalog50, renderPresetBackSvgBySlug, renderPresetSvgBySlug } from "@/lib/presetCatalog50";

describe("API Zod validators", () => {
  it("validates addToCart payload with TShirtCustomConfig and preserves text thickness", () => {
    const cfg = createDefaultCustomConfig();
    cfg.front.text.enabled = true;
    cfg.front.text.text = "VYBEX";
    cfg.front.text.thickness = 4;

    const valid = addToCartSchema.safeParse({
      productId: "prod_1",
      variantId: "var_1",
      quantity: 2,
      customConfig: cfg,
    });
    expect(valid.success).toBe(true);
    if (valid.success) {
      expect(valid.data.customConfig.front.text.thickness).toBe(4);
    }

    const badThickness = createDefaultCustomConfig();
    badThickness.front.text.thickness = 9;
    expect(
      addToCartSchema.safeParse({
        productId: "prod_1",
        variantId: "var_1",
        quantity: 1,
        customConfig: badThickness,
      }).success
    ).toBe(false);

    const invalidQty = addToCartSchema.safeParse({
      productId: "prod_1",
      variantId: "var_1",
      quantity: 0,
      customConfig: createDefaultCustomConfig(),
    });
    expect(invalidQty.success).toBe(false);
  });

  it("validates checkout createOrderSchema and rejects short/invalid inputs", () => {
    const ok = createOrderSchema.safeParse({
      customerName: "Aarav Mehta",
      customerPhone: "+91 9876543210",
      customerEmail: "aarav@example.com",
      shippingAddress: "42 Residency Road",
      city: "Bengaluru",
      state: "Karnataka",
      postalCode: "560025",
    });
    expect(ok.success).toBe(true);

    const bad = createOrderSchema.safeParse({
      customerName: "A",
      customerPhone: "123",
      shippingAddress: "ab",
      city: "B",
      state: "K",
      postalCode: "1",
    });
    expect(bad.success).toBe(false);
  });

  it("validates contact and bulk enquiry payloads", () => {
    const bulk = enquirySchema.safeParse({
      type: "BULK",
      name: "Studio Crew",
      email: "crew@example.com",
      phone: "9876543210",
      companyName: "Crew Collective",
      estimatedQty: 50,
      message: "Need 50 oversized black tees with front & back DTF print.",
    });
    expect(bulk.success).toBe(true);
  });

  it("accepts 3D editor rotationDeg values 0..359 and legacy -180..180 while rejecting out-of-range angles", () => {
    for (const deg of [-180, 0, 90, 180, 270, 359, 360]) {
      const cfg = createDefaultCustomConfig();
      cfg.front.artwork.rotationDeg = deg;
      cfg.front.text.rotationDeg = deg;
      cfg.front.layers = [
        {
          id: "lyr-rot",
          name: "Rotated",
          kind: "sticker",
          surface: "front",
          xPercent: 0.5,
          yPercent: 0.5,
          widthCm: 10,
          heightCm: 10,
          rotationDeg: deg,
          visible: true,
          locked: false,
        },
      ];
      expect(
        savedDesignUpsertSchema.safeParse({
          name: `Test ${deg}`,
          customConfig: cfg,
        }).success
      ).toBe(true);
      expect(
        addToCartSchema.safeParse({
          productId: "prod_1",
          variantId: "var_1",
          quantity: 1,
          customConfig: cfg,
        }).success
      ).toBe(true);
    }

    for (const badDeg of [-181, 361]) {
      const cfg = createDefaultCustomConfig();
      cfg.front.artwork.rotationDeg = badDeg;
      expect(
        addToCartSchema.safeParse({
          productId: "prod_1",
          variantId: "var_1",
          quantity: 1,
          customConfig: cfg,
        }).success
      ).toBe(false);
    }
  });

  it("generates coordinated back artwork for all 50 presets", () => {
    const presets = buildPresetCatalog50([], { useApiUrls: true });
    expect(presets).toHaveLength(50);
    for (const p of presets) {
      expect(p.filePath).toContain(`/api/presets/${p.slug}`);
      expect(p.backFilePath).toContain(`/api/presets/${p.slug}?side=back`);
      expect(renderPresetSvgBySlug(p.slug)).toContain("<svg");
      expect(renderPresetBackSvgBySlug(p.slug)).toContain("VBX-BACK-");
    }
  });
});
