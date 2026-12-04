export function getAuthSecret(): Uint8Array {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.trim().length < 32 || secret.includes("REPLACE_WITH")) {
    if (process.env.NODE_ENV === "production") {
      throw new Error(
        "AUTH_SECRET environment variable must be configured with at least 32 characters in production."
      );
    }
    // Ephemeral fallback strictly for local non-production execution before .env is finalized
    return new TextEncoder().encode("vybex-dev-ephemeral-secret-change-in-env-32chars");
  }
  return new TextEncoder().encode(secret.trim());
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
