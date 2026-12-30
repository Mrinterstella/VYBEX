import {
  PRODUCTION_METHODS,
  PRODUCTION_STAGES,
  type ProductionMethod,
  type ProductionStage,
} from "@/lib/constants";

export interface ProductionStageConfig {
  stage: ProductionStage;
  label: string;
  description: string;
  wipLimit: number;
  slaHours: number;
  enabled: boolean;
}

export interface ProductionOperator {
  id: string;
  name: string;
  role: string;
  active: boolean;
}

export interface OrderProductionMeta {
  orderId: string;
  stage: ProductionStage;
  productionMethod: ProductionMethod;
  assignedOperatorId: string | null;
  assignedOperatorLabel: string | null;
  rollBatchCode: string;
  internalNotes: string;
  updatedAt: string;
}

export interface KanbanCardDTO {
  orderId: string;
  reference: string;
  orderStatus: string;
  stage: ProductionStage;
  productionMethod: ProductionMethod;
  assignedOperatorId: string | null;
  assignedOperatorLabel: string | null;
  rollBatchCode: string;
  itemCount: number;
  jobCount: number;
  qcPendingCount: number;
  qcApprovedCount: number;
  hasWarning: boolean;
  updatedAt: string;
}

export const DEFAULT_PRODUCTION_STAGE_CONFIGS: ProductionStageConfig[] = [
  {
    stage: "QUEUED",
    label: "Queued",
    description: "Confirmed orders awaiting pre-press intake.",
    wipLimit: 25,
    slaHours: 12,
    enabled: true,
  },
  {
    stage: "ARTWORK_QC",
    label: "Artwork QC",
    description: "DPI, transparency, contrast, and rights verification.",
    wipLimit: 20,
    slaHours: 12,
    enabled: true,
  },
  {
    stage: "READY_TO_PRINT",
    label: "Ready to Print",
    description: "Approved production PNGs nested onto roll batch.",
    wipLimit: 20,
    slaHours: 24,
    enabled: true,
  },
  {
    stage: "PRINTING",
    label: "Printing",
    description: "Active DTF roll printing and powder curing.",
    wipLimit: 12,
    slaHours: 24,
    enabled: true,
  },
  {
    stage: "HEAT_PRESS",
    label: "Heat Press",
    description: "Garment alignment, pressing, and film peel.",
    wipLimit: 12,
    slaHours: 18,
    enabled: true,
  },
  {
    stage: "FINAL_QC",
    label: "Final QC",
    description: "Print adhesion, colour accuracy, and garment check.",
    wipLimit: 15,
    slaHours: 12,
    enabled: true,
  },
  {
    stage: "PACKED",
    label: "Packed",
    description: "Folded, bagged, and ready for carrier handover.",
    wipLimit: 40,
    slaHours: 24,
    enabled: true,
  },
];

export const ALLOWED_PRODUCTION_TRANSITIONS: Record<
  ProductionStage,
  readonly ProductionStage[]
> = {
  QUEUED: ["ARTWORK_QC"],
  ARTWORK_QC: ["READY_TO_PRINT", "QUEUED"],
  READY_TO_PRINT: ["PRINTING", "ARTWORK_QC"],
  PRINTING: ["HEAT_PRESS", "READY_TO_PRINT"],
  HEAT_PRESS: ["FINAL_QC", "PRINTING"],
  FINAL_QC: ["PACKED", "HEAT_PRESS", "ARTWORK_QC"],
  PACKED: ["FINAL_QC"],
};

export function isProductionStage(value: string): value is ProductionStage {
  return (PRODUCTION_STAGES as readonly string[]).includes(value);
}

export function isProductionMethod(value: string): value is ProductionMethod {
  return (PRODUCTION_METHODS as readonly string[]).includes(value);
}

export function getValidTargetStages(from: ProductionStage): ProductionStage[] {
  return [...(ALLOWED_PRODUCTION_TRANSITIONS[from] ?? [])];
}

