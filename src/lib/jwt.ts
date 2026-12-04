import { SignJWT, jwtVerify } from "jose";
import { getAuthSecret } from "@/lib/env";
import type { AdminRole } from "@/lib/constants";

export const ADMIN_COOKIE_NAME = "vybex_admin_session";
export const CUSTOMER_COOKIE_NAME = "vybex_customer_session";
export const CART_COOKIE_NAME = "vybex_cart_sid";

export interface AdminSessionPayload {
  sub: string;
  email: string;
  name: string;
  role: AdminRole;
}

export interface CustomerSessionPayload {
  sub: string;
  email: string;
  name: string;
}

export async function signCustomerJwt(payload: CustomerSessionPayload): Promise<string> {
  return new SignJWT({
    email: payload.email,
    name: payload.name,
    kind: "customer",
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.sub)
    .setIssuedAt()
    .setExpirationTime("30d")
    .sign(getAuthSecret());
}

export async function verifyCustomerJwt(
  token: string
): Promise<CustomerSessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getAuthSecret());
    if (
      payload.kind !== "customer" ||
      typeof payload.sub !== "string" ||
      typeof payload.email !== "string" ||
      typeof payload.name !== "string"
    ) {
      return null;
    }
    return {
      sub: payload.sub,
      email: payload.email,
      name: payload.name,
    };
  } catch {
    return null;
  }
}

export async function signAdminJwt(payload: AdminSessionPayload): Promise<string> {
  return new SignJWT({
    email: payload.email,
    name: payload.name,
    role: payload.role,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.sub)
    .setIssuedAt()
    .setExpirationTime("12h")
    .sign(getAuthSecret());
}

export async function verifyAdminJwt(
  token: string
): Promise<AdminSessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getAuthSecret());
    if (
      typeof payload.sub !== "string" ||
      typeof payload.email !== "string" ||
      typeof payload.name !== "string" ||
      typeof payload.role !== "string"
    ) {
      return null;
    }
    return {
      sub: payload.sub,
      email: payload.email,
      name: payload.name,
      role: payload.role as AdminRole,
    };
  } catch {
    return null;
  }
}
