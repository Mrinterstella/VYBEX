import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import {
  biBulkQuotesToCsv,
  biFinancialToCsv,
  biOrdersSummaryToCsv,
  biProductsToCsv,
  computeBiReport,
  resolveBiDateRange,
  type BiOrderInput,
  type BiProductionJobInput,
  type BiProductionOrderMetaInput,
  type BiQuoteInput,
} from "@/lib/analytics";
import type { InventoryOverviewMetrics, StockMovementRecord } from "@/lib/inventory";

const BASE_INVENTORY_OVERVIEW: InventoryOverviewMetrics = {
  totalItems: 12,
  totalPhysicalUnits: 180,
  totalAvailableUnits: 166,
  totalReservedUnits: 14,
  totalDamagedUnits: 0,
  lowStockCount: 3,
  outOfStockCount: 1,
  valuationMinor: 950000,
  valuedItemsCount: 10,
  unvaluedItemsCount: 2,
  categoryCounts: {
    FINISHED_PRODUCT: 6,
    BLANK_GARMENT: 3,
    PRODUCTION_MATERIAL: 2,
    PACKAGING: 1,
  },
};

function makeOrder(overrides: Partial<BiOrderInput> = {}): BiOrderInput {
  return {
    id: overrides.id ?? "ord-1",
    reference: overrides.reference ?? "VBX-20261220-0001",
    status: overrides.status ?? "PROCESSING",
    paymentStatus: overrides.paymentStatus ?? "PAID",
    subtotalMinor: overrides.subtotalMinor ?? 10000,
    shippingMinor: overrides.shippingMinor ?? 500,
    totalMinor: overrides.totalMinor ?? 10500,
    currencyCode: overrides.currencyCode ?? "INR",
    city: overrides.city ?? "Bengaluru",
    customerEmail: overrides.customerEmail ?? "buyer@example.com",
    customerPhone: overrides.customerPhone ?? "+919876543210",
    createdAt: overrides.createdAt ?? new Date("2026-12-20T10:00:00Z"),
    items: overrides.items ?? [
      {
        productId: "prod-1",
        productName: "Classic Tee",
        sku: "CLS-BLK-REG-M",
        colorName: "Black",
        fitName: "Regular",
        sizeCode: "M",
        quantity: 2,
        lineTotalMinor: 10000,
      },
    ],
  };
}

