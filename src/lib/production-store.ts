import { prisma } from "@/lib/db";
import { recordAuditLog } from "@/lib/logger";
import {
  DEFAULT_PRODUCTION_STAGE_CONFIGS,
  ORDER_PROD_META_AUDIT_ACTION,
  ORDER_PROD_METHOD_AUDIT_ACTION,
  ORDER_PROD_STAGE_AUDIT_ACTION,
  STAGE_CONFIG_AUDIT_ACTION,
  buildDefaultOrderProductionMeta,
  isProductionMethod,
  isProductionStage,
  parseStageConfigs,
  type OrderProductionMeta,
  type ProductionOperator,
  type ProductionStageConfig,
} from "@/lib/production-workflow";

const STAGE_CONFIG_ENTITY_TYPE = "ProductionStageConfig";
const STAGE_CONFIG_ENTITY_ID = "default";
const ORDER_PROD_ENTITY_TYPE = "OrderProduction";

function safeParseJson(raw: string | null | undefined): Record<string, unknown> {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === "object"
      ? (parsed as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
}

export async function getProductionStageConfigs(): Promise<ProductionStageConfig[]> {
  try {
    const latest = await prisma.auditLog.findFirst({
      where: {
        action: STAGE_CONFIG_AUDIT_ACTION,
        entityType: STAGE_CONFIG_ENTITY_TYPE,
        entityId: STAGE_CONFIG_ENTITY_ID,
      },
      orderBy: { createdAt: "desc" },
    });
    if (!latest) return DEFAULT_PRODUCTION_STAGE_CONFIGS;
    const details = safeParseJson(latest.detailsJson);
    const stagesRaw = Array.isArray(details.stages)
      ? JSON.stringify(details.stages)
      : null;
    return parseStageConfigs(stagesRaw);
  } catch {
    return DEFAULT_PRODUCTION_STAGE_CONFIGS;
  }
}

export async function saveProductionStageConfigs(
  stages: ProductionStageConfig[],
  actor: { sub: string; email: string }
): Promise<ProductionStageConfig[]> {
  const normalized = parseStageConfigs(JSON.stringify(stages));
  await recordAuditLog({
    actorId: actor.sub,
    actorEmail: actor.email,
    action: STAGE_CONFIG_AUDIT_ACTION,
    entityType: STAGE_CONFIG_ENTITY_TYPE,
    entityId: STAGE_CONFIG_ENTITY_ID,
    details: { stages: normalized },
  });
  return normalized;
}

export async function getProductionOperators(): Promise<ProductionOperator[]> {
  try {
    const admins = await prisma.adminUser.findMany({
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        role: true,
        active: true,
      },
    });
    return admins.map((a) => ({
      id: a.id,
      name: a.name,
      role: a.role,
      active: Boolean(a.active),
    }));
  } catch {
    return [];
  }
}

function mergeMetaFromDetails(
  base: OrderProductionMeta,
  details: Record<string, unknown>,
  createdAt: Date | string
): OrderProductionMeta {
  const next: OrderProductionMeta = { ...base };
  if (typeof details.stage === "string" && isProductionStage(details.stage)) {
    next.stage = details.stage;
  }
  if (
    typeof details.productionMethod === "string" &&
    isProductionMethod(details.productionMethod)
  ) {
    next.productionMethod = details.productionMethod;
  }
  if ("assignedOperatorId" in details) {
    next.assignedOperatorId =
      typeof details.assignedOperatorId === "string" && details.assignedOperatorId
        ? details.assignedOperatorId
        : null;
  }
  if ("assignedOperatorLabel" in details) {
    next.assignedOperatorLabel =
      typeof details.assignedOperatorLabel === "string" &&
      details.assignedOperatorLabel
        ? details.assignedOperatorLabel
        : null;
  }
  if (typeof details.rollBatchCode === "string") {
    next.rollBatchCode = details.rollBatchCode;
  }
  if (typeof details.internalNotes === "string") {
    next.internalNotes = details.internalNotes;
  }
  next.updatedAt =
    createdAt instanceof Date ? createdAt.toISOString() : String(createdAt);
  return next;
}

export async function getOrderProductionMetaMap(
  orders: Array<{ id: string; status: string; updatedAt: Date | string }>
): Promise<Map<string, OrderProductionMeta>> {
  const map = new Map<string, OrderProductionMeta>();
  for (const order of orders) {
    map.set(order.id, buildDefaultOrderProductionMeta(order));
  }
  if (orders.length === 0) return map;

  const orderIds = orders.map((o) => o.id);
  const logs = await prisma.auditLog.findMany({
    where: {
      entityType: ORDER_PROD_ENTITY_TYPE,
      entityId: { in: orderIds },
      action: {
        in: [
          ORDER_PROD_META_AUDIT_ACTION,
          ORDER_PROD_STAGE_AUDIT_ACTION,
          ORDER_PROD_METHOD_AUDIT_ACTION,
        ],
      },
    },
    orderBy: { createdAt: "asc" },
  });

  for (const log of logs) {
    if (!log.entityId) continue;
    const current = map.get(log.entityId);
    if (!current) continue;
    const details = safeParseJson(log.detailsJson);
    map.set(log.entityId, mergeMetaFromDetails(current, details, log.createdAt));
  }

  return map;
}

export async function getOrderProductionMeta(order: {
  id: string;
  status: string;
  updatedAt: Date | string;
}): Promise<OrderProductionMeta> {
  const map = await getOrderProductionMetaMap([order]);
  return map.get(order.id) ?? buildDefaultOrderProductionMeta(order);
}

export interface ProductionAuditEntry {
  id: string;
  action: string;
  actorLabel: string;
  details: Record<string, unknown>;
  createdAt: string;
}

export async function getOrderProductionTimeline(
  orderId: string
): Promise<ProductionAuditEntry[]> {
  const logs = await prisma.auditLog.findMany({
    where: {
      entityType: ORDER_PROD_ENTITY_TYPE,
      entityId: orderId,
    },
    orderBy: { createdAt: "desc" },
    take: 40,
  });

  return logs.map((l) => ({
    id: l.id,
    action: l.action,
    actorLabel: l.actorEmail ? l.actorEmail.split("@")[0] || "staff" : "system",
    details: safeParseJson(l.detailsJson),
    createdAt:
      l.createdAt instanceof Date ? l.createdAt.toISOString() : String(l.createdAt),
  }));
}
