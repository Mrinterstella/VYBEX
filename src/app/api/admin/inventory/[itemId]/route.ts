import { NextRequest } from "next/server";
import { requireAdminSession } from "@/lib/auth";
import {
  getInventoryItemById,
  listInventorySuppliers,
  listPurchaseOrders,
  listStockMovements,
} from "@/lib/inventory-store";
import { handleApiError, jsonError, jsonOk } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ itemId: string }> }
) {
  try {
    await requireAdminSession(["SUPER_ADMIN", "ADMIN", "PRODUCTION_MANAGER"]);
    const { itemId } = await context.params;
    const item = await getInventoryItemById(itemId);
    if (!item) {
      return jsonError("Inventory item not found.", 404);
    }

    const [movements, suppliers, purchaseOrders] = await Promise.all([
      listStockMovements({ itemId, limit: 80 }),
      listInventorySuppliers(),
      listPurchaseOrders(),
    ]);

    const supplier = item.supplierId
      ? suppliers.find((s) => s.id === item.supplierId) ?? null
      : null;
    const relatedPurchaseOrders = purchaseOrders.filter((po) =>
      po.lines.some((line) => line.itemId === itemId)
    );

    return jsonOk({
      item,
      supplier,
      movements,
      relatedPurchaseOrders,
    });
  } catch (err) {
    return handleApiError(err, "GET /api/admin/inventory/[itemId]");
  }
}