export function canMoveProductionStage(
  from: ProductionStage,
  to: ProductionStage
): boolean {
  if (from === to) return true;
  return (ALLOWED_PRODUCTION_TRANSITIONS[from] ?? []).includes(to);
}

/** Map legacy Order.status to an initial production stage when no explicit stage exists yet. */
export function inferInitialStageFromOrderStatus(status: string): ProductionStage {
  switch (status) {
    case "PRINTING":
      return "PRINTING";
    case "READY":
      return "PACKED";
    case "SHIPPED":
    case "DELIVERED":
      return "PACKED";
    case "CONFIRMED":
      return "ARTWORK_QC";
    default:
      return "QUEUED";
  }
}

/**
 * Audit Fix #2: Only log a production method change when the new value
 * genuinely differs from the persisted value.
 */
export function shouldLogProductionMethodChange(
  previousMethod: ProductionMethod,
  nextMethod?: ProductionMethod | null
): boolean {
  if (!nextMethod) return false;
  return previousMethod !== nextMethod;
}

/**
 * Audit Fix #3: Preserve an existing (even inactive) operator assignment when
 * unrelated fields are saved. Only change/clear when the request explicitly
 * supplies `assignedOperatorId` (including `null` to intentionally unassign).
 */
export function resolveNextOperatorAssignment(
  existing: { id: string | null; label: string | null },
  patch: {
    assignedOperatorId?: string | null;
    explicitOperatorChange?: boolean;
  },
  directory: ProductionOperator[]
): { id: string | null; label: string | null } {
  // Omitted field or non-explicit update => always preserve existing assignment (even if inactive).
  if (patch.assignedOperatorId === undefined && !patch.explicitOperatorChange) {
    return existing;
  }
  if (patch.assignedOperatorId === null || patch.assignedOperatorId === "") {
    return { id: null, label: null };
  }
  if (patch.assignedOperatorId === existing.id) {
    return existing;
  }
  const match = directory.find((op) => op.id === patch.assignedOperatorId);
  if (!match) {
    return existing;
  }
  return {
    id: match.id,
    label: match.active ? match.name : `${match.name} (Inactive)`,
  };
}

/**
 * Audit Fix #5: Do not pretend roll width is 58 cm before settings have loaded.
 */
export function resolveRollWidthCm(
  setting: { dtfRollWidthCm?: number | null } | null | undefined
): number | null {
  const value = setting?.dtfRollWidthCm;
  if (typeof value === "number" && Number.isFinite(value) && value > 0) {
    return value;
  }
  return null;
}

/**
 * Audit Fix #6: Strip all customer PII from production Kanban / legacy job payloads.
 */
export function toKanbanCardDTO(input: {
  order: {
    id: string;
    reference: string;
    status: string;
    updatedAt: Date | string;
    items: Array<{
      id: string;
      productionJobs: Array<{
        id: string;
        qcStatus: string;
        transparencyWarning: string | null;
        contrastWarning: string | null;
        rollBatchCode: string | null;
      }>;
    }>;
  };
  meta: OrderProductionMeta;
}): KanbanCardDTO {
  const jobs = input.order.items.flatMap((i) => i.productionJobs);
  const qcPendingCount = jobs.filter(
    (j) => j.qcStatus === "PENDING_REVIEW" || j.qcStatus === "NEEDS_REVISION"
  ).length;
  const qcApprovedCount = jobs.filter(
    (j) => j.qcStatus === "APPROVED" || j.qcStatus === "EXPORTED_FOR_PRINT"
  ).length;
  const hasWarning = jobs.some(
    (j) => Boolean(j.transparencyWarning) || Boolean(j.contrastWarning)
  );
  const firstBatch = jobs.find((j) => Boolean(j.rollBatchCode))?.rollBatchCode ?? "";

  return {
    orderId: input.order.id,
    reference: input.order.reference,
    orderStatus: input.order.status,
    stage: input.meta.stage,
    productionMethod: input.meta.productionMethod,
    assignedOperatorId: input.meta.assignedOperatorId,
    assignedOperatorLabel: input.meta.assignedOperatorLabel,
    rollBatchCode: input.meta.rollBatchCode || firstBatch,
    itemCount: input.order.items.length,
    jobCount: jobs.length,
    qcPendingCount,
    qcApprovedCount,
    hasWarning,
    updatedAt:
      input.meta.updatedAt ||
      (input.order.updatedAt instanceof Date
        ? input.order.updatedAt.toISOString()
        : String(input.order.updatedAt)),
  };
}

