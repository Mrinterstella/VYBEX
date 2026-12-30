import { NextRequest } from "next/server";
import { requireAdminSession } from "@/lib/auth";
import {
  createPurchaseOrder,
  listInventorySuppliers,
  listPurchaseOrders,
  receivePurchaseOrderDelivery,
  upsertInventorySupplier,
} from "@/lib/inventory-store";
import {
  inventoryPurchaseCreateSchema,
  inventoryPurchaseReceiveSchema,
  inventorySupplierSchema,
} from "@/lib/validators";
import { handleApiError, jsonError, jsonOk } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requireAdminSession(["SUPER_ADMIN", "ADMIN", "PRODUCTION_MANAGER"]);
    const [suppliers, purchaseOrders] = await Promise.all([
      listInventorySuppliers(),
      listPurchaseOrders(),
    ]);
    return jsonOk({ suppliers, purchaseOrders });
  } catch (err) {
    return handleApiError(err, "GET /api/admin/inventory/purchases");
  }
}

export async function POST(req: NextRequest) {
  try {
    const admin = await requireAdminSession(["SUPER_ADMIN", "ADMIN"]);
    const body = (await req.json()) as Record<string, unknown>;

    if (body?.kind === "supplier") {
      const parsed = inventorySupplierSchema.parse(body);
      const supplier = await upsertInventorySupplier({
        ...parsed,
        actorId: admin.sub,
        actorEmail: admin.email,
      });
      return jsonOk({ supplier }, parsed.id ? 200 : 201);
    }

    const parsed = inventoryPurchaseCreateSchema.parse(body);
    const purchaseOrder = await createPurchaseOrder({
      ...parsed,
      actorId: admin.sub,
      actorEmail: admin.email,
    });
    return jsonOk({ purchaseOrder }, 201);
  } catch (err) {
    if (err instanceof Error && err.message.includes("not found")) {
      return jsonError(err.message, 404);
    }
    return handleApiError(err, "POST /api/admin/inventory/purchases");
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const admin = await requireAdminSession(["SUPER_ADMIN", "ADMIN", "PRODUCTION_MANAGER"]);
    const body = await req.json();
    const parsed = inventoryPurchaseReceiveSchema.parse(body);
    const purchaseOrder = await receivePurchaseOrderDelivery({
      ...parsed,
      actorId: admin.sub,
      actorEmail: admin.email,
    });
    return jsonOk({ purchaseOrder });
  } catch (err) {
    if (err instanceof Error) {
      if (err.message.includes("not found")) return jsonError(err.message, 404);
      if (err.message.includes("cancelled")) return jsonError(err.message, 409);
    }
    return handleApiError(err, "PATCH /api/admin/inventory/purchases");
  }
}
