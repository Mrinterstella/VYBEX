import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import {
  applyMovementDelta,
  buildPurchaseRef,
  buildReorderSuggestions,
  computeInventoryOverview,
  deriveStockStatus,
  inventoryItemsToCsv,
  type InventoryItem,
} from "@/lib/inventory";
import {
  checkBulkQuoteAvailability,
  createPurchaseOrder,
  getInventoryItemById,
  loadStudioMaterialTemplates,
  receivePurchaseOrderDelivery,
  recordStockMovement,
  releaseOrderInventoryOnCancel,
  upsertCustomInventoryItem,
} from "@/lib/inventory-store";

function readProjectFile(relPath: string): string {
  return fs.readFileSync(path.join(process.cwd(), relPath), "utf8");
}

describe("Phase 07 — Pure inventory lifecycle & calculations", () => {
  it("handles add, deduct, reserve, release, damaged, adjust, and reconcile safely", () => {
    const start = { physicalQty: 50, reservedQty: 0, damagedQty: 0 };

    const reserved = applyMovementDelta(start, "RESERVE", 20);
    expect(reserved.ok).toBe(true);
    if (reserved.ok) {
      expect(reserved.after).toEqual({ physicalQty: 50, reservedQty: 20, damagedQty: 0 });
    }

    const releaseTooMuch = applyMovementDelta(
      { physicalQty: 50, reservedQty: 20, damagedQty: 0 },
      "RELEASE",
      25
    );
    expect(releaseTooMuch.ok).toBe(false);

    const damaged = applyMovementDelta(
      { physicalQty: 50, reservedQty: 10, damagedQty: 0 },
      "DAMAGED",
      5
    );
    expect(damaged.ok).toBe(true);
    if (damaged.ok) {
      expect(damaged.after).toEqual({ physicalQty: 45, reservedQty: 10, damagedQty: 5 });
    }

    const negDeduct = applyMovementDelta(
      { physicalQty: 5, reservedQty: 0, damagedQty: 0 },
      "STOCK_DEDUCT",
      10
    );
    expect(negDeduct.ok).toBe(false);

    const negAdjust = applyMovementDelta(
      { physicalQty: 5, reservedQty: 0, damagedQty: 0 },
      "MANUAL_ADJUST",
      -8
    );
    expect(negAdjust.ok).toBe(false);

    const reconciled = applyMovementDelta(
      { physicalQty: 45, reservedQty: 20, damagedQty: 2 },
      "RECONCILE",
      12
    );
    expect(reconciled.ok).toBe(true);
    if (reconciled.ok) {
      expect(reconciled.after).toEqual({ physicalQty: 12, reservedQty: 12, damagedQty: 2 });
      expect(reconciled.appliedQuantity).toBe(-33);
    }
  });

  it("derives accurate stock statuses, overview valuation, and reorder suggestions", () => {
    expect(deriveStockStatus(0, 10, true)).toBe("OUT_OF_STOCK");
    expect(deriveStockStatus(8, 10, true)).toBe("LOW_STOCK");
    expect(deriveStockStatus(25, 10, true)).toBe("IN_STOCK");
    expect(deriveStockStatus(25, 10, false)).toBe("DISCONTINUED");

    const sample: InventoryItem[] = [
      {
        id: "a",
        sku: "SKU-A",
        name: "Black Oversized L",
        category: "FINISHED_PRODUCT",
        source: "VARIANT",
        productId: "p1",
        productName: "Tee",
        variantId: "v1",
        colorCode: "black",
        colorName: "BLACK",
        fitCode: "oversized",
        fitName: "Oversized",
        sizeCode: "L",
        unit: "pcs",
        physicalQty: 10,
        reservedQty: 2,
        availableQty: 8,
        committedQty: 2,
        damagedQty: 1,
        reorderThreshold: 15,
        reorderQty: 50,
        status: "LOW_STOCK",
        unitCostMinor: 35000,
        supplierId: null,
        supplierName: "Sample Mill",
        location: "Rack A",
        notes: "",
        active: true,
        updatedAt: new Date().toISOString(),
      },
      {
        id: "b",
        sku: "SKU-B",
        name: "White Regular M",
        category: "BLANK_GARMENT",
        source: "CUSTOM",
        productId: null,
        productName: null,
        variantId: null,
        colorCode: "white",
        colorName: "WHITE",
        fitCode: "regular",
        fitName: "Regular",
        sizeCode: "M",
        unit: "pcs",
        physicalQty: 0,
        reservedQty: 0,
        availableQty: 0,
        committedQty: 0,
        damagedQty: 0,
        reorderThreshold: 10,
        reorderQty: 40,
        status: "OUT_OF_STOCK",
        unitCostMinor: null,
        supplierId: null,
        supplierName: null,
        location: "Bin B",
        notes: "",
        active: true,
        updatedAt: new Date().toISOString(),
      },
    ];

    const overview = computeInventoryOverview(sample);
    expect(overview.totalItems).toBe(2);
    expect(overview.totalPhysicalUnits).toBe(10);
    expect(overview.totalAvailableUnits).toBe(8);
    expect(overview.totalReservedUnits).toBe(2);
    expect(overview.totalDamagedUnits).toBe(1);
    expect(overview.lowStockCount).toBe(1);
    expect(overview.outOfStockCount).toBe(1);
    expect(overview.valuedItemsCount).toBe(1);
    expect(overview.unvaluedItemsCount).toBe(1);
    expect(overview.valuationMinor).toBe(350000);

    const suggestions = buildReorderSuggestions(sample);
    expect(suggestions).toHaveLength(2);
    // Out-of-stock appears first
    expect(suggestions[0].sku).toBe("SKU-B");
    expect(suggestions[0].suggestedOrderQty).toBe(40);
    expect(suggestions[0].estimatedCostMinor).toBeNull();
    expect(suggestions[1].sku).toBe("SKU-A");
    expect(suggestions[1].suggestedOrderQty).toBe(50);

    expect(buildPurchaseRef(new Date("2026-12-30T10:00:00Z"), "xy99")).toBe(
      "PO-20261230-XY99"
    );
  });

  it("neutralizes spreadsheet formula characters in CSV export", () => {
    const csv = inventoryItemsToCsv([
      {
        id: "x",
        sku: "=CMD()",
        name: "+SUM(1,2)",
        category: "PACKAGING",
        source: "CUSTOM",
        productId: null,
        productName: null,
        variantId: null,
        colorCode: null,
        colorName: null,
        fitCode: null,
        fitName: null,
        sizeCode: null,
        unit: "pcs",
        physicalQty: 5,
        reservedQty: 0,
        availableQty: 5,
        committedQty: 0,
        damagedQty: 0,
        reorderThreshold: 2,
        reorderQty: 10,
        status: "IN_STOCK",
        unitCostMinor: null,
        supplierId: null,
        supplierName: null,
        location: "Bench",
        notes: "",
        active: true,
        updatedAt: new Date().toISOString(),
      },
    ]);
    expect(csv).toContain("'=CMD()");
    expect(csv).toContain("'+SUM(1,2)");
  });
});

