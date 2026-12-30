import { NextRequest, NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/auth";
import { listStockMovements, recordStockMovement } from "@/lib/inventory-store";
import { movementsToCsv } from "@/lib/inventory";
import { inventoryMovementSchema } from "@/lib/validators";
import { handleApiError, jsonError, jsonOk } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    await requireAdminSession(["SUPER_ADMIN", "ADMIN", "PRODUCTION_MANAGER"]);
    const { searchParams } = new URL(req.url);
    const itemId = searchParams.get("itemId")?.trim() || undefined;
    const type = searchParams.get("type")?.trim() || "ALL";
    const format = searchParams.get("format");
    const limit = Math.min(500, Math.max(10, Number(searchParams.get("limit") ?? 120) || 120));

    const movements = await listStockMovements({ itemId, type, limit });

    if (format === "csv") {
      const csv = movementsToCsv(movements);
      return new NextResponse(csv, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": 'attachment; filename="vybex-stock-movements.csv"',
        },
      });
    }

    return jsonOk({ movements });
  } catch (err) {
    return handleApiError(err, "GET /api/admin/inventory/movements");
  }
}

export async function POST(req: NextRequest) {
  try {
    const admin = await requireAdminSession(["SUPER_ADMIN", "ADMIN", "PRODUCTION_MANAGER"]);
    const body = await req.json();
    const parsed = inventoryMovementSchema.parse(body);

    // Production managers may allocate/consume/flag damaged stock for production,
    // while full reconciliations or manual overrides stay restricted to Admin / Super Admin.
    if (
      admin.role === "PRODUCTION_MANAGER" &&
      !["PRODUCTION_ALLOCATE", "PRODUCTION_CONSUME", "DAMAGED", "STOCK_RECEIVED"].includes(
        parsed.type
      )
    ) {
      return jsonError(
        "Only Administrators can perform manual stock overrides, adjustments, or reconciliations.",
        403
      );
    }

    const result = await recordStockMovement({
      ...parsed,
      actorId: admin.sub,
      actorEmail: admin.email,
    });

    return jsonOk(result, result.duplicate ? 200 : 201);
  } catch (err) {
    if (err instanceof Error) {
      if (err.message.includes("not found")) return jsonError(err.message, 404);
      if (
        err.message.includes("Insufficient") ||
        err.message.includes("negative") ||
        err.message.includes("Cannot") ||
        err.message.includes("zero") ||
        err.message.includes("greater than zero")
      ) {
        return jsonError(err.message, 409);
      }
    }
    return handleApiError(err, "POST /api/admin/inventory/movements");
  }
}
