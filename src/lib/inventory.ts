export const INVENTORY_CATEGORIES = [
  "FINISHED_PRODUCT",
  "BLANK_GARMENT",
  "PRODUCTION_MATERIAL",
  "PACKAGING",
] as const;

export type InventoryCategory = (typeof INVENTORY_CATEGORIES)[number];

export const INVENTORY_CATEGORY_LABELS: Record<InventoryCategory, string> = {
  FINISHED_PRODUCT: "Finished Product",
  BLANK_GARMENT: "Blank Garment",
  PRODUCTION_MATERIAL: "Production Material",
  PACKAGING: "Packaging",
};

export const INVENTORY_UNITS = [
  "pcs",
  "meters",
  "ml",
  "kg",
  "rolls",
  "sheets",
  "packs",
] as const;

export type InventoryUnit = (typeof INVENTORY_UNITS)[number];

export const STOCK_STATUSES = [
  "IN_STOCK",
  "LOW_STOCK",
  "OUT_OF_STOCK",
  "DISCONTINUED",
] as const;

export type StockStatus = (typeof STOCK_STATUSES)[number];

export const STOCK_MOVEMENT_TYPES = [
  "INITIAL_STOCK",
  "STOCK_RECEIVED",
  "STOCK_ADD",
  "STOCK_DEDUCT",
  "MANUAL_ADJUST",
  "RESERVE",
  "RELEASE",
  "ORDER_RESERVE",
  "ORDER_CANCEL_RELEASE",
  "PRODUCTION_ALLOCATE",
  "PRODUCTION_CONSUME",
  "DAMAGED",
  "RETURNED",
  "RECONCILE",
] as const;

export type StockMovementType = (typeof STOCK_MOVEMENT_TYPES)[number];

export const STOCK_MOVEMENT_LABELS: Record<StockMovementType, string> = {
  INITIAL_STOCK: "Initial Stock",
  STOCK_RECEIVED: "Stock Received",
  STOCK_ADD: "Stock Added",
  STOCK_DEDUCT: "Stock Deducted",
  MANUAL_ADJUST: "Manual Adjustment",
  RESERVE: "Reserved",
  RELEASE: "Reservation Released",
  ORDER_RESERVE: "Order Allocation",
  ORDER_CANCEL_RELEASE: "Order Cancel Restock",
  PRODUCTION_ALLOCATE: "Production Allocated",
  PRODUCTION_CONSUME: "Production Consumed",
  DAMAGED: "Damaged / Rejected",
  RETURNED: "Customer Return",
  RECONCILE: "Stock Reconciliation",
};

export const PURCHASE_ORDER_STATUSES = [
  "ORDERED",
  "PARTIAL",
  "RECEIVED",
  "CANCELLED",
] as const;

export type PurchaseOrderStatus = (typeof PURCHASE_ORDER_STATUSES)[number];

// AuditLog action constants (zero-schema persistence compatible with SQLite + mock DB)
export const INV_ITEM_UPSERT_ACTION = "INVENTORY_ITEM_UPSERTED";
export const INV_META_UPDATE_ACTION = "INVENTORY_META_UPDATED";
export const INV_MOVEMENT_ACTION = "INVENTORY_MOVEMENT_RECORDED";
export const INV_SUPPLIER_UPSERT_ACTION = "INVENTORY_SUPPLIER_UPSERTED";
export const INV_PO_UPSERT_ACTION = "INVENTORY_PO_UPSERTED";

export interface InventoryItem {
  id: string;
  sku: string;
  name: string;
  category: InventoryCategory;
  source: "VARIANT" | "CUSTOM";
  productId: string | null;
  productName: string | null;
  variantId: string | null;
  colorCode: string | null;
  colorName: string | null;
  fitCode: string | null;
  fitName: string | null;
  sizeCode: string | null;
  unit: InventoryUnit;
  physicalQty: number;
  reservedQty: number;
  availableQty: number;
  committedQty: number;
  damagedQty: number;
  reorderThreshold: number;
  reorderQty: number;
  status: StockStatus;
  unitCostMinor: number | null;
  supplierId: string | null;
  supplierName: string | null;
  location: string;
  notes: string;
  active: boolean;
  updatedAt: string;
}