describe("Phase 07 — Store concurrency, idempotency, PO receiving & bulk availability", () => {
  it("loads studio material templates at 0 qty without fabricating stock counts", async () => {
    const first = await loadStudioMaterialTemplates({
      actorId: "admin_1",
      actorEmail: "admin@test.local",
    });
    expect(first.added).toBeGreaterThan(0);

    const second = await loadStudioMaterialTemplates({
      actorId: "admin_1",
      actorEmail: "admin@test.local",
    });
    expect(second.added).toBe(0);
    expect(second.skipped).toBeGreaterThan(0);
  });

  it("enforces idempotency, serializes concurrent deductions, and receives partial POs", async () => {
    const sku = `TEST-MAT-${Date.now()}`;
    const created = await upsertCustomInventoryItem({
      sku,
      name: "Test DTF Film Roll",
      category: "PRODUCTION_MATERIAL",
      unit: "meters",
      initialQty: 30,
      reorderThreshold: 10,
      reorderQty: 50,
      unitCostMinor: 12000,
      supplierId: null,
      location: "Bay 1",
      notes: "",
      actorId: "admin_1",
      actorEmail: "admin@test.local",
    });
    expect(created.physicalQty).toBe(30);

    // Duplicate idempotency key deducts only once
    const firstMove = await recordStockMovement({
      itemId: created.id,
      type: "PRODUCTION_CONSUME",
      quantity: 5,
      reason: "Job batch A",
      idempotencyKey: `job-a:${created.id}`,
      actorId: "admin_1",
      actorEmail: "admin@test.local",
    });
    const dupMove = await recordStockMovement({
      itemId: created.id,
      type: "PRODUCTION_CONSUME",
      quantity: 5,
      reason: "Job batch A retry",
      idempotencyKey: `job-a:${created.id}`,
      actorId: "admin_1",
      actorEmail: "admin@test.local",
    });
    expect(firstMove.item.physicalQty).toBe(25);
    expect(dupMove.duplicate).toBe(true);
    expect(dupMove.item.physicalQty).toBe(25);

    // Two concurrent deductions of 15 from 25 -> exactly one succeeds, one fails cleanly
    const results = await Promise.allSettled([
      recordStockMovement({
        itemId: created.id,
        type: "PRODUCTION_CONSUME",
        quantity: 15,
        reason: "Concurrent job 1",
        actorId: "admin_1",
        actorEmail: "admin@test.local",
      }),
      recordStockMovement({
        itemId: created.id,
        type: "PRODUCTION_CONSUME",
        quantity: 15,
        reason: "Concurrent job 2",
        actorId: "admin_1",
        actorEmail: "admin@test.local",
      }),
    ]);
    const fulfilled = results.filter((r) => r.status === "fulfilled").length;
    const rejected = results.filter((r) => r.status === "rejected").length;
    expect(fulfilled).toBe(1);
    expect(rejected).toBe(1);

    const afterRace = await getInventoryItemById(created.id);
    expect(afterRace?.physicalQty).toBe(10);

    // Purchase order partial receiving + damaged on arrival
    const po = await createPurchaseOrder({
      supplierId: null,
      expectedDate: "2027-01-10",
      notes: "Test PO",
      lines: [{ itemId: created.id, expectedQty: 40, unitCostMinor: 11500 }],
      actorId: "admin_1",
      actorEmail: "admin@test.local",
    });
    expect(po.status).toBe("ORDERED");

    const partialPo = await receivePurchaseOrderDelivery({
      purchaseOrderId: po.id,
      receipts: [{ itemId: created.id, receivedQty: 20, damagedQty: 2 }],
      notes: "First carton",
      actorId: "admin_1",
      actorEmail: "admin@test.local",
    });
    expect(partialPo.status).toBe("PARTIAL");

    const afterPartial = await getInventoryItemById(created.id);
    expect(afterPartial?.physicalQty).toBe(30); // 10 + 20 good
    expect(afterPartial?.damagedQty).toBe(2);

    const finalPo = await receivePurchaseOrderDelivery({
      purchaseOrderId: po.id,
      receipts: [{ itemId: created.id, receivedQty: 18, damagedQty: 0 }],
      notes: "Balance carton",
      actorId: "admin_1",
      actorEmail: "admin@test.local",
    });
    expect(finalPo.status).toBe("RECEIVED");
  });

  it("restocks cancelled order variants idempotently without double-counting", async () => {
    const sku = "VYBEX-CUST-BLACK-REG-M";
    const before = await checkBulkQuoteAvailability(
      [{ color: "black", fit: "regular", size: "M", quantity: 10 }],
      "admin"
    );
    const initialAvail = before.lines[0]?.availableQty ?? 0;

    const fakeOrderId = `ord_test_${Date.now()}`;
    const firstCancel = await releaseOrderInventoryOnCancel({
      orderId: fakeOrderId,
      orderReference: "VYBEX-TEST-CANCEL",
      items: [{ sku, quantity: 3 }],
      actorId: "admin_1",
      actorEmail: "admin@test.local",
    });
    const secondCancel = await releaseOrderInventoryOnCancel({
      orderId: fakeOrderId,
      orderReference: "VYBEX-TEST-CANCEL",
      items: [{ sku, quantity: 3 }],
      actorId: "admin_1",
      actorEmail: "admin@test.local",
    });

    const after = await checkBulkQuoteAvailability(
      [{ color: "black", fit: "regular", size: "M", quantity: 10 }],
      "admin"
    );
    expect(firstCancel).toBe(3);
    expect(secondCancel).toBe(0);
    expect((after.lines[0]?.availableQty ?? 0) - initialAvail).toBe(3);
  });

  it("hides exact warehouse counts in public bulk availability checks", async () => {
    const pub = await checkBulkQuoteAvailability(
      [
        { color: "black", fit: "oversized", size: "L", quantity: 6 },
        { color: "white", fit: "regular", size: "M", quantity: 4 },
      ],
      "public"
    );
    expect(pub.lines.length).toBe(2);
    for (const line of pub.lines) {
      expect(line.availableQty).toBeUndefined();
    }

    const admin = await checkBulkQuoteAvailability(
      [{ color: "black", fit: "oversized", size: "L", quantity: 6 }],
      "admin"
    );
    expect(typeof admin.lines[0]?.availableQty).toBe("number");
  });
});

