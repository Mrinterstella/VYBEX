import crypto from "crypto";
import { cookies } from "next/headers";
import { prisma } from "@/lib/db";
import {
  CART_COOKIE_NAME,
  CUSTOMER_COOKIE_NAME,
  signCustomerJwt,
  verifyCustomerJwt,
  type CustomerSessionPayload,
} from "@/lib/jwt";

export function generateShareToken(): string {
  return crypto.randomBytes(12).toString("base64url");
}

export async function getCustomerSession(): Promise<CustomerSessionPayload | null> {
  const store = await cookies();
  const token = store.get(CUSTOMER_COOKIE_NAME)?.value;
  if (!token) return null;
  const payload = await verifyCustomerJwt(token);
  if (!payload) return null;
  const user = await prisma.customer.findUnique({
    where: { id: payload.sub },
    select: { id: true, email: true, name: true, active: true },
  });
  if (!user || !user.active) return null;
  return { sub: user.id, email: user.email, name: user.name };
}

export async function setCustomerSessionCookie(
  payload: CustomerSessionPayload
): Promise<void> {
  const jwt = await signCustomerJwt(payload);
  const store = await cookies();
  store.set(CUSTOMER_COOKIE_NAME, jwt, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
}

export async function clearCustomerSessionCookie(): Promise<void> {
  const store = await cookies();
  store.set(CUSTOMER_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

export async function getOrCreateGuestClosetToken(): Promise<string> {
  const store = await cookies();
  const existing = store.get(CART_COOKIE_NAME)?.value;
  if (existing) return existing;
  const token = crypto.randomBytes(24).toString("hex");
  store.set(CART_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  return token;
}

export async function readGuestClosetToken(): Promise<string | null> {
  const store = await cookies();
  return store.get(CART_COOKIE_NAME)?.value ?? null;
}

/**
 * Transfers guest draft/completed designs created in the current browser session
 * into the signed-in customer's permanent account so nothing is lost at login/signup.
 */
export async function mergeGuestClosetToCustomer(
  customerId: string
): Promise<number> {
  const guestToken = await readGuestClosetToken();
  if (!guestToken) return 0;
  const res = await prisma.savedDesign.updateMany({
    where: {
      guestToken,
      customerId: null,
    },
    data: {
      customerId,
      guestToken: null,
    },
  });
  return res.count;
}
