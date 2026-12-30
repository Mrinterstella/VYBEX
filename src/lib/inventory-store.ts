import crypto from "node:crypto";
import { prisma } from "@/lib/db";
import { recordAuditLog } from "@/lib/logger";
import {
  DEFAULT_REORDER_QTY,
  DEFAULT_REORDER_THRESHOLD,
  INV_ITEM_UPSERT_ACTION,
  INV_META_UPDATE_ACTION,
  INV_MOVEMENT_ACTION,
  INV_PO_UPSERT_ACTION,
  INV_SUPPLIER_UPSERT_ACTION,
  STUDIO_MATERIAL_TEMPLATES,
  applyMovementDelta,
  buildPurchaseRef,
  buildReorderSuggestions,
  computeInventoryOverview,
  deriveStockStatus,
  type InventoryCategory,
  type InventoryItem,
  type InventoryOverviewMetrics,
  type InventorySupplier,
  type InventoryUnit,
  type PurchaseOrder,
  type PurchaseOrderLine,
  type PurchaseOrderStatus,
  type ReorderSuggestion,
  type StockMovementRecord,
  type StockMovementType,
} from "@/lib/inventory";

interface StoredCustomItem {
  id: string;
  sku: string;
  name: string;
  category: InventoryCategory;
  colorCode?: string | null;
  colorName?: string | null;
  fitCode?: string | null;
  fitName?: string | null;
  sizeCode?: string | null;
  unit: InventoryUnit;
  physicalQty: number;
  reservedQty: number;
  damagedQty: number;
  reorderThreshold: number;
  reorderQty: number;
  unitCostMinor: number | null;
  supplierId: string | null;
  location: string;
  notes: string;
  active: boolean;
  updatedAt: string;
}

interface StoredMetaOverlay {
  itemId: string;
  reservedQty?: number;
  damagedQty?: number;
  reorderThreshold?: number;
  reorderQty?: number;
  unitCostMinor?: number | null;
  supplierId?: string | null;
  location?: string;
  notes?: string;
  active?: boolean;
  updatedAt: string;
}

// Simple process-local async mutex to prevent concurrent stock race conditions
let lockTail: Promise<void> = Promise.resolve();

export async function withInventoryLock<T>(fn: () => Promise<T>): Promise<T> {
  const prev = lockTail;
  let release: () => void = () => {};
  lockTail = new Promise<void>((resolve) => {
    release = resolve;
  });
  await prev;
  try {
    return await fn();
  } finally {
    release();
  }
}

function safeParse<T>(json: string | null | undefined): T | null {
  if (!json) return null;
  try {
    return JSON.parse(json) as T;
  } catch {
    return null;
  }
}

async function loadSuppliersMap(): Promise<Map<string, InventorySupplier>> {
  const logs = await prisma.auditLog.findMany({
    where: { action: INV_SUPPLIER_UPSERT_ACTION },
    orderBy: { createdAt: "asc" },
  });
  const map = new Map<string, InventorySupplier>();
  for (const log of logs) {
    const parsed = safeParse<InventorySupplier>(log.detailsJson);
    if (parsed?.id) {
      map.set(parsed.id, {
        ...parsed,
        updatedAt: parsed.updatedAt || log.createdAt.toISOString(),
      });
    }
  }
  return map;
}

async function loadMetaOverlays(): Promise<Map<string, StoredMetaOverlay>> {
  const logs = await prisma.auditLog.findMany({
    where: { action: INV_META_UPDATE_ACTION },
    orderBy: { createdAt: "asc" },
  });
  const map = new Map<string, StoredMetaOverlay>();
  for (const log of logs) {
    const parsed = safeParse<StoredMetaOverlay>(log.detailsJson);
    if (!parsed?.itemId) continue;
    const prev = map.get(parsed.itemId);
    map.set(parsed.itemId, {
      ...prev,
      ...parsed,
      updatedAt: parsed.updatedAt || log.createdAt.toISOString(),
    });
  }
  return map;
}

async function loadCustomItemsMap(): Promise<Map<string, StoredCustomItem>> {
  const logs = await prisma.auditLog.findMany({
    where: { action: INV_ITEM_UPSERT_ACTION },
    orderBy: { createdAt: "asc" },
  });
  const map = new Map<string, StoredCustomItem>();
  for (const log of logs) {
    const parsed = safeParse<StoredCustomItem>(log.detailsJson);
    if (parsed?.id) {
      map.set(parsed.id, {
        ...parsed,
        updatedAt: parsed.updatedAt || log.createdAt.toISOString(),
      });
    }
  }
  return map;
}

export async function listInventorySuppliers(): Promise<InventorySupplier[]> {
  const map = await loadSuppliersMap();
  return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
}