describe("Phase 08 — Business Intelligence Analytics Engine", () => {
  it("resolves preset and custom date ranges with matching prior comparison spans", () => {
    const now = new Date("2026-12-30T12:00:00Z");

    const r7 = resolveBiDateRange({ preset: "7d", now });
    expect(r7.preset).toBe("7d");
    expect(r7.granularity).toBe("day");
    expect(r7.from).not.toBeNull();
    expect(r7.to).not.toBeNull();
    expect(r7.prevFrom).not.toBeNull();
    expect(r7.prevTo).not.toBeNull();

    const r90 = resolveBiDateRange({ preset: "90d", now });
    expect(r90.granularity).toBe("week");

    const rAll = resolveBiDateRange({ preset: "all", now });
    expect(rAll.from).toBeNull();
    expect(rAll.to).toBeNull();
    expect(rAll.prevFrom).toBeNull();
    expect(rAll.prevTo).toBeNull();

    const rCustom = resolveBiDateRange({
      preset: "custom",
      from: "2026-12-01",
      to: "2026-12-10",
      now,
    });
    expect(rCustom.granularity).toBe("day");
    expect(rCustom.label).toBe("2026-12-01 → 2026-12-10");
  });

  it("strictly separates PAID, PENDING_CONFIRMATION, UNPAID, and CANCELLED order totals", () => {
    const now = new Date("2026-12-30T12:00:00Z");
    const range = resolveBiDateRange({ preset: "30d", now });

    const orders: BiOrderInput[] = [
      makeOrder({
        id: "o1",
        reference: "VBX-001",
        status: "DELIVERED",
        paymentStatus: "PAID",
        totalMinor: 10000,
        customerEmail: "alice@example.com",
        createdAt: new Date("2026-12-22T10:00:00Z"),
        items: [
          {
            productId: "p1",
            productName: "Heavy Oversized",
            sku: "HVY-BLK-OVS-L",
            colorName: "Black",
            fitName: "Oversized",
            sizeCode: "L",
            quantity: 3,
            lineTotalMinor: 9500,
          },
        ],
      }),
      makeOrder({
        id: "o2",
        reference: "VBX-002",
        status: "NEW",
        paymentStatus: "PENDING_CONFIRMATION",
        totalMinor: 6000,
        customerEmail: "bob@example.com",
        createdAt: new Date("2026-12-23T10:00:00Z"),
      }),
      makeOrder({
        id: "o3",
        reference: "VBX-003",
        status: "NEW",
        paymentStatus: "UNPAID",
        totalMinor: 4000,
        customerEmail: "charlie@example.com",
        createdAt: new Date("2026-12-24T10:00:00Z"),
      }),
      makeOrder({
        id: "o4",
        reference: "VBX-004",
        status: "CANCELLED",
        paymentStatus: "PAID",
        totalMinor: 99999,
        customerEmail: "ghost@example.com",
        createdAt: new Date("2026-12-25T10:00:00Z"),
        items: [
          {
            productId: "p1",
            productName: "Heavy Oversized",
            sku: "HVY-BLK-OVS-L",
            colorName: "Black",
            fitName: "Oversized",
            sizeCode: "L",
            quantity: 50,
            lineTotalMinor: 99999,
          },
        ],
      }),
    ];

    const report = computeBiReport({
      range,
      orders,
      quotes: [],
      productionJobs: [],
      productionOrderMetas: [],
      inventoryOverview: BASE_INVENTORY_OVERVIEW,
      inventoryMovements: [],
      registeredMembers: 4,
      savedDesignsByProduct: { p1: 5 },
      totalSavedDesigns: 5,
      blankGarmentCostMinor: 250,
      dtfCostPerSqCmMinor: 2,
      costsArePlaceholder: true,
      paymentGatewayEnabled: false,
      currencyCode: "INR",
      currencySymbol: "₹",
    });

    expect(report.orders.total).toBe(4);
    expect(report.orders.activeNonCancelled).toBe(3);
    expect(report.orders.cancelled).toBe(1);
    expect(report.orders.totalUnitsSold).toBe(7); // 3 + 2 + 2 (cancelled 50 excluded)

    expect(report.financial.confirmedPaidRevenueMinor).toBe(10000);
    expect(report.financial.pendingConfirmationMinor).toBe(6000);
    expect(report.financial.outstandingUnpaidMinor).toBe(4000);
    expect(report.financial.grossOrderValueMinor).toBe(20000);
    expect(report.financial.cancelledOrderValueMinor).toBe(99999);
    expect(report.financial.averageOrderValueMinor).toBe(Math.round(20000 / 3));

    // Product popularity uses genuine unitsSold * 3 + savedDesignCount, zero fabricated ratings
    const p1 = report.products.find((p) => p.productId === "p1");
    expect(p1).toBeDefined();
    expect(p1?.unitsSold).toBe(3);
    expect(p1?.savedDesignCount).toBe(5);
    expect(p1?.popularityScore).toBe(3 * 3 + 5);
    expect(p1?.averageRating).toBeNull();
    expect(p1?.reviewCount).toBe(0);
    expect(p1?.ratingVerified).toBe(false);

    // No raw customer PII leaked anywhere in serialized BI report
    const serialized = JSON.stringify(report);
    expect(serialized).not.toContain("alice@example.com");
    expect(serialized).not.toContain("bob@example.com");
    expect(serialized).not.toContain("+919876543210");
  });

  it("computes period-over-period deltas and returns null when prior baseline is 0", () => {
    const now = new Date("2026-12-30T12:00:00Z");
    const range = resolveBiDateRange({ preset: "30d", now });

    const orders: BiOrderInput[] = [
      // Previous 30-day window (2026-11-01 to 2026-11-30)
      makeOrder({
        id: "prev-1",
        paymentStatus: "UNPAID",
        totalMinor: 10000,
        customerEmail: "repeat@example.com",
        createdAt: new Date("2026-11-15T10:00:00Z"),
      }),
      // Current 30-day window
      makeOrder({
        id: "cur-1",
        paymentStatus: "PAID",
        totalMinor: 15000,
        customerEmail: "repeat@example.com",
        createdAt: new Date("2026-12-15T10:00:00Z"),
      }),
      makeOrder({
        id: "cur-2",
        paymentStatus: "PAID",
        totalMinor: 5000,
        customerEmail: "newbuyer@example.com",
        createdAt: new Date("2026-12-16T10:00:00Z"),
      }),
    ];

    const report = computeBiReport({
      range,
      orders,
      quotes: [],
      productionJobs: [],
      productionOrderMetas: [],
      inventoryOverview: BASE_INVENTORY_OVERVIEW,
      inventoryMovements: [],
      registeredMembers: 2,
      savedDesignsByProduct: {},
      totalSavedDesigns: 0,
      blankGarmentCostMinor: 0,
      dtfCostPerSqCmMinor: 0,
      costsArePlaceholder: true,
      paymentGatewayEnabled: false,
      currencyCode: "INR",
      currencySymbol: "₹",
    });

    expect(report.orders.delta.hasComparison).toBe(true);
    expect(report.orders.delta.previousOrders).toBe(1);
    expect(report.orders.delta.ordersDeltaPct).toBe(100);
    expect(report.orders.delta.grossValueDeltaPct).toBe(100);
    // Prior confirmed paid was 0 => delta must be null (no divide-by-zero or fake %)
    expect(report.orders.delta.confirmedPaidDeltaPct).toBeNull();

    // Buyer deduplication across ranges
    expect(report.customers.uniqueBuyers).toBe(2);
    expect(report.customers.returningBuyers).toBe(1);
    expect(report.customers.newBuyers).toBe(1);
    expect(report.customers.repeatOrderRatePct).toBe(50);
  });

  it("aggregates bulk quotes, production SLA/QC metrics, and inventory period movements", () => {
    const now = new Date("2026-12-30T12:00:00Z");
    const range = resolveBiDateRange({ preset: "30d", now });

    const quotes: BiQuoteInput[] = [
      {
        id: "q1",
        status: "NEW",
        estimatedQty: 12,
        createdAt: new Date("2026-12-18T10:00:00Z"),
        estimatedTotalMinor: 60000,
        discountTierLabel: "10–24 shirts (5% off)",
        discountPercent: 5,
      },
      {
        id: "q2",
        status: "QUOTED",
        estimatedQty: 30,
        createdAt: new Date("2026-12-19T10:00:00Z"),
        estimatedTotalMinor: 140000,
        discountTierLabel: "25–49 shirts (10% off)",
        discountPercent: 10,
      },
    ];

    const productionJobs: BiProductionJobInput[] = [
      {
        qcStatus: "APPROVED",
        physicalWidthCm: 20,
        physicalHeightCm: 30,
        exportedAt: new Date("2026-12-20T10:00:00Z"),
        createdAt: new Date("2026-12-19T10:00:00Z"),
      },
      {
        qcStatus: "PENDING_REVIEW",
        physicalWidthCm: 10,
        physicalHeightCm: 10,
        exportedAt: null,
        createdAt: new Date("2026-12-21T10:00:00Z"),
      },
    ];

    const productionOrderMetas: BiProductionOrderMetaInput[] = [
      { stage: "PRINTING", productionMethod: "DTF_ROLL", isDelayed: true },
      { stage: "PACKED", productionMethod: "SCREEN_PRINT", isDelayed: false },
    ];

    const movements: StockMovementRecord[] = [
      {
        id: "m1",
        itemId: "i1",
        sku: "SKU-1",
        itemName: "Black Tee",
        type: "STOCK_RECEIVED",
        quantity: 20,
        beforePhysical: 10,
        afterPhysical: 30,
        beforeReserved: 0,
        afterReserved: 0,
        beforeDamaged: 0,
        afterDamaged: 0,
        reason: "PO received",
        referenceType: "PURCHASE_ORDER",
        referenceId: "PO-1",
        idempotencyKey: null,
        actorEmail: "admin@vybex.test",
        createdAt: "2026-12-20T09:00:00Z",
      },
      {
        id: "m2",
        itemId: "i1",
        sku: "SKU-1",
        itemName: "Black Tee",
        type: "DAMAGED",
        quantity: -2,
        beforePhysical: 30,
        afterPhysical: 28,
        beforeReserved: 0,
        afterReserved: 0,
        beforeDamaged: 0,
        afterDamaged: 2,
        reason: "Print smudge",
        referenceType: "PRODUCTION",
        referenceId: "ORD-1",
        idempotencyKey: null,
        actorEmail: "admin@vybex.test",
        createdAt: "2026-12-21T09:00:00Z",
      },
    ];

    const report = computeBiReport({
      range,
      orders: [],
      quotes,
      productionJobs,
      productionOrderMetas,
      inventoryOverview: BASE_INVENTORY_OVERVIEW,
      inventoryMovements: movements,
      registeredMembers: 1,
      savedDesignsByProduct: {},
      totalSavedDesigns: 0,
      blankGarmentCostMinor: 0,
      dtfCostPerSqCmMinor: 0,
      costsArePlaceholder: false,
      paymentGatewayEnabled: false,
      currencyCode: "INR",
      currencySymbol: "₹",
    });

    expect(report.bulk.totalQuotes).toBe(2);
    expect(report.bulk.quotedRatePct).toBe(50);
    expect(report.bulk.totalQuotedShirts).toBe(42);
    expect(report.bulk.tierBreakdown).toHaveLength(2);

    expect(report.production.delayedOrders).toBe(1);
    expect(report.production.byStage.PRINTING).toBe(1);
    expect(report.production.byMethod.DTF_ROLL).toBe(1);
    expect(report.production.totalPrintAreaSqCm).toBe(700);
    expect(report.production.exportedJobs).toBe(1);

    expect(report.inventory.periodMovements.receivedUnits).toBe(20);
    expect(report.inventory.periodMovements.damagedUnits).toBe(2);
  });

  it("handles empty datasets cleanly with zero NaN/Infinity values and formula-safe CSVs", () => {
    const now = new Date("2026-12-30T12:00:00Z");
    const range = resolveBiDateRange({ preset: "30d", now });
    const empty = computeBiReport({
      range,
      orders: [
        makeOrder({
          reference: "=HYPERLINK(\"http://evil\")",
          city: "@DangerCity",
          customerEmail: "secret@example.com",
          customerPhone: "+911234567890",
        }),
      ],
      quotes: [],
      productionJobs: [],
      productionOrderMetas: [],
      inventoryOverview: BASE_INVENTORY_OVERVIEW,
      inventoryMovements: [],
      registeredMembers: 0,
      savedDesignsByProduct: {},
      totalSavedDesigns: 0,
      blankGarmentCostMinor: 0,
      dtfCostPerSqCmMinor: 0,
      costsArePlaceholder: true,
      paymentGatewayEnabled: false,
      currencyCode: "INR",
      currencySymbol: "₹",
    });

    expect(JSON.stringify(empty)).not.toMatch(/NaN|Infinity/);

    const ordersCsv = biOrdersSummaryToCsv(empty);
    expect(ordersCsv).toContain("'=HYPERLINK");
    expect(ordersCsv).toContain("'@DangerCity");
    expect(ordersCsv).not.toContain("secret@example.com");
    expect(ordersCsv).not.toContain("+911234567890");

    expect(biProductsToCsv(empty)).toContain("PopularityScore");
    expect(biFinancialToCsv(empty)).toContain("ConfirmedPaidRevenueMinor");
    expect(biBulkQuotesToCsv(empty)).toContain("DiscountTier");

    const trulyEmpty = computeBiReport({
      range,
      orders: [],
      quotes: [],
      productionJobs: [],
      productionOrderMetas: [],
      inventoryOverview: BASE_INVENTORY_OVERVIEW,
      inventoryMovements: [],
      registeredMembers: 0,
      savedDesignsByProduct: {},
      totalSavedDesigns: 0,
      blankGarmentCostMinor: 0,
      dtfCostPerSqCmMinor: 0,
      costsArePlaceholder: true,
      paymentGatewayEnabled: false,
      currencyCode: "INR",
      currencySymbol: "₹",
    });
    expect(trulyEmpty.financial.averageOrderValueMinor).toBeNull();
    expect(trulyEmpty.customers.repeatOrderRatePct).toBeNull();
    expect(trulyEmpty.bulk.quotedRatePct).toBeNull();
  });

  it("enforces semantic vx-* theme tokens, legacy route hardening, and sidebar wiring", () => {
    const reportsPage = fs.readFileSync(
      path.join(process.cwd(), "src/app/admin/reports/page.tsx"),
      "utf8"
    );
    const biCharts = fs.readFileSync(
      path.join(process.cwd(), "src/components/admin/analytics/BiCharts.tsx"),
      "utf8"
    );
    const legacyRoute = fs.readFileSync(
      path.join(process.cwd(), "src/app/api/admin/reports/route.ts"),
      "utf8"
    );
    const adminChrome = fs.readFileSync(
      path.join(process.cwd(), "src/app/admin/AdminChrome.tsx"),
      "utf8"
    );

    for (const fileContent of [reportsPage, biCharts]) {
      expect(fileContent).toContain("vx-");
      expect(fileContent).not.toMatch(/bg-black|bg-zinc-900|bg-neutral-900|bg-obsidian/);
      expect(fileContent.toLowerCase()).not.toContain("#ff9ffc");
    }

    expect(legacyRoute).toContain("CANCELLED");
    expect(legacyRoute).toContain("confirmedPaidRevenueMinor");
    expect(legacyRoute).not.toContain("o.customerPhone");
    expect(adminChrome).toContain('href: "/admin/reports"');
    expect(adminChrome).toContain("Business Intel");
  });
});
