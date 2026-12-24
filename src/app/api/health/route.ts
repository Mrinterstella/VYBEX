import { prisma } from "@/lib/db";
import { jsonOk, jsonError } from "@/lib/http";
import { logEvent } from "@/lib/logger";

export async function GET() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return jsonOk({ status: "healthy", timestamp: new Date().toISOString() });
  } catch (err) {
    logEvent("error", "health_check_failed", {
      message: err instanceof Error ? err.message : "unknown",
    });
    return jsonError("Database health check failed", 503);
  }
}
