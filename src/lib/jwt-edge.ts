import { getAuthSecret } from "@/lib/env";
import { ADMIN_ROLES, type AdminRole } from "@/lib/constants";

export const ADMIN_COOKIE_NAME = "vybex_admin_session";

const JWT_ISSUER = "vybex";
const ADMIN_AUDIENCE = "vybex-admin";

export interface EdgeAdminSessionPayload {
  sub: string;
  email: string;
  name: string;
  role: AdminRole;
}

function base64UrlDecodeToBytes(input: string): Uint8Array<ArrayBuffer> {
  const normalized = input.replace(/-/g, "+").replace(/_/g, "/");
  const padLen = (4 - (normalized.length % 4)) % 4;
  const padded = normalized + "=".repeat(padLen);
  const binary = atob(padded);
  const bytes = new Uint8Array(new ArrayBuffer(binary.length));
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function decodeJsonPart(input: string): Record<string, unknown> | null {
  try {
    const bytes = base64UrlDecodeToBytes(input);
    const text = new TextDecoder().decode(bytes);
    const parsed: unknown = JSON.parse(text);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

/**
 * Edge-safe HS256 JWT verifier using native WebCrypto (crypto.subtle).
 * Avoids importing `jose` in Edge Middleware, eliminating CompressionStream /
 * DecompressionStream Edge Runtime warnings while keeping full HMAC-SHA256 verification.
 */
export async function verifyAdminJwtEdge(
  token: string
): Promise<EdgeAdminSessionPayload | null> {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    const [headerB64, payloadB64, sigB64] = parts;
    if (!headerB64 || !payloadB64 || !sigB64) return null;

    const header = decodeJsonPart(headerB64);
    if (!header || header.alg !== "HS256") return null;

    const secret = getAuthSecret();
    const keyBytes = new Uint8Array(new ArrayBuffer(secret.byteLength));
    keyBytes.set(secret);
    const key = await crypto.subtle.importKey(
      "raw",
      keyBytes,
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["verify"]
    );

    const encodedData = new TextEncoder().encode(`${headerB64}.${payloadB64}`);
    const dataBytes = new Uint8Array(new ArrayBuffer(encodedData.byteLength));
    dataBytes.set(encodedData);
    const sigBytes = base64UrlDecodeToBytes(sigB64);
    const isValid = await crypto.subtle.verify("HMAC", key, sigBytes, dataBytes);
    if (!isValid) return null;

    const payload = decodeJsonPart(payloadB64);
    if (!payload) return null;

    const nowSec = Math.floor(Date.now() / 1000);
    if (typeof payload.exp !== "number" || payload.exp <= nowSec) return null;
    if (typeof payload.nbf === "number" && payload.nbf > nowSec) return null;
    if (payload.iss !== JWT_ISSUER) return null;

    const aud = payload.aud;
    const audMatches =
      aud === ADMIN_AUDIENCE ||
      (Array.isArray(aud) && aud.includes(ADMIN_AUDIENCE));
    if (!audMatches) return null;

    if (
      payload.kind !== "admin" ||
      typeof payload.sub !== "string" ||
      typeof payload.email !== "string" ||
      typeof payload.name !== "string" ||
      typeof payload.role !== "string" ||
      !(ADMIN_ROLES as readonly string[]).includes(payload.role)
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