describe("Phase 07 — UI theme, navigation, and RBAC regression checks", () => {
  it("uses semantic vx-* tokens with zero hardcoded dark classes or #FF9FFC", () => {
    const page = readProjectFile("src/app/admin/inventory/page.tsx");
    const modals = readProjectFile("src/components/admin/inventory/InventoryModals.tsx");
    for (const src of [page, modals]) {
      expect(src).toContain("bg-vx-surface");
      expect(src).toContain("text-vx-heading");
      expect(src).not.toMatch(/bg-(black|zinc-900|neutral-900)/);
      expect(src.toLowerCase()).not.toContain("#ff9ffc");
    }
  });

  it("wires Inventory link into AdminChrome and guards movements & public availability routes", () => {
    const chrome = readProjectFile("src/app/admin/AdminChrome.tsx");
    expect(chrome).toContain("/admin/inventory");

    const movRoute = readProjectFile("src/app/api/admin/inventory/movements/route.ts");
    expect(movRoute).toContain('admin.role === "PRODUCTION_MANAGER"');

    const availRoute = readProjectFile("src/app/api/bulk-quotes/availability/route.ts");
    expect(availRoute).toContain('"public"');
    expect(availRoute).toContain("CUSTOM_BULK_MIN_SHIRTS");
  });
});