export interface StockMovementRecord {
  id: string;
  itemId: string;
  sku: string;
  itemName: string;
  type: StockMovementType;
  quantity: number;
  beforePhysical: number;
  afterPhysical: number;
  beforeReserved: number;
  afterReserved: number;
  beforeDamaged: number;
  afterDamaged: number;
  referenceType: string | null;
  referenceId: string | null;
  idempotencyKey: string | null;
  reason: string;
  actorEmail: string;
  createdAt: string;
}

export interface InventorySupplier {
  id: string;
  name: string;
  contactPerson: string;
  phone: string;
  email: string;
  leadTimeDays: number | null;
  notes: string;
  active: boolean;
  updatedAt: string;
}

export interface PurchaseOrderLine {
  itemId: string;
  sku: string;
  itemName: string;
  unit: InventoryUnit;
  expectedQty: number;
  receivedQty: number;
  damagedQty: number;
  unitCostMinor: number | null;
}

export interface PurchaseOrder {
  id: string;
  reference: string;
  supplierId: string | null;
  supplierName: string;
  status: PurchaseOrderStatus;
  lines: PurchaseOrderLine[];
  expectedDate: string | null;
  lastReceivedAt: string | null;
  notes: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface InventoryOverviewMetrics {
  totalItems: number;
  totalPhysicalUnits: number;
  totalAvailableUnits: number;
  totalReservedUnits: number;
  totalDamagedUnits: number;
  lowStockCount: number;
  outOfStockCount: number;
  valuationMinor: number;
  valuedItemsCount: number;
  unvaluedItemsCount: number;
  categoryCounts: Record<InventoryCategory, number>;
}

export interface ReorderSuggestion {
  itemId: string;
  sku: string;
  name: string;
  category: InventoryCategory;
  unit: InventoryUnit;
  availableQty: number;
  reorderThreshold: number;
  suggestedOrderQty: number;
  supplierName: string | null;
  status: StockStatus;
  estimatedCostMinor: number | null;
  basis: string;
}

export interface StudioMaterialTemplate {
  id: string;
  sku: string;
  name: string;
  category: InventoryCategory;
  unit: InventoryUnit;
  reorderThreshold: number;
  reorderQty: number;
  location: string;
  notes: string;
}

export const STUDIO_MATERIAL_TEMPLATES: StudioMaterialTemplate[] = [
  {
    id: "mat_dtf_film_roll",
    sku: "MAT-DTF-FILM-ROLL",
    name: "DTF Transfer Film Roll",
    category: "PRODUCTION_MATERIAL",
    unit: "meters",
    reorderThreshold: 25,
    reorderQty: 100,
    location: "Print Bay A",
    notes: "Template registered at 0 qty — record actual roll length via Stock Receiving.",
  },
  {
    id: "mat_dtf_ink_white",
    sku: "MAT-DTF-INK-WHT",
    name: "DTF White Pigment Ink",
    category: "PRODUCTION_MATERIAL",
    unit: "ml",
    reorderThreshold: 500,
    reorderQty: 2000,
    location: "Ink Cabinet",
    notes: "Template registered at 0 qty — confirm bottle volume on arrival.",
  },
  {
    id: "mat_dtf_ink_cmyk",
    sku: "MAT-DTF-INK-CMYK",
    name: "DTF CMYK Ink Set",
    category: "PRODUCTION_MATERIAL",
    unit: "ml",
    reorderThreshold: 500,
    reorderQty: 1000,
    location: "Ink Cabinet",
    notes: "Template registered at 0 qty.",
  },
  {
    id: "mat_dtf_powder",
    sku: "MAT-DTF-POWDER",
    name: "Hot-Melt Adhesive Powder",
    category: "PRODUCTION_MATERIAL",
    unit: "kg",
    reorderThreshold: 2,
    reorderQty: 5,
    location: "Curing Station",
    notes: "Template registered at 0 qty.",
  },
  {
    id: "pkg_polybag_mailer",
    sku: "PKG-MAILER-BAG",
    name: "Tamper-Proof Courier Mailer Bags",
    category: "PACKAGING",
    unit: "pcs",
    reorderThreshold: 50,
    reorderQty: 250,
    location: "Packing Bench",
    notes: "Template registered at 0 qty.",
  },
  {
    id: "pkg_neck_label",
    sku: "PKG-NECK-LABEL",
    name: "VYBEX Woven Neck Labels",
    category: "PACKAGING",
    unit: "pcs",
    reorderThreshold: 100,
    reorderQty: 500,
    location: "Finishing Drawer",
    notes: "Template registered at 0 qty.",
  },
];

export const DEFAULT_REORDER_THRESHOLD = 15;
export const DEFAULT_REORDER_QTY = 50;

export function deriveStockStatus(
  availableQty: number,
  reorderThreshold: number,
  active: boolean
): StockStatus {
  if (!active) return "DISCONTINUED";
  if (availableQty <= 0) return "OUT_OF_STOCK";
  if (availableQty <= Math.max(0, reorderThreshold)) return "LOW_STOCK";
  return "IN_STOCK";
}

export interface StockStateSnapshot {
  physicalQty: number;
  reservedQty: number;
  damagedQty: number;
}

export interface MovementTransitionResult {
  ok: true;
  before: StockStateSnapshot;
  after: StockStateSnapshot;
  appliedQuantity: number;
}

export interface MovementTransitionError {
  ok: false;
  error: string;
}

/**
 * Pure atomic stock state transition rules.
 * Guarantees physicalQty >= 0, reservedQty >= 0, damagedQty >= 0,
 * and prevents releasing more than currently reserved.
 */
export function applyMovementDelta(
  current: StockStateSnapshot,
  type: StockMovementType,
  rawQty: number
): MovementTransitionResult | MovementTransitionError {
  const qty = Number(rawQty);
  if (!Number.isFinite(qty)) {
    return { ok: false, error: "Quantity must be a valid number." };
  }
  const before: StockStateSnapshot = {
    physicalQty: Math.max(0, current.physicalQty),
    reservedQty: Math.max(0, current.reservedQty),
    damagedQty: Math.max(0, current.damagedQty),
  };

  let physical = before.physicalQty;
  let reserved = before.reservedQty;
  let damaged = before.damagedQty;
  const absQty = Math.abs(Math.round(qty * 100) / 100);

  switch (type) {
    case "INITIAL_STOCK":
    case "STOCK_RECEIVED":
    case "STOCK_ADD":
    case "RETURNED": {
      if (absQty <= 0) return { ok: false, error: "Quantity must be greater than zero." };
      physical += absQty;
      break;
    }
    case "STOCK_DEDUCT":
    case "PRODUCTION_CONSUME": {
      if (absQty <= 0) return { ok: false, error: "Quantity must be greater than zero." };
      if (physical - absQty < 0) {
        return {
          ok: false,
          error: `Insufficient physical stock (${physical} on hand, requested ${absQty}).`,
        };
      }
      physical -= absQty;
      // If consuming stock that was previously reserved/allocated, trim reserved floor safely
      if (reserved > physical) {
        reserved = physical;
      }
      break;
    }
    case "ORDER_RESERVE": {
      if (absQty <= 0) return { ok: false, error: "Quantity must be greater than zero." };
      if (physical - absQty < 0) {
        return {
          ok: false,
          error: `Insufficient physical stock for order allocation (${physical} available, requested ${absQty}).`,
        };
      }
      physical -= absQty;
      if (reserved > physical) reserved = physical;
      break;
    }
    case "ORDER_CANCEL_RELEASE": {
      if (absQty <= 0) return { ok: false, error: "Quantity must be greater than zero." };
      physical += absQty;
      break;
    }
    case "RESERVE":
    case "PRODUCTION_ALLOCATE": {
      if (absQty <= 0) return { ok: false, error: "Quantity must be greater than zero." };
      const available = Math.max(0, physical - reserved);
      if (absQty > available) {
        return {
          ok: false,
          error: `Cannot reserve ${absQty}; only ${available} available.`,
        };
      }
      reserved += absQty;
      break;
    }
    case "RELEASE": {
      if (absQty <= 0) return { ok: false, error: "Quantity must be greater than zero." };
      if (absQty > reserved) {
        return {
          ok: false,
          error: `Cannot release ${absQty}; only ${reserved} currently reserved.`,
        };
      }
      reserved -= absQty;
      break;
    }
    case "DAMAGED": {
      if (absQty <= 0) return { ok: false, error: "Quantity must be greater than zero." };
      if (physical - absQty < 0) {
        return {
          ok: false,
          error: `Cannot mark ${absQty} damaged; only ${physical} on hand.`,
        };
      }
      physical -= absQty;
      damaged += absQty;
      if (reserved > physical) reserved = physical;
      break;
    }
    case "MANUAL_ADJUST": {
      const signed = Math.round(qty * 100) / 100;
      if (signed === 0) {
        return { ok: false, error: "Adjustment quantity cannot be zero." };
      }
      if (physical + signed < 0) {
        return {
          ok: false,
          error: `Adjustment would result in negative stock (${physical} + ${signed}).`,
        };
      }
      physical += signed;
      if (reserved > physical) reserved = physical;
      return {
        ok: true,
        before,
        after: {
          physicalQty: Math.round(physical * 100) / 100,
          reservedQty: Math.round(reserved * 100) / 100,
          damagedQty: Math.round(damaged * 100) / 100,
        },
        appliedQuantity: signed,
      };
    }
    case "RECONCILE": {
      const targetPhysical = Math.round(qty * 100) / 100;
      if (targetPhysical < 0) {
        return { ok: false, error: "Reconciled physical count cannot be negative." };
      }
      const delta = Math.round((targetPhysical - physical) * 100) / 100;
      physical = targetPhysical;
      if (reserved > physical) reserved = physical;
      return {
        ok: true,
        before,
        after: {
          physicalQty: physical,
          reservedQty: Math.round(reserved * 100) / 100,
          damagedQty: Math.round(damaged * 100) / 100,
        },
        appliedQuantity: delta,
      };
    }
  }

  return {
    ok: true,
    before,
    after: {
      physicalQty: Math.round(physical * 100) / 100,
      reservedQty: Math.round(reserved * 100) / 100,
      damagedQty: Math.round(damaged * 100) / 100,
    },
    appliedQuantity: absQty,
  };
}

export function computeInventoryOverview(items: InventoryItem[]): InventoryOverviewMetrics {
  const categoryCounts: Record<InventoryCategory, number> = {
    FINISHED_PRODUCT: 0,
    BLANK_GARMENT: 0,
    PRODUCTION_MATERIAL: 0,
    PACKAGING: 0,
  };

  let totalPhysicalUnits = 0;
  let totalAvailableUnits = 0;
  let totalReservedUnits = 0;
  let totalDamagedUnits = 0;
  let lowStockCount = 0;
  let outOfStockCount = 0;
  let valuationMinor = 0;
  let valuedItemsCount = 0;
  let unvaluedItemsCount = 0;

  for (const item of items) {
    categoryCounts[item.category] = (categoryCounts[item.category] ?? 0) + 1;
    totalPhysicalUnits += item.physicalQty;
    totalAvailableUnits += item.availableQty;
    totalReservedUnits += item.reservedQty;
    totalDamagedUnits += item.damagedQty;
    if (item.status === "LOW_STOCK") lowStockCount++;
    if (item.status === "OUT_OF_STOCK") outOfStockCount++;
    if (item.unitCostMinor !== null && Number.isFinite(item.unitCostMinor) && item.unitCostMinor >= 0) {
      valuationMinor += Math.round(item.physicalQty * item.unitCostMinor);
      valuedItemsCount++;
    } else {
      unvaluedItemsCount++;
    }
  }

  return {
    totalItems: items.length,
    totalPhysicalUnits: Math.round(totalPhysicalUnits * 100) / 100,
    totalAvailableUnits: Math.round(totalAvailableUnits * 100) / 100,
    totalReservedUnits: Math.round(totalReservedUnits * 100) / 100,
    totalDamagedUnits: Math.round(totalDamagedUnits * 100) / 100,
    lowStockCount,
    outOfStockCount,
    valuationMinor,
    valuedItemsCount,
    unvaluedItemsCount,
    categoryCounts,
  };
}

export function buildReorderSuggestions(items: InventoryItem[]): ReorderSuggestion[] {
  return items
    .filter((i) => i.active && (i.status === "OUT_OF_STOCK" || i.status === "LOW_STOCK"))
    .map((item) => {
      const targetBuffer = Math.max(item.reorderThreshold * 2, item.reorderQty);
      const shortfall = Math.max(0, targetBuffer - item.availableQty);
      const suggestedOrderQty = Math.max(item.reorderQty, Math.ceil(shortfall));
      const estimatedCostMinor =
        item.unitCostMinor !== null ? Math.round(suggestedOrderQty * item.unitCostMinor) : null;
      return {
        itemId: item.id,
        sku: item.sku,
        name: item.name,
        category: item.category,
        unit: item.unit,
        availableQty: item.availableQty,
        reorderThreshold: item.reorderThreshold,
        suggestedOrderQty,
        supplierName: item.supplierName,
        status: item.status,
        estimatedCostMinor,
        basis: `Threshold-based suggestion (${item.availableQty} available ≤ ${item.reorderThreshold} min).`,
      };
    })
    .sort((a, b) => {
      if (a.status !== b.status) {
        return a.status === "OUT_OF_STOCK" ? -1 : 1;
      }
      return a.availableQty - b.availableQty;
    });
}

export function buildPurchaseRef(date = new Date(), suffix?: string): string {
  const yyyy = date.getUTCFullYear();
  const mm = String(date.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(date.getUTCDate()).padStart(2, "0");
  const tail = (suffix ?? Math.random().toString(36).slice(2, 6)).toUpperCase().slice(0, 6);
  return `PO-${yyyy}${mm}${dd}-${tail}`;
}

function csvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return "";
  let s = String(value);
  if (/^[=+\-@\t\r]/.test(s)) {
    s = `'${s}`;
  }
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function inventoryItemsToCsv(items: InventoryItem[]): string {
  const header = [
    "SKU",
    "Name",
    "Category",
    "Colour",
    "Fit",
    "Size",
    "Unit",
    "Physical Qty",
    "Reserved Qty",
    "Available Qty",
    "Damaged Qty",
    "Reorder Threshold",
    "Status",
    "Unit Cost (Minor)",
    "Supplier",
    "Location",
  ];
  const rows = items.map((i) =>
    [
      i.sku,
      i.name,
      INVENTORY_CATEGORY_LABELS[i.category],
      i.colorName ?? "",
      i.fitName ?? "",
      i.sizeCode ?? "",
      i.unit,
      i.physicalQty,
      i.reservedQty,
      i.availableQty,
      i.damagedQty,
      i.reorderThreshold,
      i.status,
      i.unitCostMinor ?? "",
      i.supplierName ?? "",
      i.location,
    ]
      .map(csvCell)
      .join(",")
  );
  return [header.join(","), ...rows].join("\n");
}

export function movementsToCsv(movements: StockMovementRecord[]): string {
  const header = [
    "Timestamp",
    "SKU",
    "Item",
    "Type",
    "Quantity",
    "Before Physical",
    "After Physical",
    "Before Reserved",
    "After Reserved",
    "Before Damaged",
    "After Damaged",
    "Reference",
    "Reason",
    "Actor",
  ];
  const rows = movements.map((m) =>
    [
      m.createdAt,
      m.sku,
      m.itemName,
      STOCK_MOVEMENT_LABELS[m.type],
      m.quantity,
      m.beforePhysical,
      m.afterPhysical,
      m.beforeReserved,
      m.afterReserved,
      m.beforeDamaged,
      m.afterDamaged,
      m.referenceId ? `${m.referenceType ?? "REF"}:${m.referenceId}` : "",
      m.reason,
      m.actorEmail,
    ]
      .map(csvCell)
      .join(",")
  );
  return [header.join(","), ...rows].join("\n");
}
