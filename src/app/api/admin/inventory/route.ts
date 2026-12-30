import { NextRequest, NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/auth";
import {
  getInventoryDashboardSnapshot,
  loadStudioMaterialTemplates,
  updateInventoryItemMeta,
  upsertCustomInventoryItem,
} from "@/lib/inventory-store";
import { inventoryItemsToCsv } from "@/lib/inventory";
import {
  inventoryBulkMetaSchema,
  inventoryItemUpsertSchema,
  inventoryMetaUpdateSchema,
} from "@/lib/validators";
import { handleApiError, jsonError, jsonOk } from "@/lib/http";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    await requireAdminSession(["SUPER_ADMIN", "ADMIN", "PRODUCTION_MANAGER"]);
    const { searchParams } = new URL(req.url);
    const search = (searchParams.get("search") ?? "").trim().toLowerCase();
    const category = (searchParams.get("category") ?? "ALL").trim();
    const status = (searchParams.get("status") ?? "ALL").trim();
    const color = (searchParams.get("color") ?? "ALL").trim().toLowerCase();
    const size = (searchParams.get("size") ?? "ALL").trim().toUpperCase();
    const sortBy = (searchParams.get("sortBy") ?? "sku").trim();
    const sortDir = searchParams.get("sortDir") === "desc" ? -1 : 1;
    const format = searchParams.get("format");
    const page = Math.max(1, Number(searchParams.get("page") ?? 1) || 1);
    const pageSize = Math.min(100, Math.max(5, Number(searchParams.get("pageSize") ?? 25) || 25));

    const [snapshot, business] = await Promise.all([
      getInventoryDashboardSnapshot(),
      prisma.businessSetting.findUnique({ where: { id: "default" } }),
    ]);

    let filtered = snapshot.items;
    if (category !== "ALL") {
      filtered = filtered.filter((i) => i.category === category);
    }
    if (status !== "ALL") {
      filtered = filtered.filter((i) => i.status === status);
    }
    if (color !== "ALL") {
      filtered = filtered.filter((i) => (i.colorCode ?? "").toLowerCase() === color);
    }
    if (size !== "ALL") {
      filtered = filtered.filter((i) => (i.sizeCode ?? "").toUpperCase() === size);
    }
    if (search) {
      filtered = filtered.filter(
        (i) =>
          i.sku.toLowerCase().includes(search) ||
          i.name.toLowerCase().includes(search) ||
          (i.location ?? "").toLowerCase().includes(search) ||
          (i.supplierName ?? "").toLowerCase().includes(search)
      );
    }

    filtered = [...filtered].sort((a, b) => {
      switch (sortBy) {
        case "physicalQty":
          return (a.physicalQty - b.physicalQty) * sortDir;
        case "availableQty":
          return (a.availableQty - b.availableQty) * sortDir;
        case "reservedQty":
          return (a.reservedQty - b.reservedQty) * sortDir;
        case "status":
          return a.status.localeCompare(b.status) * sortDir;
        case "name":
          return a.name.localeCompare(b.name) * sortDir;
        case "updatedAt":
          return (new Date(a.updatedAt).getTime() - new Date(b.updatedAt).getTime()) * sortDir;
        default:
          return a.sku.localeCompare(b.sku) * sortDir;
      }
    });

    if (format === "csv") {
      const csv = inventoryItemsToCsv(filtered);
      return new NextResponse(csv, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": 'attachment; filename="vybex-inventory.csv"',
        },
      });
    }

    const totalFiltered = filtered.length;
    const totalPages = Math.max(1, Math.ceil(totalFiltered / pageSize));
    const safePage = Math.min(page, totalPages);
    const pagedItems = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

    return jsonOk({
      overview: snapshot.overview,
      items: pagedItems,
      totalFiltered,
      page: safePage,
      pageSize,
      totalPages,
      reorderSuggestions: snapshot.reorderSuggestions,
      suppliers: snapshot.suppliers,
      purchaseOrders: snapshot.purchaseOrders,
      recentMovements: snapshot.recentMovements,
      currencyCode: business?.currencyCode ?? "INR",
      currencySymbol: business?.currencySymbol ?? "₹",
    });
  } catch (err) {
    return handleApiError(err, "GET /api/admin/inventory");
  }
}

export async function POST(req: NextRequest) {
  try {
    const admin = await requireAdminSession(["SUPER_ADMIN", "ADMIN"]);
    const body = (await req.json()) as Record<string, unknown>;

    if (body?.action === "loadTemplates") {
      const result = await loadStudioMaterialTemplates({
        actorId: admin.sub,
        actorEmail: admin.email,
      });
      return jsonOk(result, 201);
    }

    const parsed = inventoryItemUpsertSchema.parse(body);
    const item = await upsertCustomInventoryItem({
      ...parsed,
      actorId: admin.sub,
      actorEmail: admin.email,
    });
    return jsonOk({ item }, parsed.id ? 200 : 201);
  } catch (err) {
    if (err instanceof Error && err.message.includes("already exists")) {
      return jsonError(err.message, 409);
    }
    return handleApiError(err, "POST /api/admin/inventory");
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const admin = await requireAdminSession(["SUPER_ADMIN", "ADMIN"]);
    const body = (await req.json()) as Record<string, unknown>;

    if (Array.isArray(body?.itemIds)) {
      const parsed = inventoryBulkMetaSchema.parse(body);
      let updatedCount = 0;
      for (const itemId of parsed.itemIds) {
        await updateInventoryItemMeta({
          itemId,
          ...(parsed.reorderThreshold !== undefined
            ? { reorderThreshold: parsed.reorderThreshold }
            : {}),
          ...(parsed.location !== undefined ? { location: parsed.location } : {}),
          ...(parsed.active !== undefined ? { active: parsed.active } : {}),
          actorId: admin.sub,
          actorEmail: admin.email,
        });
        updatedCount++;
      }
      return jsonOk({ updatedCount });
    }

    const parsed = inventoryMetaUpdateSchema.parse(body);
    const item = await updateInventoryItemMeta({
      ...parsed,
      actorId: admin.sub,
      actorEmail: admin.email,
    });
    return jsonOk({ item });
  } catch (err) {
    if (err instanceof Error && err.message.includes("not found")) {
      return jsonError(err.message, 404);
    }
    return handleApiError(err, "PATCH /api/admin/inventory");
  }
}
