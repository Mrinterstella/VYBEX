import { describe, expect, it } from "vitest";
import {
  addToCartSchema,
  createOrderSchema,
  enquirySchema,
} from "@/lib/validators";
import { createDefaultCustomConfig } from "@/lib/types";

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
});
