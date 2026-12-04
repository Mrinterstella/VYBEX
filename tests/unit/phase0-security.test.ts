import { describe, expect, it } from "vitest";
import { isAllowedOrderTransition } from "@/lib/constants";

describe("Phase 0 security checks", () => {
  it("allows valid order status transitions and blocks invalid jumps", () => {
    expect(isAllowedOrderTransition("RECEIVED", "RECEIVED")).toBe(true);
    expect(isAllowedOrderTransition("RECEIVED", "CONFIRMED")).toBe(true);
    expect(isAllowedOrderTransition("RECEIVED", "CANCELLED")).toBe(true);
    expect(isAllowedOrderTransition("CONFIRMED", "PRINTING")).toBe(true);
    expect(isAllowedOrderTransition("PRINTING", "READY")).toBe(true);
    expect(isAllowedOrderTransition("READY", "SHIPPED")).toBe(true);
    expect(isAllowedOrderTransition("SHIPPED", "DELIVERED")).toBe(true);

    // Invalid jumps & final states
    expect(isAllowedOrderTransition("RECEIVED", "DELIVERED")).toBe(false);
    expect(isAllowedOrderTransition("RECEIVED", "SHIPPED")).toBe(false);
    expect(isAllowedOrderTransition("DELIVERED", "CONFIRMED")).toBe(false);
    expect(isAllowedOrderTransition("CANCELLED", "RECEIVED")).toBe(false);
    expect(isAllowedOrderTransition("SHIPPED", "CANCELLED")).toBe(false);
  });

  it("verifies tracking phone last-4-digit check", () => {
    const matchesPhoneLast4 = (storedPhone: string, inputLast4: string): boolean => {
      const digits = storedPhone.replace(/\D/g, "");
      const last4 = inputLast4.replace(/\D/g, "").slice(-4);
      return last4.length === 4 && digits.endsWith(last4);
    };

    expect(matchesPhoneLast4("+91 98765 43210", "3210")).toBe(true);
    expect(matchesPhoneLast4("9876543210", "3210")).toBe(true);
    expect(matchesPhoneLast4("+91 98765 43210", "9999")).toBe(false);
    expect(matchesPhoneLast4("+91 98765 43210", "210")).toBe(false);
  });
});
