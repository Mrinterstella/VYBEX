const globalForAuth = globalThis as unknown as {
  __vybexEphemeralAuthSecret?: Uint8Array;
};

export function isAuthSecretConfigured(): boolean {
  const secret = process.env.AUTH_SECRET?.trim() ?? "";
  return secret.length >= 32 && !secret.includes("REPLACE_WITH");
}

export function getAuthSecret(): Uint8Array {
  const secret = process.env.AUTH_SECRET?.trim() ?? "";
  if (secret.length >= 32 && !secret.includes("REPLACE_WITH")) {
    return new TextEncoder().encode(secret);
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "AUTH_SECRET environment variable must be configured with at least 32 random characters in production."
    );
  }
  // Edge- and Node-compatible ephemeral CSPRNG key for local dev/test sessions (never hardcoded).
  if (!globalForAuth.__vybexEphemeralAuthSecret) {
    const bytes = new Uint8Array(32);
    globalThis.crypto.getRandomValues(bytes);
    globalForAuth.__vybexEphemeralAuthSecret = bytes;
  }
  return globalForAuth.__vybexEphemeralAuthSecret;
}

export function getMaxUploadBytes(): number {
  const mb = Number(process.env.MAX_UPLOAD_MB ?? "25");
  if (!Number.isFinite(mb) || mb <= 0 || mb > 100) {
    return 25 * 1024 * 1024;
  }
  return Math.floor(mb * 1024 * 1024);
}

export function getSiteUrl(): string {
  return process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
}