export async function listPurchaseOrders(): Promise<PurchaseOrder[]> {
  const logs = await prisma.auditLog.findMany({
    where: { action: INV_PO_UPSERT_ACTION },
    orderBy: { createdAt: "asc" },
  });
  const map = new Map<string, PurchaseOrder>();
  for (const log of logs) {
    const parsed = safeParse<PurchaseOrder>(log.detailsJson);
    if (parsed?.id) {
      map.set(parsed.id, parsed);
    }
  }
  return Array.from(map.values()).sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

export async function listStockMovements(options?: {
  itemId?: string;
  type?: string;
  limit?: number;
}): Promise<StockMovementRecord[]> {
  const logs = await prisma.auditLog.findMany({
    where: { action: INV_MOVEMENT_ACTION },
    orderBy: { createdAt: "desc" },
  });
  const out: StockMovementRecord[] = [];
  for (const log of logs) {
    const parsed = safeParse<Omit<StockMovementRecord, "id" | "createdAt">>(log.detailsJson);
    if (!parsed?.itemId) continue;
    if (options?.itemId && parsed.itemId !== options.itemId) continue;
    if (options?.type && options.type !== "ALL" && parsed.type !== options.type) continue;
    out.push({
      id: log.id,
      ...parsed,
      actorEmail: parsed.actorEmail || log.actorEmail || "system",
      createdAt: log.createdAt.toISOString(),
    });
    if (options?.limit && out.length >= options.limit) break;
  }
  return out;
}

export async function listInventoryItems(): Promise<InventoryItem[]> {
  const [variants, metaMap, customMap, suppliersMap] = await Promise.all([
    prisma.productVariant.findMany({
      include: { product: true, color: true, fit: true, size: true },
      orderBy: { sku: "asc" },
    }),
    loadMetaOverlays(),
    loadCustomItemsMap(),
    loadSuppliersMap(),
  ]);

  const items: InventoryItem[] = [];

  for (const v of variants) {
    const meta = metaMap.get(v.id);
    const physicalQty = Math.max(0, v.stockQty);
    const reservedQty = Math.min(physicalQty, Math.max(0, meta?.reservedQty ?? 0));
    const availableQty = Math.max(0, physicalQty - reservedQty);
    const damagedQty = Math.max(0, meta?.damagedQty ?? 0);
    const reorderThreshold = meta?.reorderThreshold ?? DEFAULT_REORDER_THRESHOLD;
    const reorderQty = meta?.reorderQty ?? DEFAULT_REORDER_QTY;
    const active = meta?.active ?? v.product.active;
    const supplier = meta?.supplierId ? suppliersMap.get(meta.supplierId) ?? null : null;

    items.push({
      id: v.id,
      sku: v.sku,
      name: `${v.product.name} · ${v.color.name} · ${v.fit.name} (${v.size.code})`,
      category: "FINISHED_PRODUCT",
      source: "VARIANT",
      productId: v.productId,
      productName: v.product.name,
      variantId: v.id,
      colorCode: v.color.code,
      colorName: v.color.name,
      fitCode: v.fit.code,
      fitName: v.fit.name,
      sizeCode: v.size.code,
      unit: "pcs",
      physicalQty,
      reservedQty,
      availableQty,
      committedQty: reservedQty,
      damagedQty,
      reorderThreshold,
      reorderQty,
      status: deriveStockStatus(availableQty, reorderThreshold, active),
      unitCostMinor: meta?.unitCostMinor ?? null,
      supplierId: supplier?.id ?? meta?.supplierId ?? null,
      supplierName: supplier?.name ?? null,
      location: meta?.location ?? "Main Stockroom",
      notes: meta?.notes ?? "",
      active,
      updatedAt: meta?.updatedAt ?? v.product.updatedAt.toISOString(),
    });
  }

  for (const c of customMap.values()) {
    const meta = metaMap.get(c.id);
    const physicalQty = Math.max(0, c.physicalQty);
    const reservedQty = Math.min(physicalQty, Math.max(0, meta?.reservedQty ?? c.reservedQty ?? 0));
    const availableQty = Math.max(0, physicalQty - reservedQty);
    const damagedQty = Math.max(0, meta?.damagedQty ?? c.damagedQty ?? 0);
    const reorderThreshold = meta?.reorderThreshold ?? c.reorderThreshold;
    const reorderQty = meta?.reorderQty ?? c.reorderQty;
    const active = meta?.active ?? c.active;
    const supplierId = meta?.supplierId !== undefined ? meta.supplierId : c.supplierId;
    const supplier = supplierId ? suppliersMap.get(supplierId) ?? null : null;

    items.push({
      id: c.id,
      sku: c.sku,
      name: c.name,
      category: c.category,
      source: "CUSTOM",
      productId: null,
      productName: null,
      variantId: null,
      colorCode: c.colorCode ?? null,
      colorName: c.colorName ?? null,
      fitCode: c.fitCode ?? null,
      fitName: c.fitName ?? null,
      sizeCode: c.sizeCode ?? null,
      unit: c.unit,
      physicalQty,
      reservedQty,
      availableQty,
      committedQty: reservedQty,
      damagedQty,
      reorderThreshold,
      reorderQty,
      status: deriveStockStatus(availableQty, reorderThreshold, active),
      unitCostMinor: meta?.unitCostMinor !== undefined ? meta.unitCostMinor : c.unitCostMinor,
      supplierId: supplier?.id ?? supplierId ?? null,
      supplierName: supplier?.name ?? null,
      location: meta?.location ?? c.location,
      notes: meta?.notes ?? c.notes,
      active,
      updatedAt: meta?.updatedAt ?? c.updatedAt,
    });
  }

  return items;
}

export async function getInventoryItemById(itemId: string): Promise<InventoryItem | null> {
  const items = await listInventoryItems();
  return items.find((i) => i.id === itemId) ?? null;
}

export async function getInventoryDashboardSnapshot(): Promise<{
  items: InventoryItem[];
  overview: InventoryOverviewMetrics;
  reorderSuggestions: ReorderSuggestion[];
  suppliers: InventorySupplier[];
  purchaseOrders: PurchaseOrder[];
  recentMovements: StockMovementRecord[];
}> {
  const [items, suppliers, purchaseOrders, recentMovements] = await Promise.all([
    listInventoryItems(),
    listInventorySuppliers(),
    listPurchaseOrders(),
    listStockMovements({ limit: 40 }),
  ]);

  return {
    items,
    overview: computeInventoryOverview(items),
    reorderSuggestions: buildReorderSuggestions(items),
    suppliers,
    purchaseOrders,
    recentMovements,
  };
}

export async function upsertCustomInventoryItem(params: {
  id?: string;
  sku: string;
  name: string;
  category: Exclude<InventoryCategory, "FINISHED_PRODUCT">;
  colorCode?: string | null;
  colorName?: string | null;
  fitCode?: string | null;
  fitName?: string | null;
  sizeCode?: string | null;
  unit: InventoryUnit;
  initialQty?: number;
  reorderThreshold: number;
  reorderQty: number;
  unitCostMinor: number | null;
  supplierId: string | null;
  location: string;
  notes: string;
  active?: boolean;
  actorId: string | null;
  actorEmail: string;
}): Promise<InventoryItem> {
  return withInventoryLock(async () => {
    const customMap = await loadCustomItemsMap();
    const existing = params.id ? customMap.get(params.id) : undefined;
    const nowIso = new Date().toISOString();
    const itemId = existing?.id ?? params.id ?? `inv_${crypto.randomUUID().slice(0, 10)}`;

    const skuConflict = Array.from(customMap.values()).find(
      (i) => i.id !== itemId && i.sku.toUpperCase() === params.sku.toUpperCase()
    );
    if (skuConflict) {
      throw new Error(`SKU "${params.sku}" already exists.`);
    }

    const physicalQty = existing ? existing.physicalQty : Math.max(0, params.initialQty ?? 0);
    const saved: StoredCustomItem = {
      id: itemId,
      sku: params.sku.trim().toUpperCase(),
      name: params.name.trim(),
      category: params.category,
      colorCode: params.colorCode ?? existing?.colorCode ?? null,
      colorName: params.colorName ?? existing?.colorName ?? null,
      fitCode: params.fitCode ?? existing?.fitCode ?? null,
      fitName: params.fitName ?? existing?.fitName ?? null,
      sizeCode: params.sizeCode ?? existing?.sizeCode ?? null,
      unit: params.unit,
      physicalQty,
      reservedQty: existing?.reservedQty ?? 0,
      damagedQty: existing?.damagedQty ?? 0,
      reorderThreshold: Math.max(0, params.reorderThreshold),
      reorderQty: Math.max(1, params.reorderQty),
      unitCostMinor: params.unitCostMinor,
      supplierId: params.supplierId,
      location: params.location.trim() || "Studio Storage",
      notes: params.notes.trim(),
      active: params.active ?? existing?.active ?? true,
      updatedAt: nowIso,
    };

    await recordAuditLog({
      actorId: params.actorId,
      actorEmail: params.actorEmail,
      action: INV_ITEM_UPSERT_ACTION,
      entityType: "InventoryItem",
      entityId: itemId,
      details: saved as unknown as Record<string, unknown>,
    });

    if (!existing && physicalQty > 0) {
      await recordAuditLog({
        actorId: params.actorId,
        actorEmail: params.actorEmail,
        action: INV_MOVEMENT_ACTION,
        entityType: "InventoryItem",
        entityId: itemId,
        details: {
          itemId,
          sku: saved.sku,
          itemName: saved.name,
          type: "INITIAL_STOCK",
          quantity: physicalQty,
          beforePhysical: 0,
          afterPhysical: physicalQty,
          beforeReserved: 0,
          afterReserved: 0,
          beforeDamaged: 0,
          afterDamaged: 0,
          referenceType: "SETUP",
          referenceId: itemId,
          idempotencyKey: `init:${itemId}`,
          reason: "Initial stock registration",
          actorEmail: params.actorEmail,
        },
      });
    }

    const hydrated = await getInventoryItemById(itemId);
    if (!hydrated) throw new Error("Failed to reload inventory item.");
    return hydrated;
  });
}

export async function loadStudioMaterialTemplates(actor: {
  actorId: string | null;
  actorEmail: string;
}): Promise<{ added: number; skipped: number }> {
  return withInventoryLock(async () => {
    const customMap = await loadCustomItemsMap();
    let added = 0;
    let skipped = 0;
    const nowIso = new Date().toISOString();

    for (const tpl of STUDIO_MATERIAL_TEMPLATES) {
      const exists =
        customMap.has(tpl.id) ||
        Array.from(customMap.values()).some((i) => i.sku === tpl.sku);
      if (exists) {
        skipped++;
        continue;
      }
      const saved: StoredCustomItem = {
        id: tpl.id,
        sku: tpl.sku,
        name: tpl.name,
        category: tpl.category,
        unit: tpl.unit,
        physicalQty: 0,
        reservedQty: 0,
        damagedQty: 0,
        reorderThreshold: tpl.reorderThreshold,
        reorderQty: tpl.reorderQty,
        unitCostMinor: null,
        supplierId: null,
        location: tpl.location,
        notes: tpl.notes,
        active: true,
        updatedAt: nowIso,
      };
      await recordAuditLog({
        actorId: actor.actorId,
        actorEmail: actor.actorEmail,
        action: INV_ITEM_UPSERT_ACTION,
        entityType: "InventoryItem",
        entityId: saved.id,
        details: saved as unknown as Record<string, unknown>,
      });
      added++;
    }
    return { added, skipped };
  });
}

export async function updateInventoryItemMeta(params: {
  itemId: string;
  reorderThreshold?: number;
  reorderQty?: number;
  unitCostMinor?: number | null;
  supplierId?: string | null;
  location?: string;
  notes?: string;
  active?: boolean;
  actorId: string | null;
  actorEmail: string;
}): Promise<InventoryItem> {
  return withInventoryLock(async () => {
    const existing = await getInventoryItemById(params.itemId);
    if (!existing) throw new Error("Inventory item not found.");

    const nowIso = new Date().toISOString();
    const overlay: StoredMetaOverlay = {
      itemId: params.itemId,
      ...(params.reorderThreshold !== undefined
        ? { reorderThreshold: Math.max(0, params.reorderThreshold) }
        : {}),
      ...(params.reorderQty !== undefined
        ? { reorderQty: Math.max(1, params.reorderQty) }
        : {}),
      ...(params.unitCostMinor !== undefined ? { unitCostMinor: params.unitCostMinor } : {}),
      ...(params.supplierId !== undefined ? { supplierId: params.supplierId } : {}),
      ...(params.location !== undefined ? { location: params.location.trim() } : {}),
      ...(params.notes !== undefined ? { notes: params.notes.trim() } : {}),
      ...(params.active !== undefined ? { active: params.active } : {}),
      updatedAt: nowIso,
    };

    await recordAuditLog({
      actorId: params.actorId,
      actorEmail: params.actorEmail,
      action: INV_META_UPDATE_ACTION,
      entityType: "InventoryItem",
      entityId: params.itemId,
      details: overlay as unknown as Record<string, unknown>,
    });

    const refreshed = await getInventoryItemById(params.itemId);
    if (!refreshed) throw new Error("Inventory item not found after update.");
    return refreshed;
  });
}

export async function recordStockMovement(params: {
  itemId: string;
  type: StockMovementType;
  quantity: number;
  reason: string;
  referenceType?: string | null;
  referenceId?: string | null;
  idempotencyKey?: string | null;
  actorId: string | null;
  actorEmail: string;
  skipLock?: boolean;
}): Promise<{
  item: InventoryItem;
  movement: StockMovementRecord;
  duplicate?: boolean;
}> {
  const exec = async () => {
    if (params.idempotencyKey) {
      const existingLogs = await prisma.auditLog.findMany({
        where: { action: INV_MOVEMENT_ACTION, entityId: params.itemId },
        orderBy: { createdAt: "desc" },
      });
      for (const log of existingLogs) {
        const d = safeParse<Omit<StockMovementRecord, "id" | "createdAt">>(log.detailsJson);
        if (d?.idempotencyKey && d.idempotencyKey === params.idempotencyKey) {
          const item = await getInventoryItemById(params.itemId);
          if (!item) throw new Error("Inventory item not found.");
          return {
            item,
            movement: {
              id: log.id,
              ...d,
              createdAt: log.createdAt.toISOString(),
            },
            duplicate: true,
          };
        }
      }
    }

    const item = await getInventoryItemById(params.itemId);
    if (!item) throw new Error("Inventory item not found.");

    const transition = applyMovementDelta(
      {
        physicalQty: item.physicalQty,
        reservedQty: item.reservedQty,
        damagedQty: item.damagedQty,
      },
      params.type,
      params.quantity
    );

    if (!transition.ok) {
      throw new Error(transition.error);
    }

    const nowIso = new Date().toISOString();

    if (item.source === "VARIANT" && item.variantId) {
      const nextStockInt = Math.max(0, Math.round(transition.after.physicalQty));
      await prisma.productVariant.update({
        where: { id: item.variantId },
        data: {
          stockQty: nextStockInt,
          inStock: nextStockInt > 0,
        },
      });
    } else {
      const customMap = await loadCustomItemsMap();
      const existingCustom = customMap.get(item.id);
      if (!existingCustom) throw new Error("Custom inventory item record missing.");
      const updatedCustom: StoredCustomItem = {
        ...existingCustom,
        physicalQty: transition.after.physicalQty,
        reservedQty: transition.after.reservedQty,
        damagedQty: transition.after.damagedQty,
        updatedAt: nowIso,
      };
      await recordAuditLog({
        actorId: params.actorId,
        actorEmail: params.actorEmail,
        action: INV_ITEM_UPSERT_ACTION,
        entityType: "InventoryItem",
        entityId: item.id,
        details: updatedCustom as unknown as Record<string, unknown>,
      });
    }

    // Persist reserved/damaged overlay for variants (and keep in sync for custom items)
    if (
      transition.after.reservedQty !== transition.before.reservedQty ||
      transition.after.damagedQty !== transition.before.damagedQty
    ) {
      await recordAuditLog({
        actorId: params.actorId,
        actorEmail: params.actorEmail,
        action: INV_META_UPDATE_ACTION,
        entityType: "InventoryItem",
        entityId: item.id,
        details: {
          itemId: item.id,
          reservedQty: transition.after.reservedQty,
          damagedQty: transition.after.damagedQty,
          updatedAt: nowIso,
        },
      });
    }

    const movementDetails = {
      itemId: item.id,
      sku: item.sku,
      itemName: item.name,
      type: params.type,
      quantity: transition.appliedQuantity,
      beforePhysical: transition.before.physicalQty,
      afterPhysical: transition.after.physicalQty,
      beforeReserved: transition.before.reservedQty,
      afterReserved: transition.after.reservedQty,
      beforeDamaged: transition.before.damagedQty,
      afterDamaged: transition.after.damagedQty,
      referenceType: params.referenceType ?? null,
      referenceId: params.referenceId ?? null,
      idempotencyKey: params.idempotencyKey ?? null,
      reason: params.reason.trim() || params.type.replace(/_/g, " "),
      actorEmail: params.actorEmail,
    };

    const createdLog = await prisma.auditLog.create({
      data: {
        actorId: params.actorId,
        actorEmail: params.actorEmail,
        action: INV_MOVEMENT_ACTION,
        entityType: "InventoryItem",
        entityId: item.id,
        detailsJson: JSON.stringify(movementDetails),
      },
    });

    const refreshed = await getInventoryItemById(item.id);
    if (!refreshed) throw new Error("Inventory item not found after movement.");

    return {
      item: refreshed,
      movement: {
        id: createdLog.id,
        ...movementDetails,
        createdAt: createdLog.createdAt.toISOString(),
      },
    };
  };

  return params.skipLock ? exec() : withInventoryLock(exec);
}

/**
 * Called by order creation after atomic ProductVariant decrement inside tx.
 * Logs traceable ORDER_RESERVE movements idempotently (does NOT decrement twice!).
 */
export async function recordOrderInventoryDeductionLog(params: {
  orderId: string;
  orderReference: string;
  entries: Array<{ variantId: string; quantity: number; afterStockQty: number }>;
  actorEmail?: string;
}): Promise<void> {
  await withInventoryLock(async () => {
    for (const entry of params.entries) {
      const idempotencyKey = `order-reserve:${params.orderId}:${entry.variantId}`;
      const existingLogs = await prisma.auditLog.findMany({
        where: { action: INV_MOVEMENT_ACTION, entityId: entry.variantId },
        orderBy: { createdAt: "desc" },
      });
      const alreadyLogged = existingLogs.some((l) => {
        const d = safeParse<Record<string, unknown>>(l.detailsJson);
        return d?.idempotencyKey === idempotencyKey;
      });
      if (alreadyLogged) continue;

      const variant = await prisma.productVariant.findUnique({
        where: { id: entry.variantId },
        include: { product: true, color: true, fit: true, size: true },
      });
      if (!variant) continue;

      const beforePhysical = entry.afterStockQty + entry.quantity;
      await prisma.auditLog.create({
        data: {
          actorId: null,
          actorEmail: params.actorEmail ?? "customer",
          action: INV_MOVEMENT_ACTION,
          entityType: "InventoryItem",
          entityId: variant.id,
          detailsJson: JSON.stringify({
            itemId: variant.id,
            sku: variant.sku,
            itemName: `${variant.product.name} · ${variant.color.name} · ${variant.fit.name} (${variant.size.code})`,
            type: "ORDER_RESERVE",
            quantity: entry.quantity,
            beforePhysical,
            afterPhysical: entry.afterStockQty,
            beforeReserved: 0,
            afterReserved: 0,
            beforeDamaged: 0,
            afterDamaged: 0,
            referenceType: "ORDER",
            referenceId: params.orderReference,
            idempotencyKey,
            reason: `Allocated for order ${params.orderReference}`,
            actorEmail: params.actorEmail ?? "customer",
          }),
        },
      });
    }
  });
}

/**
 * Called by PATCH /api/admin/orders/[id] when transitioning to CANCELLED.
 * Restores variant stock once (idempotent per orderId + sku).
 */
export async function releaseOrderInventoryOnCancel(params: {
  orderId: string;
  orderReference: string;
  items: Array<{ sku: string; quantity: number }>;
  actorId: string;
  actorEmail: string;
}): Promise<number> {
  return withInventoryLock(async () => {
    let restoredUnits = 0;
    const qtyBySku = new Map<string, number>();
    for (const item of params.items) {
      if (item.quantity <= 0) continue;
      qtyBySku.set(item.sku, (qtyBySku.get(item.sku) ?? 0) + item.quantity);
    }

    for (const [sku, qty] of qtyBySku) {
      const variant = await prisma.productVariant.findUnique({ where: { sku } });
      if (!variant) continue;
      const res = await recordStockMovement({
        itemId: variant.id,
        type: "ORDER_CANCEL_RELEASE",
        quantity: qty,
        reason: `Restocked from cancelled order ${params.orderReference}`,
        referenceType: "ORDER_CANCEL",
        referenceId: params.orderReference,
        idempotencyKey: `order-cancel:${params.orderId}:${variant.id}`,
        actorId: params.actorId,
        actorEmail: params.actorEmail,
        skipLock: true,
      });
      if (!res.duplicate) {
        restoredUnits += qty;
      }
    }
    return restoredUnits;
  });
}

export async function upsertInventorySupplier(params: {
  id?: string;
  name: string;
  contactPerson: string;
  phone: string;
  email: string;
  leadTimeDays: number | null;
  notes: string;
  active?: boolean;
  actorId: string;
  actorEmail: string;
}): Promise<InventorySupplier> {
  return withInventoryLock(async () => {
    const id = params.id ?? `sup_${crypto.randomUUID().slice(0, 10)}`;
    const supplier: InventorySupplier = {
      id,
      name: params.name.trim(),
      contactPerson: params.contactPerson.trim(),
      phone: params.phone.trim(),
      email: params.email.trim(),
      leadTimeDays: params.leadTimeDays,
      notes: params.notes.trim(),
      active: params.active ?? true,
      updatedAt: new Date().toISOString(),
    };

    await recordAuditLog({
      actorId: params.actorId,
      actorEmail: params.actorEmail,
      action: INV_SUPPLIER_UPSERT_ACTION,
      entityType: "InventorySupplier",
      entityId: id,
      details: supplier as unknown as Record<string, unknown>,
    });

    return supplier;
  });
}

export async function createPurchaseOrder(params: {
  supplierId: string | null;
  lines: Array<{
    itemId: string;
    expectedQty: number;
    unitCostMinor: number | null;
  }>;
  expectedDate: string | null;
  notes: string;
  actorId: string;
  actorEmail: string;
}): Promise<PurchaseOrder> {
  return withInventoryLock(async () => {
    const [items, suppliersMap] = await Promise.all([
      listInventoryItems(),
      loadSuppliersMap(),
    ]);
    const itemById = new Map(items.map((i) => [i.id, i]));
    const supplier = params.supplierId ? suppliersMap.get(params.supplierId) ?? null : null;

    const poLines: PurchaseOrderLine[] = [];
    for (const line of params.lines) {
      const item = itemById.get(line.itemId);
      if (!item) throw new Error(`Inventory item not found: ${line.itemId}`);
      poLines.push({
        itemId: item.id,
        sku: item.sku,
        itemName: item.name,
        unit: item.unit,
        expectedQty: line.expectedQty,
        receivedQty: 0,
        damagedQty: 0,
        unitCostMinor: line.unitCostMinor ?? item.unitCostMinor,
      });
    }

    const nowIso = new Date().toISOString();
    const po: PurchaseOrder = {
      id: `po_${crypto.randomUUID().slice(0, 10)}`,
      reference: buildPurchaseRef(),
      supplierId: supplier?.id ?? null,
      supplierName: supplier?.name ?? "Direct Purchase",
      status: "ORDERED",
      lines: poLines,
      expectedDate: params.expectedDate,
      lastReceivedAt: null,
      notes: params.notes.trim(),
      createdBy: params.actorEmail,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    await recordAuditLog({
      actorId: params.actorId,
      actorEmail: params.actorEmail,
      action: INV_PO_UPSERT_ACTION,
      entityType: "PurchaseOrder",
      entityId: po.id,
      details: po as unknown as Record<string, unknown>,
    });

    return po;
  });
}

export async function receivePurchaseOrderDelivery(params: {
  purchaseOrderId: string;
  receipts: Array<{
    itemId: string;
    receivedQty: number;
    damagedQty?: number;
    unitCostMinor?: number | null;
  }>;
  notes?: string;
  actorId: string;
  actorEmail: string;
}): Promise<PurchaseOrder> {
  return withInventoryLock(async () => {
    const pos = await listPurchaseOrders();
    const po = pos.find((p) => p.id === params.purchaseOrderId);
    if (!po) throw new Error("Purchase order not found.");
    if (po.status === "CANCELLED") {
      throw new Error("Cannot receive stock for a cancelled purchase order.");
    }

    const nowIso = new Date().toISOString();
    const receiptBatchId = crypto.randomUUID().slice(0, 6);
    const updatedLines = po.lines.map((line) => ({ ...line }));

    for (const r of params.receipts) {
      const target = updatedLines.find((l) => l.itemId === r.itemId);
      if (!target) continue;
      const goodQty = Math.max(0, r.receivedQty);
      const dmgQty = Math.max(0, r.damagedQty ?? 0);

      if (goodQty > 0) {
        await recordStockMovement({
          itemId: target.itemId,
          type: "STOCK_RECEIVED",
          quantity: goodQty,
          reason: `Received via ${po.reference}${params.notes ? ` — ${params.notes}` : ""}`,
          referenceType: "PO",
          referenceId: po.reference,
          idempotencyKey: `po-recv:${po.id}:${receiptBatchId}:${target.itemId}`,
          actorId: params.actorId,
          actorEmail: params.actorEmail,
          skipLock: true,
        });
        target.receivedQty += goodQty;
      }

      if (dmgQty > 0) {
        // Damaged on arrival is tracked in damagedQty without inflating good physicalQty
        const currentItem = await getInventoryItemById(target.itemId);
        if (currentItem) {
          await recordAuditLog({
            actorId: params.actorId,
            actorEmail: params.actorEmail,
            action: INV_META_UPDATE_ACTION,
            entityType: "InventoryItem",
            entityId: target.itemId,
            details: {
              itemId: target.itemId,
              damagedQty: currentItem.damagedQty + dmgQty,
              ...(r.unitCostMinor !== undefined ? { unitCostMinor: r.unitCostMinor } : {}),
              updatedAt: nowIso,
            },
          });
          await prisma.auditLog.create({
            data: {
              actorId: params.actorId,
              actorEmail: params.actorEmail,
              action: INV_MOVEMENT_ACTION,
              entityType: "InventoryItem",
              entityId: target.itemId,
              detailsJson: JSON.stringify({
                itemId: target.itemId,
                sku: target.sku,
                itemName: target.itemName,
                type: "DAMAGED",
                quantity: dmgQty,
                beforePhysical: currentItem.physicalQty,
                afterPhysical: currentItem.physicalQty,
                beforeReserved: currentItem.reservedQty,
                afterReserved: currentItem.reservedQty,
                beforeDamaged: currentItem.damagedQty,
                afterDamaged: currentItem.damagedQty + dmgQty,
                referenceType: "PO_DAMAGED",
                referenceId: po.reference,
                idempotencyKey: `po-dmg:${po.id}:${receiptBatchId}:${target.itemId}`,
                reason: `Damaged on arrival via ${po.reference}`,
                actorEmail: params.actorEmail,
              }),
            },
          });
        }
        target.damagedQty += dmgQty;
      }

      if (r.unitCostMinor !== undefined && r.unitCostMinor !== null) {
        target.unitCostMinor = r.unitCostMinor;
        await recordAuditLog({
          actorId: params.actorId,
          actorEmail: params.actorEmail,
          action: INV_META_UPDATE_ACTION,
          entityType: "InventoryItem",
          entityId: target.itemId,
          details: {
            itemId: target.itemId,
            unitCostMinor: r.unitCostMinor,
            updatedAt: nowIso,
          },
        });
      }
    }

    const allFulfilled = updatedLines.every(
      (l) => l.receivedQty + l.damagedQty >= l.expectedQty
    );
    const anyReceived = updatedLines.some((l) => l.receivedQty + l.damagedQty > 0);
    const nextStatus: PurchaseOrderStatus = allFulfilled
      ? "RECEIVED"
      : anyReceived
        ? "PARTIAL"
        : po.status;

    const updatedPo: PurchaseOrder = {
      ...po,
      lines: updatedLines,
      status: nextStatus,
      lastReceivedAt: anyReceived ? nowIso : po.lastReceivedAt,
      notes: params.notes ? `${po.notes}\n[${nowIso.slice(0, 10)}] ${params.notes}`.trim() : po.notes,
      updatedAt: nowIso,
    };

    await recordAuditLog({
      actorId: params.actorId,
      actorEmail: params.actorEmail,
      action: INV_PO_UPSERT_ACTION,
      entityType: "PurchaseOrder",
      entityId: po.id,
      details: updatedPo as unknown as Record<string, unknown>,
    });

    return updatedPo;
  });
}

export interface BulkAvailabilityLineResult {
  color: string;
  fit: string;
  size: string;
  requestedQty: number;
  status: "IN_STOCK" | "LOW_STOCK" | "OUT_OF_STOCK" | "CHECK_REQUIRED";
  availableQty?: number; // included ONLY in admin mode
}

/**
 * Checks stock availability for mixed bulk quote lines against active customizable variants.
 * Public mode omits exact internal warehouse counts.
 */
export async function checkBulkQuoteAvailability(
  lines: Array<{ color: string; fit: string; size: string; quantity: number }>,
  mode: "public" | "admin"
): Promise<{
  overallStatus: "READY" | "PARTIAL" | "CHECK_REQUIRED";
  lines: BulkAvailabilityLineResult[];
  note: string;
}> {
  const items = await listInventoryItems();
  const variants = items.filter((i) => i.source === "VARIANT" && i.active);

  const grouped = new Map<
    string,
    { color: string; fit: string; size: string; requestedQty: number }
  >();
  for (const line of lines) {
    if (line.quantity <= 0) continue;
    const key = `${line.color}:${line.fit}:${line.size}`.toLowerCase();
    const prev = grouped.get(key);
    grouped.set(key, {
      color: line.color.toLowerCase(),
      fit: line.fit.toLowerCase(),
      size: line.size.toUpperCase(),
      requestedQty: (prev?.requestedQty ?? 0) + line.quantity,
    });
  }

  const results: BulkAvailabilityLineResult[] = [];
  let hasShortfall = false;
  let hasLow = false;

  for (const req of grouped.values()) {
    const matching = variants.filter(
      (v) =>
        v.colorCode?.toLowerCase() === req.color &&
        v.fitCode?.toLowerCase() === req.fit &&
        v.sizeCode?.toUpperCase() === req.size
    );
    const totalAvailable = matching.reduce((sum, v) => sum + v.availableQty, 0);

    let status: BulkAvailabilityLineResult["status"] = "IN_STOCK";
    if (matching.length === 0) {
      status = "CHECK_REQUIRED";
      hasShortfall = true;
    } else if (totalAvailable <= 0) {
      status = "OUT_OF_STOCK";
      hasShortfall = true;
    } else if (totalAvailable < req.requestedQty) {
      status = "CHECK_REQUIRED";
      hasShortfall = true;
    } else if (totalAvailable < req.requestedQty + 10) {
      status = "LOW_STOCK";
      hasLow = true;
    }

    results.push({
      color: req.color,
      fit: req.fit,
      size: req.size,
      requestedQty: req.requestedQty,
      status,
      ...(mode === "admin" ? { availableQty: totalAvailable } : {}),
    });
  }

  return {
    overallStatus: hasShortfall ? "CHECK_REQUIRED" : hasLow ? "PARTIAL" : "READY",
    lines: results,
    note: "Availability check does not reserve stock. Stock is allocated only when an order is confirmed.",
  };
}
