import { describe, expect, it } from "vitest";
import {
  hashPassword,
  signAdminJwt,
  verifyAdminJwt,
  verifyPassword,
} from "@/lib/auth";

describe("auth security primitives", () => {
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
});
