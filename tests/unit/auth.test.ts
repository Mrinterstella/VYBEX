import { afterEach, describe, expect, it, vi } from "vitest";
import {
  hashPassword,
  signAdminJwt,
  verifyAdminJwt,
  verifyPassword,
} from "@/lib/auth";
import { signCustomerJwt, verifyCustomerJwt } from "@/lib/jwt";
import { getAuthSecret } from "@/lib/env";

describe("auth security primitives", () => {
  const originalEnv = process.env.NODE_ENV;
  const originalSecret = process.env.AUTH_SECRET;

  afterEach(() => {
    vi.unstubAllEnvs();
    if (originalSecret === undefined) {
      delete process.env.AUTH_SECRET;
    } else {
      process.env.AUTH_SECRET = originalSecret;
    }
    if (originalEnv !== undefined) {
      vi.stubEnv("NODE_ENV", originalEnv);
    }
  });

  it("hashes and verifies passwords with scrypt timing-safe comparison", async () => {
    const hash = await hashPassword("VybexStudio!2026");
    expect(hash.startsWith("scrypt:")).toBe(true);

    expect(await verifyPassword("VybexStudio!2026", hash)).toBe(true);
    expect(await verifyPassword("WrongPassword", hash)).toBe(false);
    expect(await verifyPassword("VybexStudio!2026", "invalid-format")).toBe(false);
  });

  it("signs and verifies admin JWT payloads and rejects tampered tokens", async () => {
    const token = await signAdminJwt({
      sub: "admin_1",
      email: "admin@vybex.example",
      name: "Studio Admin",
      role: "SUPER_ADMIN",
    });

    const verified = await verifyAdminJwt(token);
    expect(verified).toEqual({
      sub: "admin_1",
      email: "admin@vybex.example",
      name: "Studio Admin",
      role: "SUPER_ADMIN",
    });

    expect(await verifyAdminJwt(`${token}tampered`)).toBeNull();
    expect(await verifyAdminJwt("not.a.jwt")).toBeNull();
  });

  it("enforces audience/kind isolation between admin and customer JWTs", async () => {
    const adminToken = await signAdminJwt({
      sub: "admin_1",
      email: "admin@vybex.example",
      name: "Studio Admin",
      role: "ADMIN",
    });
    const customerToken = await signCustomerJwt({
      sub: "cust_1",
      email: "buyer@vybex.example",
      name: "Buyer One",
    });

    expect(await verifyCustomerJwt(adminToken)).toBeNull();
    expect(await verifyAdminJwt(customerToken)).toBeNull();

    const verifiedCustomer = await verifyCustomerJwt(customerToken);
    expect(verifiedCustomer).toEqual({
      sub: "cust_1",
      email: "buyer@vybex.example",
      name: "Buyer One",
    });
  });

  it("rejects invalid admin roles when signing", async () => {
    await expect(
      signAdminJwt({
        sub: "admin_x",
        email: "x@vybex.example",
        name: "Invalid",
        role: "OWNER" as "ADMIN",
      })
    ).rejects.toThrow();
  });

  it("throws in production when AUTH_SECRET is missing or weak", () => {
    vi.stubEnv("NODE_ENV", "production");
    delete process.env.AUTH_SECRET;
    expect(() => getAuthSecret()).toThrow(/AUTH_SECRET/i);

    process.env.AUTH_SECRET = "too-short";
    expect(() => getAuthSecret()).toThrow(/AUTH_SECRET/i);

    process.env.AUTH_SECRET = "REPLACE_WITH_LONG_SECRET_KEY_1234567890_ABCDEF";
    expect(() => getAuthSecret()).toThrow(/AUTH_SECRET/i);

    process.env.AUTH_SECRET = "a".repeat(48);
    expect(getAuthSecret().byteLength).toBeGreaterThanOrEqual(32);
  });
});
