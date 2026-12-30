export const ORDER_STATUSES = [
  "RECEIVED",
  "CONFIRMED",
  "PRINTING",
  "READY",
  "SHIPPED",
  "DELIVERED",
  "CANCELLED",
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const ORDER_STATUS_META: Record<
  OrderStatus,
  { label: string; description: string; badgeClass: string }
> = {
  RECEIVED: {
    label: "Received",
    description: "Order enquiry logged. Awaiting WhatsApp review & artwork verification.",
    badgeClass: "bg-zinc-900 text-off-white border-zinc-700",
  },
  CONFIRMED: {
    label: "Confirmed",
    description: "Final pricing, fit/size, and DTF artwork approved for production.",
    badgeClass: "bg-acid-lime text-obsidian border-acid-lime-dark",
  },
  PRINTING: {
    label: "Printing",
    description: "Queued on DTF roll printer and undergoing heat application & QC.",
    badgeClass: "bg-amber-400 text-obsidian border-amber-500",
  },
  READY: {
    label: "Ready",
    description: "Finished garment inspected and packed for dispatch.",
    badgeClass: "bg-sky-400 text-obsidian border-sky-500",
  },
  SHIPPED: {
    label: "Shipped",
    description: "Handed over to shipping carrier.",
    badgeClass: "bg-indigo-500 text-white border-indigo-600",
  },
  DELIVERED: {
    label: "Delivered",
    description: "Order delivered to customer.",
    badgeClass: "bg-emerald-500 text-obsidian border-emerald-600",
  },
  CANCELLED: {
    label: "Cancelled",
    description: "This order was cancelled. Contact us on WhatsApp if you have questions.",
    badgeClass: "bg-red-600 text-white border-red-700",
  },
};

/**
 * Allowed order status moves. Forward-only along the production line,
 * one step back allowed for corrections, and cancellation allowed until
 * the parcel is shipped. DELIVERED and CANCELLED are final.
 */
export const ORDER_STATUS_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  RECEIVED: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["PRINTING", "RECEIVED", "CANCELLED"],
  PRINTING: ["READY", "CONFIRMED", "CANCELLED"],
  READY: ["SHIPPED", "PRINTING", "CANCELLED"],
  SHIPPED: ["DELIVERED", "READY"],
  DELIVERED: [],
  CANCELLED: [],
};

export function isAllowedOrderTransition(from: string, to: string): boolean {
  if (from === to) return true;
  const allowed = ORDER_STATUS_TRANSITIONS[from as OrderStatus];
  return !!allowed && (allowed as readonly string[]).includes(to);
}

export const PAYMENT_STATUSES = [
  "UNPAID",
  "PENDING_CONFIRMATION",
  "PAID",
] as const;

export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const QC_STATUSES = [
  "PENDING_REVIEW",
  "APPROVED",
  "NEEDS_REVISION",
  "REJECTED",
  "EXPORTED_FOR_PRINT",
] as const;

export type QcStatus = (typeof QC_STATUSES)[number];

export const ENQUIRY_STATUSES = [
  "NEW",
  "IN_REVIEW",
  "QUOTED",
  "CLOSED",
] as const;

export type EnquiryStatus = (typeof ENQUIRY_STATUSES)[number];

export const ADMIN_ROLES = [
  "SUPER_ADMIN",
  "ADMIN",
  "PRODUCTION_MANAGER",
] as const;

export type AdminRole = (typeof ADMIN_ROLES)[number];

export const CUSTOMIZER_FONTS = [
  { id: "Space Grotesk", label: "Space Grotesk (Editorial)", css: "'Space Grotesk', sans-serif" },
  { id: "Inter", label: "Inter (Clean Sans)", css: "'Inter', sans-serif" },
  { id: "JetBrains Mono", label: "JetBrains Mono (Technical)", css: "'JetBrains Mono', monospace" },
  { id: "Impact", label: "Heavy Display (Streetwear)", css: "Impact, 'Arial Black', sans-serif" },
  { id: "Georgia", label: "Classic Serif", css: "Georgia, serif" },
] as const;

export const CM_PER_INCH = 2.54;

/** Minimum total shirts for a custom bulk order across all colours and sizes combined. */
export const CUSTOM_BULK_MIN_SHIRTS = 10;

export const PRODUCTION_STAGES = [
  "QUEUED",
  "ARTWORK_QC",
  "READY_TO_PRINT",
  "PRINTING",
  "HEAT_PRESS",
  "FINAL_QC",
  "PACKED",
] as const;

export type ProductionStage = (typeof PRODUCTION_STAGES)[number];

export const PRODUCTION_METHODS = [
  "DTF_ROLL",
  "DTF_SHEET",
  "SCREEN_PRINT",
  "EMBROIDERY",
] as const;

export type ProductionMethod = (typeof PRODUCTION_METHODS)[number];

export const PRODUCTION_METHOD_LABELS: Record<ProductionMethod, string> = {
  DTF_ROLL: "DTF Roll Print",
  DTF_SHEET: "DTF Cut Sheet",
  SCREEN_PRINT: "Screen Print",
  EMBROIDERY: "Embroidery",
};

