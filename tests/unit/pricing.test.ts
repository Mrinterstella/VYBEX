import { describe, expect, it } from "vitest";
import {
  buildWhatsAppEnquiryPayload,
  calculateShippingMinor,
  calculateUnitPriceMinor,
  formatMoney,
  sideHasPrintContent,
} from "@/lib/pricing";
import { createDefaultCustomConfig } from "@/lib/types";

describe("pricing helpers", () => {
  it("calculates unit price with fit/size deltas and dual-side fee", () => {
    const cfg = createDefaultCustomConfig();
    expect(sideHasPrintContent(cfg.front)).toBe(false);

    const blankPrice = calculateUnitPriceMinor({
      basePriceMinor: 99900,
      variantOverrideMinor: null,
      fitDeltaMinor: 15000,
      sizeDeltaMinor: 5000,
      dualSidePrintFeeMinor: 25000,
      customConfig: cfg,
    });
    expect(blankPrice).toBe(119900);

    // Enable both front and back print content
    cfg.front.artwork.sourceType = "library";
    cfg.front.artwork.designSlug = "vybex-monolith";
    cfg.back.text.enabled = true;
    cfg.back.text.text = "VYBEX";

    const dualPrice = calculateUnitPriceMinor({
      basePriceMinor: 99900,
      variantOverrideMinor: null,
      fitDeltaMinor: 15000,
      sizeDeltaMinor: 5000,
      dualSidePrintFeeMinor: 25000,
      customConfig: cfg,
    });
    expect(dualPrice).toBe(144900);
  });

  it("uses variant override when set and applies dual-side fee", () => {
    const cfg = createDefaultCustomConfig();
    cfg.front.text.enabled = true;
    cfg.front.text.text = "FRONT";
    cfg.back.text.enabled = true;
    cfg.back.text.text = "BACK";

    const price = calculateUnitPriceMinor({
      basePriceMinor: 99900,
      variantOverrideMinor: 89900,
      fitDeltaMinor: 20000,
      sizeDeltaMinor: 10000,
      dualSidePrintFeeMinor: 25000,
      customConfig: cfg,
    });
    expect(price).toBe(114900);
  });

  it("calculates shipping and free shipping threshold", () => {
    expect(
      calculateShippingMinor({
        subtotalMinor: 0,
        shippingFlatMinor: 9900,
        freeShippingThresholdMinor: 249900,
      })
    ).toBe(0);

    expect(
      calculateShippingMinor({
        subtotalMinor: 120000,
        shippingFlatMinor: 9900,
        freeShippingThresholdMinor: 249900,
      })
    ).toBe(9900);

    expect(
      calculateShippingMinor({
        subtotalMinor: 250000,
        shippingFlatMinor: 9900,
        freeShippingThresholdMinor: 249900,
      })
    ).toBe(0);
  });

  it("builds WhatsApp enquiry URL cleanly and flags unconfigured numbers", () => {
    const unconfigured = buildWhatsAppEnquiryPayload({
      reference: "VYBEX-20261201-ABCD",
      brandName: "VYBEX",
      whatsappNumber: "",
      currencySymbol: "₹",
      currencyCode: "INR",
      customerName: "Test Buyer",
      customerPhone: "9876543210",
      shippingAddress: "12 Street",
      city: "Bengaluru",
      state: "KA",
      postalCode: "560001",
      items: [
        {
          productName: "Heavy Tee",
          fitName: "Oversized",
          colorName: "Black",
          sizeCode: "L",
          quantity: 1,
          lineTotalMinor: 114900,
          frontSummary: "Library: Monolith",
          backSummary: "Blank",
        },
      ],
      subtotalMinor: 114900,
      shippingMinor: 9900,
      totalMinor: 124800,
    });
    expect(unconfigured.whatsappConfigured).toBe(false);
    expect(unconfigured.whatsappUrl).toBe("");
    expect(unconfigured.summaryText).toContain("VYBEX-20261201-ABCD");

    const configured = buildWhatsAppEnquiryPayload({
      reference: "VYBEX-20261201-ABCD",
      brandName: "VYBEX",
      whatsappNumber: "+91 98765-43210",
      currencySymbol: "₹",
      currencyCode: "INR",
      customerName: "Test Buyer",
      customerPhone: "9876543210",
      shippingAddress: "12 Street",
      city: "Bengaluru",
      state: "KA",
      postalCode: "560001",
      items: [],
      subtotalMinor: 0,
      shippingMinor: 0,
      totalMinor: 0,
    });
    expect(configured.whatsappConfigured).toBe(true);
    expect(configured.whatsappUrl.startsWith("https://wa.me/919876543210?text=")).toBe(
      true
    );
  });

  it("formats INR money cleanly", () => {
    const out = formatMoney(99900, "₹", "INR");
    expect(out).toContain("999");
  });
});
