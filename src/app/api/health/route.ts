import { prisma } from "@/lib/db";
import { jsonOk, jsonError } from "@/lib/http";

export async function GET() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return jsonOk({ status: "healthy", timestamp: new Date().toISOString() });
  } catch (err) {
    return jsonError(
      "Database health check failed",
      503,
      err instanceof Error ? err.message : undefined
    );
  }
}