export function sanitizeLegacyJobForProduction<
  T extends {
    orderItem: {
      order: Record<string, unknown>;
      [key: string]: unknown;
    };
    [key: string]: unknown;
  },
>(job: T) {
  const { order, ...restItem } = job.orderItem;
  return {
    ...job,
    orderItem: {
      ...restItem,
      order: {
        id: String(order.id ?? ""),
        reference: String(order.reference ?? ""),
        status: String(order.status ?? ""),
      },
    },
  };
}

export const STAGE_CONFIG_AUDIT_ACTION = "PRODUCTION_STAGE_CONFIG_UPDATED";
export const ORDER_PROD_META_AUDIT_ACTION = "ORDER_PRODUCTION_META_UPDATED";
export const ORDER_PROD_METHOD_AUDIT_ACTION = "ORDER_PRODUCTION_METHOD_CHANGED";
export const ORDER_PROD_STAGE_AUDIT_ACTION = "ORDER_PRODUCTION_STAGE_MOVED";

export function parseStageConfigs(raw?: string | null): ProductionStageConfig[] {
  if (!raw) return DEFAULT_PRODUCTION_STAGE_CONFIGS;
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return DEFAULT_PRODUCTION_STAGE_CONFIGS;
    const byStage = new Map<ProductionStage, ProductionStageConfig>();
    for (const def of DEFAULT_PRODUCTION_STAGE_CONFIGS) {
      byStage.set(def.stage, { ...def });
    }
    for (const entry of parsed) {
      if (!entry || typeof entry !== "object") continue;
      const e = entry as Record<string, unknown>;
      if (typeof e.stage !== "string" || !isProductionStage(e.stage)) continue;
      const base = byStage.get(e.stage)!;
      byStage.set(e.stage, {
        stage: e.stage,
        label:
          typeof e.label === "string" && e.label.trim().length >= 2
            ? e.label.trim().slice(0, 40)
            : base.label,
        description:
          typeof e.description === "string"
            ? e.description.trim().slice(0, 140)
            : base.description,
        wipLimit:
          typeof e.wipLimit === "number" && e.wipLimit >= 1 && e.wipLimit <= 500
            ? Math.round(e.wipLimit)
            : base.wipLimit,
        slaHours:
          typeof e.slaHours === "number" && e.slaHours >= 1 && e.slaHours <= 720
            ? Math.round(e.slaHours)
            : base.slaHours,
        enabled: typeof e.enabled === "boolean" ? e.enabled : base.enabled,
      });
    }
    return PRODUCTION_STAGES.map((s) => byStage.get(s)!);
  } catch {
    return DEFAULT_PRODUCTION_STAGE_CONFIGS;
  }
}

export function buildDefaultOrderProductionMeta(order: {
  id: string;
  status: string;
  updatedAt: Date | string;
}): OrderProductionMeta {
  return {
    orderId: order.id,
    stage: inferInitialStageFromOrderStatus(order.status),
    productionMethod: "DTF_ROLL",
    assignedOperatorId: null,
    assignedOperatorLabel: null,
    rollBatchCode: "",
    internalNotes: "",
    updatedAt:
      order.updatedAt instanceof Date
        ? order.updatedAt.toISOString()
        : String(order.updatedAt),
  };
}
