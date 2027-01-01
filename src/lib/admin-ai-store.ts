import crypto from "node:crypto";
import { prisma } from "@/lib/db";
import { recordAuditLog } from "@/lib/logger";
import { loadBusinessIntelligenceReport } from "@/lib/analytics-store";
import {
  getInventoryDashboardSnapshot,
  listPurchaseOrders,
  listStockMovements,
} from "@/lib/inventory-store";
import {
  getOrderProductionMetaMap,
  getProductionStageConfigs,
} from "@/lib/production-store";
import {
  BULK_QUOTE_SUBMITTED_AUDIT_ACTION,
  type BulkQuoteBreakdown,
} from "@/lib/bulk-quote";
import {
  listAdminCustomers,
  listAdminReviews,
  listAdminSupportRequests,
  updateAdminSupportRequest,
} from "@/lib/customer-experience-store";
import { CUSTOM_BULK_MIN_SHIRTS, type AdminRole } from "@/lib/constants";
import { formatMoney } from "@/lib/pricing";
import {
  AI_ACTION_PROPOSED_ACTION,
  AI_ACTION_RESOLVED_ACTION,
  AI_CONV_CREATED_ACTION,
  AI_CONV_DELETED_ACTION,
  AI_LOW_STOCK_FOLLOWUP_ACTION,
  AI_MAX_CONTEXT_TURNS,
  AI_MAX_CONVERSATIONS_PER_ADMIN,
  AI_MESSAGE_RECORDED_ACTION,
  AI_REPORT_SNAPSHOT_ACTION,
  buildConversationTitleFromPrompt,
  classifyAdminAiIntent,
  detectPromptInjection,
  hasCustomerSupportAccess,
  maskEmail,
  sanitizeUntrustedText,
  type AiActionStatus,
  type AiActionType,
  type AiConversationRecord,
  type AiConversationSummary,
  type AiDomainScope,
  type AiKpiItem,
  type AiMessageRecord,
  type AiProposedAction,
  type AiSourceRef,
  type AiStructuredTable,
  type AiSuggestedQuestion,
} from "@/lib/admin-ai";
import {
  generateExternalAiSynthesis,
  getAiProviderStatus,
} from "@/lib/admin-ai-provider";
import type { AdminSessionPayload } from "@/lib/jwt";

function safeParseJson<T = Record<string, unknown>>(raw: string | null | undefined): T {
  if (!raw) return {} as T;
  try {
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === "object" ? (parsed as T) : ({} as T);
  } catch {
    return {} as T;
  }
}

export class AiAgentError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

interface StoredConversationEvent {
  conversationId: string;
  ownerId: string;
  title?: string;
}

interface StoredMessageEvent extends AiMessageRecord {
  ownerId: string;
}

interface StoredActionResolvedEvent {
  actionId: string;
  conversationId: string;
  ownerId: string;
  status: AiActionStatus;
  resolvedAt: string;
  resolvedByEmail: string;
  resultSummary: string;
}

async function readOwnerConversationMap(
  ownerId: string
): Promise<Map<string, AiConversationSummary>> {
  const [createdLogs, deletedLogs, messageLogs] = await Promise.all([
    prisma.auditLog.findMany({
      where: { action: AI_CONV_CREATED_ACTION, actorId: ownerId },
      orderBy: { createdAt: "desc" },
    }),
    prisma.auditLog.findMany({
      where: { action: AI_CONV_DELETED_ACTION, actorId: ownerId },
    }),
    prisma.auditLog.findMany({
      where: { action: AI_MESSAGE_RECORDED_ACTION, actorId: ownerId },
      orderBy: { createdAt: "asc" },
    }),
  ]);

  const deletedIds = new Set<string>();
  for (const log of deletedLogs) {
    const d = safeParseJson<StoredConversationEvent>(log.detailsJson);
    const id = d.conversationId || log.entityId;
    if (id && d.ownerId === ownerId) deletedIds.add(id);
  }

  const map = new Map<string, AiConversationSummary>();
  for (const log of createdLogs) {
    const d = safeParseJson<StoredConversationEvent>(log.detailsJson);
    const id = d.conversationId || log.entityId;
    if (!id || d.ownerId !== ownerId || deletedIds.has(id) || map.has(id)) continue;
    const createdIso = new Date(log.createdAt).toISOString();
    map.set(id, {
      id,
      title: d.title || "Operations Session",
      ownerId,
      createdAt: createdIso,
      updatedAt: createdIso,
      lastMessageAt: createdIso,
      messageCount: 0,
    });
  }

  for (const log of messageLogs) {
    const d = safeParseJson<StoredMessageEvent>(log.detailsJson);
    if (d.ownerId !== ownerId) continue;
    const conv = map.get(d.conversationId);
    if (!conv) continue;
    conv.messageCount += 1;
    const msgIso = d.createdAt || new Date(log.createdAt).toISOString();
    if (msgIso > conv.lastMessageAt) {
      conv.lastMessageAt = msgIso;
      conv.updatedAt = msgIso;
    }
    if (d.scope) conv.lastScope = d.scope;
  }

  return map;
}

export async function listAiConversations(
  ownerId: string
): Promise<AiConversationSummary[]> {
  const map = await readOwnerConversationMap(ownerId);
  return Array.from(map.values()).sort((a, b) =>
    b.lastMessageAt.localeCompare(a.lastMessageAt)
  );
}

export async function createAiConversation(params: {
  ownerId: string;
  ownerEmail: string;
  title?: string;
}): Promise<AiConversationSummary> {
  const existing = await listAiConversations(params.ownerId);
  if (existing.length >= AI_MAX_CONVERSATIONS_PER_ADMIN) {
    throw new AiAgentError(
      `Conversation limit (${AI_MAX_CONVERSATIONS_PER_ADMIN}) reached. Please delete an older session before creating a new one.`,
      429
    );
  }

  const id = `aic_${crypto.randomBytes(10).toString("hex")}`;
  const nowIso = new Date().toISOString();
  const title = sanitizeUntrustedText(params.title || "New Operations Session", 72) || "New Operations Session";

  await recordAuditLog({
    actorId: params.ownerId,
    actorEmail: params.ownerEmail,
    action: AI_CONV_CREATED_ACTION,
    entityType: "AdminAiConversation",
    entityId: id,
    details: {
      conversationId: id,
      ownerId: params.ownerId,
      title,
      createdAt: nowIso,
    },
  });

  return {
    id,
    title,
    ownerId: params.ownerId,
    createdAt: nowIso,
    updatedAt: nowIso,
    lastMessageAt: nowIso,
    messageCount: 0,
  };
}

export async function getAiConversation(
  conversationId: string,
  ownerId: string
): Promise<AiConversationRecord | null> {
  const [createdLogs, deletedLogs] = await Promise.all([
    prisma.auditLog.findMany({
      where: {
        action: AI_CONV_CREATED_ACTION,
        entityId: conversationId,
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.auditLog.findMany({
      where: {
        action: AI_CONV_DELETED_ACTION,
        entityId: conversationId,
      },
    }),
  ]);

  if (deletedLogs.length > 0) {
    return null;
  }

  const created = createdLogs.find((log) => {
    const d = safeParseJson<StoredConversationEvent>(log.detailsJson);
    return (d.conversationId || log.entityId) === conversationId;
  });

  if (!created) return null;
  const createdDetails = safeParseJson<StoredConversationEvent>(created.detailsJson);

  // Strict per-admin conversation isolation
  if (createdDetails.ownerId !== ownerId) {
    throw new AiAgentError("You do not have access to this conversation.", 403);
  }

  const [messageLogs, actionProposedLogs, actionResolvedLogs] = await Promise.all([
    prisma.auditLog.findMany({
      where: {
        action: AI_MESSAGE_RECORDED_ACTION,
        entityId: conversationId,
      },
      orderBy: { createdAt: "asc" },
    }),
    prisma.auditLog.findMany({
      where: {
        action: AI_ACTION_PROPOSED_ACTION,
        entityId: conversationId,
      },
      orderBy: { createdAt: "asc" },
    }),
    prisma.auditLog.findMany({
      where: {
        action: AI_ACTION_RESOLVED_ACTION,
        entityId: conversationId,
      },
      orderBy: { createdAt: "asc" },
    }),
  ]);

  const actionsMap = new Map<string, AiProposedAction>();
  for (const log of actionProposedLogs) {
    const d = safeParseJson<AiProposedAction>(log.detailsJson);
    if (d.id && d.ownerId === ownerId) {
      actionsMap.set(d.id, d);
    }
  }
  for (const log of actionResolvedLogs) {
    const d = safeParseJson<StoredActionResolvedEvent>(log.detailsJson);
    if (d.actionId && d.ownerId === ownerId) {
      const existing = actionsMap.get(d.actionId);
      if (existing) {
        actionsMap.set(d.actionId, {
          ...existing,
          status: d.status,
          resolvedAt: d.resolvedAt,
          resolvedByEmail: d.resolvedByEmail,
          resultSummary: d.resultSummary,
        });
      }
    }
  }

  const messages: AiMessageRecord[] = [];
  for (const log of messageLogs) {
    const d = safeParseJson<StoredMessageEvent>(log.detailsJson);
    if (d.ownerId !== ownerId || d.conversationId !== conversationId) continue;
    const action = d.proposedActionId ? actionsMap.get(d.proposedActionId) ?? null : null;
    messages.push({
      id: d.id,
      conversationId: d.conversationId,
      role: d.role,
      content: d.content,
      createdAt: d.createdAt || new Date(log.createdAt).toISOString(),
      scope: d.scope,
      periodLabel: d.periodLabel,
      calculationBasis: d.calculationBasis,
      mode: d.mode,
      kpis: d.kpis,
      tables: d.tables,
      sources: d.sources,
      warnings: d.warnings,
      proposedActionId: d.proposedActionId ?? null,
      proposedAction: action,
      promptInjectionFlagged: d.promptInjectionFlagged,
    });
  }

  const createdIso = new Date(created.createdAt).toISOString();
  const lastMsgIso = messages.length > 0 ? messages[messages.length - 1].createdAt : createdIso;

  return {
    id: conversationId,
    title: createdDetails.title || "Operations Session",
    ownerId,
    createdAt: createdIso,
    updatedAt: lastMsgIso,
    lastMessageAt: lastMsgIso,
    messageCount: messages.length,
    lastScope: messages[messages.length - 1]?.scope,
    messages,
    actions: Array.from(actionsMap.values()),
  };
}

export async function deleteAiConversation(params: {
  conversationId: string;
  ownerId: string;
  ownerEmail: string;
}): Promise<boolean> {
  const existing = await getAiConversation(params.conversationId, params.ownerId);
  if (!existing) {
    throw new AiAgentError("Conversation not found.", 404);
  }

  await recordAuditLog({
    actorId: params.ownerId,
    actorEmail: params.ownerEmail,
    action: AI_CONV_DELETED_ACTION,
    entityType: "AdminAiConversation",
    entityId: params.conversationId,
    details: {
      conversationId: params.conversationId,
      ownerId: params.ownerId,
      deletedAt: new Date().toISOString(),
    },
  });

  return true;
}

export async function getAiSuggestedQuestions(
  role: AdminRole
): Promise<AiSuggestedQuestion[]> {
  const canViewCustomers = hasCustomerSupportAccess(role);

  const [invSnapshot, bulkEnquiries, supportOpen] = await Promise.all([
    getInventoryDashboardSnapshot().catch(() => null),
    prisma.customerEnquiry.count({ where: { type: "BULK", status: { in: ["NEW", "IN_REVIEW"] } } }).catch(() => 0),
    canViewCustomers
      ? prisma.customerEnquiry.count({ where: { type: "SUPPORT", status: { in: ["NEW", "IN_REVIEW"] } } }).catch(() => 0)
      : Promise.resolve(0),
  ]);

  const lowCount = invSnapshot
    ? invSnapshot.overview.lowStockCount + invSnapshot.overview.outOfStockCount
    : 0;

  const suggestions: AiSuggestedQuestion[] = [
    {
      id: "overview-brief",
      domain: "overview",
      label: "Daily operations brief",
      prompt: "Give me an executive overview of VYBEX operations over the last 30 days.",
    },
    {
      id: "revenue-paid",
      domain: "analytics",
      label: "Confirmed paid revenue (30d)",
      prompt: "What is our confirmed paid revenue and order performance over the last 30 days?",
    },
    {
      id: "production-bottlenecks",
      domain: "production",
      label: "Production bottlenecks & SLA delays",
      prompt: "Which production stages currently have active jobs, bottlenecks, or delayed items?",
    },
    {
      id: "inventory-risk",
      domain: "inventory",
      label: lowCount > 0 ? `Low-stock risks (${lowCount} flagged)` : "Inventory health & reorder needs",
      prompt: "Show current inventory status, low-stock items, and reorder requirements.",
      badge: lowCount > 0 ? `${lowCount} alerts` : undefined,
    },
    {
      id: "bulk-quotes",
      domain: "quotes",
      label: bulkEnquiries > 0 ? `Pending bulk quotes (${bulkEnquiries})` : "Bulk quotation pipeline",
      prompt: "Summarize our pending custom bulk quotations and check minimum 10-shirt compliance.",
      badge: bulkEnquiries > 0 ? `${bulkEnquiries} open` : undefined,
    },
    {
      id: "orders-pending",
      domain: "orders",
      label: "Orders awaiting confirmation",
      prompt: "List recent orders, pending confirmations, and any unpaid or cancelled orders.",
    },
  ];

  if (canViewCustomers) {
    suggestions.push({
      id: "support-open",
      domain: "support",
      label: supportOpen > 0 ? `Open support tickets (${supportOpen})` : "Support & enquiries summary",
      prompt: "Summarize open support tickets and unresolved customer enquiries.",
      badge: supportOpen > 0 ? `${supportOpen} open` : undefined,
    });
    suggestions.push({
      id: "customers-retention",
      domain: "customers",
      label: "Customer retention & reviews",
      prompt: "Show returning customer metrics, recent review activity, and flagged reviews.",
    });
  }

  return suggestions;
}

interface GroundedAnswerPayload {
  scope: AiDomainScope;
  periodLabel: string;
  calculationBasis: string;
  summaryText: string;
  rawContextForLlm: string;
  kpis: AiKpiItem[];
  tables: AiStructuredTable[];
  sources: AiSourceRef[];
  warnings: string[];
  proposedActionDraft?: {
    actionType: AiActionType;
    title: string;
    description: string;
    targetLabel: string;
    changesSummary: string[];
    requiredRoles: AdminRole[];
    payload: Record<string, unknown>;
  } | null;
}

async function buildGroundedAnswer(params: {
  question: string;
  admin: AdminSessionPayload;
  rangeOverride?: "7d" | "30d" | "90d" | "365d" | "all";
}): Promise<GroundedAnswerPayload> {
  const intent = classifyAdminAiIntent(params.question);
  const rangePreset = params.rangeOverride ?? intent.rangePreset;
  const canViewCustomers = hasCustomerSupportAccess(params.admin.role);
  const warnings: string[] = [];

  if (intent.wantsSensitiveAction && intent.sensitiveReason) {
    return {
      scope: intent.scope,
      periodLabel: "Policy Guardrail",
      calculationBasis: "RBAC & Admin-Only Safety Rules",
      summaryText: `Action blocked: ${intent.sensitiveReason}`,
      rawContextForLlm: "",
      kpis: [{ label: "Guardrail Status", value: "BLOCKED", tone: "danger" }],
      tables: [],
      sources: [
        {
          label: "Admin Orders & Verification",
          module: "orders",
          href: "/admin/orders",
          basis: "Manual admin verification required for payments and destructive updates.",
        },
      ],
      warnings: [intent.sensitiveReason],
    };
  }

  // Handle single order reference lookup cleanly
  if (intent.orderReference) {
    const order = await prisma.order.findUnique({
      where: { reference: intent.orderReference },
      include: { items: { include: { productionJobs: true } } },
    });
    if (!order) {
      return {
        scope: "orders",
        periodLabel: "Exact Reference Lookup",
        calculationBasis: `Order reference ${intent.orderReference}`,
        summaryText: `No order found matching reference ${intent.orderReference}. Verify the reference code in Orders.`,
        rawContextForLlm: `No order record exists for ${intent.orderReference}.`,
        kpis: [{ label: "Order Lookup", value: "Not Found", tone: "warning" }],
        tables: [],
        sources: [{ label: "Orders Console", module: "orders", href: "/admin/orders" }],
        warnings: [`No record exists for ${intent.orderReference}.`],
      };
    }

    const metaMap = await getOrderProductionMetaMap([order]);
    const meta = metaMap.get(order.id);
    const biz = await prisma.businessSetting.findUnique({ where: { id: "default" } });
    const sym = biz?.currencySymbol ?? "₹";
    const totalItems = order.items.reduce((acc, i) => acc + i.quantity, 0);
    const revenueLabel =
      order.paymentStatus === "PAID" && order.status !== "CANCELLED"
        ? "Counted as Paid Revenue"
        : "Excluded from Paid Revenue";

    return {
      scope: "orders",
      periodLabel: "Order Record",
      calculationBasis: `Exact lookup on ${order.reference}; ${revenueLabel}.`,
      summaryText: [
        `Order ${order.reference} is currently ${order.status} (Payment: ${order.paymentStatus}).`,
        `Production stage: ${meta?.stage ?? "QUEUED"} via ${meta?.productionMethod ?? "DTF_ROLL"}.`,
        `Total: ${formatMoney(order.totalMinor, sym)} across ${totalItems} item(s). ${revenueLabel}.`,
      ].join(" "),
      rawContextForLlm: JSON.stringify({
        reference: order.reference,
        status: order.status,
        paymentStatus: order.paymentStatus,
        revenueStatus: revenueLabel,
        total: formatMoney(order.totalMinor, sym),
        totalItems,
        productionStage: meta?.stage ?? "QUEUED",
        productionMethod: meta?.productionMethod ?? "DTF_ROLL",
      }),
      kpis: [
        { label: "Order Status", value: order.status },
        {
          label: "Payment Status",
          value: order.paymentStatus,
          tone: order.paymentStatus === "PAID" ? "positive" : "warning",
        },
        { label: "Production Stage", value: meta?.stage ?? "QUEUED" },
        { label: "Order Total", value: formatMoney(order.totalMinor, sym), note: revenueLabel },
      ],
      tables: [
        {
          title: `Line Items (${order.items.length})`,
          columns: ["Product", "Colour", "Fit", "Size", "Qty", "Production Jobs"],
          rows: order.items.map((it) => [
            sanitizeUntrustedText(it.productName, 40),
            it.colorName,
            it.fitName,
            it.sizeCode,
            String(it.quantity),
            String(it.productionJobs.length),
          ]),
        },
      ],
      sources: [
        {
          label: `Order ${order.reference}`,
          module: "orders",
          href: `/admin/orders/${order.id}`,
          recordCount: 1,
        },
        {
          label: "Production Details",
          module: "production",
          href: `/admin/production/${order.id}`,
        },
      ],
      warnings,
    };
  }

  // Enforce role restriction for customer/support queries
  if ((intent.scope === "customers" || intent.scope === "support") && !canViewCustomers) {
    return {
      scope: intent.scope,
      periodLabel: "Permission Boundary",
      calculationBasis: `Role: ${params.admin.role}`,
      summaryText:
        "Your current role (PRODUCTION_MANAGER) does not have access to private customer records, review moderation, or support tickets. Ask an ADMIN or SUPER_ADMIN for customer/support reports, or ask me about Orders, Production, Inventory, Bulk Quotes, or Analytics.",
      rawContextForLlm: "",
      kpis: [{ label: "Access Level", value: "Restricted", tone: "warning" }],
      tables: [],
      sources: [
        { label: "DTF Production Centre", module: "production", href: "/admin/production" },
      ],
      warnings: ["Customer & support datasets require ADMIN or SUPER_ADMIN role."],
    };
  }

  // Load relevant business data using existing VYBEX stores
  const biReport = await loadBusinessIntelligenceReport({ preset: rangePreset });
  const sym = biReport.currencySymbol || "₹";
  const rangeSpan =
    biReport.range.from && biReport.range.to
      ? ` (${biReport.range.from.slice(0, 10)} to ${biReport.range.to.slice(0, 10)})`
      : "";
  const periodLabel = `${biReport.range.label}${rangeSpan}`;

  if (biReport.financial.costsArePlaceholder) {
    warnings.push(
      "Blank garment and DTF print unit costs are still flagged as placeholders in Production Settings — margin estimates are directional only."
    );
  }

  // ── REVENUE / ANALYTICS ────────────────────────────────────
  if (intent.scope === "analytics") {
    const fin = biReport.financial;
    const ord = biReport.orders;
    const paidOrdersCount = ord.paymentCounts.PAID ?? 0;
    const unpaidOrPendingCount =
      (ord.paymentCounts.UNPAID ?? 0) + (ord.paymentCounts.PENDING_CONFIRMATION ?? 0);
    const pendingValueExcludedMinor = fin.pendingConfirmationMinor + fin.outstandingUnpaidMinor;
    const estMarginPct =
      fin.confirmedPaidRevenueMinor > 0
        ? Math.round((fin.estimatedGrossMarginMinor / fin.confirmedPaidRevenueMinor) * 100)
        : null;

    const summaryText = [
      `For ${biReport.range.label}, confirmed PAID revenue is ${formatMoney(fin.confirmedPaidRevenueMinor, sym)} across ${paidOrdersCount} paid order(s).`,
      `${unpaidOrPendingCount} order(s) totaling ${formatMoney(pendingValueExcludedMinor, sym)} remain UNPAID or PENDING_CONFIRMATION and are strictly excluded from paid revenue.`,
      `${ord.cancelled} order(s) are CANCELLED (${formatMoney(fin.cancelledOrderValueMinor, sym)}) and excluded.`,
      paidOrdersCount === 0
        ? "No confirmed paid orders fall in this period yet."
        : `Average order value (active non-cancelled) is ${fin.averageOrderValueMinor !== null ? formatMoney(fin.averageOrderValueMinor, sym) : "N/A"}.`,
    ].join(" ");

    const kpis: AiKpiItem[] = [
      {
        label: "Confirmed Paid Revenue",
        value: formatMoney(fin.confirmedPaidRevenueMinor, sym),
        note: `${paidOrdersCount} PAID orders`,
        tone: fin.confirmedPaidRevenueMinor > 0 ? "positive" : "default",
      },
      {
        label: "Pending / Unpaid Pipeline",
        value: formatMoney(pendingValueExcludedMinor, sym),
        note: "Excluded from revenue",
        tone: unpaidOrPendingCount > 0 ? "warning" : "default",
      },
      {
        label: "Cancelled Value",
        value: formatMoney(fin.cancelledOrderValueMinor, sym),
        note: `${ord.cancelled} cancelled`,
      },
      {
        label: "Est. Gross Margin",
        value: formatMoney(fin.estimatedGrossMarginMinor, sym),
        note: `Est. margin: ${estMarginPct !== null ? `${estMarginPct}%` : "N/A"}`,
      },
    ];

    const tables: AiStructuredTable[] = [
      {
        title: "Revenue Breakdown & Integrity Check",
        columns: ["Metric", "Value", "Counted as Paid Revenue?"],
        rows: [
          ["Confirmed Paid Revenue", formatMoney(fin.confirmedPaidRevenueMinor, sym), "Yes (PAID & non-cancelled)"],
          ["Pending Confirmation", formatMoney(fin.pendingConfirmationMinor, sym), "No (excluded)"],
          ["Outstanding Unpaid", formatMoney(fin.outstandingUnpaidMinor, sym), "No (excluded)"],
          ["Cancelled Orders Value", formatMoney(fin.cancelledOrderValueMinor, sym), "No (excluded)"],
          ["Estimated Production Cost", formatMoney(fin.estimatedProductionCostMinor, sym), fin.costsArePlaceholder ? "Estimate (placeholder costs)" : "Configured costs"],
          ["Estimated Gross Margin", formatMoney(fin.estimatedGrossMarginMinor, sym), "Estimate only"],
        ],
      },
    ];

    if (biReport.products.length > 0) {
      tables.push({
        title: "Top Products (by Revenue & Units)",
        columns: ["Product", "Revenue", "Units", "Saved Designs"],
        rows: biReport.products.slice(0, 6).map((p) => [
          sanitizeUntrustedText(p.productName, 40),
          formatMoney(p.revenueMinor, sym),
          String(p.unitsSold),
          String(p.savedDesignCount),
        ]),
      });
    }

    return {
      scope: "analytics",
      periodLabel,
      calculationBasis:
        "Confirmed paid revenue counts strictly orders with paymentStatus = PAID and status != CANCELLED. Costs are estimates.",
      summaryText,
      rawContextForLlm: JSON.stringify({
        period: periodLabel,
        confirmedPaidRevenue: formatMoney(fin.confirmedPaidRevenueMinor, sym),
        paidOrdersCount,
        pendingValueExcluded: formatMoney(pendingValueExcludedMinor, sym),
        unpaidOrPendingOrdersCount: unpaidOrPendingCount,
        cancelledOrdersCount: ord.cancelled,
        costsArePlaceholder: fin.costsArePlaceholder,
        topProducts: biReport.products.slice(0, 5).map((p) => ({
          name: sanitizeUntrustedText(p.productName, 40),
          units: p.unitsSold,
          revenue: formatMoney(p.revenueMinor, sym),
        })),
      }),
      kpis,
      tables,
      sources: [
        {
          label: "Business Intelligence Centre",
          module: "analytics",
          href: "/admin/reports",
          period: periodLabel,
          basis: "PAID & non-CANCELLED orders only",
          recordCount: ord.total,
        },
        { label: "Orders Console", module: "orders", href: "/admin/orders" },
      ],
      warnings,
      proposedActionDraft:
        intent.requestedAction === "CREATE_OPERATIONAL_REPORT_SNAPSHOT"
          ? {
              actionType: "CREATE_OPERATIONAL_REPORT_SNAPSHOT",
              title: "Save Operational Revenue Snapshot",
              description:
                "Record this period's verified BI metrics into the VYBEX audit trail as an immutable report snapshot.",
              targetLabel: periodLabel,
              changesSummary: [
                "Writes 1 snapshot record to AuditLog (AI_OPERATIONAL_REPORT_SAVED).",
                "Does NOT modify orders, payment statuses, stock, or customer records.",
              ],
              requiredRoles: ["SUPER_ADMIN", "ADMIN", "PRODUCTION_MANAGER"],
              payload: {
                scope: "analytics",
                periodLabel,
                confirmedPaidRevenueMinor: fin.confirmedPaidRevenueMinor,
                paidOrdersCount,
                unpaidOrPendingOrdersCount: unpaidOrPendingCount,
                currencySymbol: sym,
              },
            }
          : null,
    };
  }

  // ── INVENTORY ──────────────────────────────────────────────
  if (intent.scope === "inventory") {
    const [invSnap, recentMovements, purchaseOrders] = await Promise.all([
      getInventoryDashboardSnapshot(),
      listStockMovements({ limit: 8 }),
      listPurchaseOrders(),
    ]);

    const o = invSnap.overview;
    const alertItems = invSnap.items
      .filter((i) => i.status === "OUT_OF_STOCK" || i.status === "LOW_STOCK")
      .slice(0, 12);
    const openPos = purchaseOrders.filter((po) => po.status !== "RECEIVED" && po.status !== "CANCELLED");

    const summaryText = [
      `Inventory tracks ${o.totalItems} item(s) across ${o.totalPhysicalUnits} physical units (${o.totalAvailableUnits} available).`,
      `${o.outOfStockCount} item(s) are out of stock and ${o.lowStockCount} item(s) are below reorder threshold.`,
      `${invSnap.reorderSuggestions.length} reorder suggestion(s) and ${openPos.length} open purchase order(s) are currently recorded.`,
    ].join(" ");

    const kpis: AiKpiItem[] = [
      { label: "Tracked SKUs / Materials", value: String(o.totalItems) },
      { label: "Available / Physical", value: `${o.totalAvailableUnits} / ${o.totalPhysicalUnits}` },
      {
        label: "Low Stock",
        value: String(o.lowStockCount),
        tone: o.lowStockCount > 0 ? "warning" : "positive",
      },
      {
        label: "Out of Stock",
        value: String(o.outOfStockCount),
        tone: o.outOfStockCount > 0 ? "danger" : "positive",
      },
    ];

    const tables: AiStructuredTable[] = [];
    if (alertItems.length > 0) {
      tables.push({
        title: "Low-Stock & Out-of-Stock Items",
        columns: ["SKU", "Item", "Category", "Available", "Reorder Threshold", "Status"],
        rows: alertItems.map((i) => [
          i.sku,
          sanitizeUntrustedText(i.name, 38),
          i.category,
          `${i.availableQty} ${i.unit}`,
          String(i.reorderThreshold),
          i.status,
        ]),
      });
    } else {
      tables.push({
        title: "Stock Health",
        columns: ["Status", "Summary"],
        rows: [["OK", "No tracked inventory items are currently low or out of stock."]],
      });
    }

    if (recentMovements.length > 0) {
      tables.push({
        title: "Recent Stock Movements",
        columns: ["Date", "SKU", "Type", "Qty", "Reason"],
        rows: recentMovements.slice(0, 6).map((m) => [
          new Date(m.createdAt).toISOString().slice(0, 10),
          m.sku,
          m.type,
          `${m.quantity > 0 ? "+" : ""}${m.quantity}`,
          sanitizeUntrustedText(m.reason || "—", 36),
        ]),
      });
    }

    if (openPos.length > 0) {
      tables.push({
        title: "Open Purchase Orders",
        columns: ["Reference", "Supplier", "Status", "Lines"],
        rows: openPos.slice(0, 5).map((po) => [
          po.reference,
          sanitizeUntrustedText(po.supplierName, 32),
          po.status,
          String(po.lines.length),
        ]),
      });
    }

    const shouldProposeFollowup =
      intent.requestedAction === "FLAG_LOW_STOCK_FOLLOWUP" || alertItems.length > 0;

    return {
      scope: "inventory",
      periodLabel: "Current Live Stock Snapshot",
      calculationBasis:
        "Computed directly from ProductVariant stock and Phase 07 inventory ledger. Does not create duplicate stock movements.",
      summaryText,
      rawContextForLlm: JSON.stringify({
        totalItems: o.totalItems,
        totalPhysicalUnits: o.totalPhysicalUnits,
        totalAvailableUnits: o.totalAvailableUnits,
        lowStockCount: o.lowStockCount,
        outOfStockCount: o.outOfStockCount,
        openPurchaseOrders: openPos.length,
        alerts: alertItems.slice(0, 8).map((i) => ({
          sku: i.sku,
          name: sanitizeUntrustedText(i.name, 36),
          available: i.availableQty,
          threshold: i.reorderThreshold,
          status: i.status,
        })),
      }),
      kpis,
      tables,
      sources: [
        {
          label: "Inventory & Stock Management",
          module: "inventory",
          href: "/admin/inventory",
          recordCount: o.totalItems,
        },
      ],
      warnings,
      proposedActionDraft: shouldProposeFollowup && alertItems.length > 0
        ? {
            actionType: "FLAG_LOW_STOCK_FOLLOWUP",
            title: "Log Low-Stock Follow-Up Task",
            description: `Record an auditable internal follow-up task for ${alertItems.length} low/out-of-stock item(s).`,
            targetLabel: `${alertItems.length} flagged SKU(s)`,
            changesSummary: [
              "Writes 1 follow-up record to AuditLog (AI_LOW_STOCK_FOLLOWUP_CREATED).",
              "Does NOT alter stock quantities or create duplicate inventory movements.",
            ],
            requiredRoles: ["SUPER_ADMIN", "ADMIN", "PRODUCTION_MANAGER"],
            payload: {
              skus: alertItems.map((i) => i.sku),
              count: alertItems.length,
            },
          }
        : null,
    };
  }

  // ── PRODUCTION ─────────────────────────────────────────────
  if (intent.scope === "production") {
    const [activeOrders, stageConfigs, prodSetting] = await Promise.all([
      prisma.order.findMany({
        where: { status: { not: "CANCELLED" } },
        orderBy: { updatedAt: "desc" },
        take: 150,
        include: { items: { include: { productionJobs: true } } },
      }),
      getProductionStageConfigs(),
      prisma.productionSetting.findUnique({ where: { id: "default" } }),
    ]);

    const metaMap = await getOrderProductionMetaMap(activeOrders);
    const stageCounts = new Map<string, number>();
    const delayedRows: string[][] = [];
    const nowMs = Date.now();
    const slaByStage = new Map(stageConfigs.map((s) => [s.stage, s.slaHours]));

    let pendingQcJobs = 0;
    let totalJobs = 0;
    let flaggedArtworkJobs = 0;

    for (const order of activeOrders) {
      const meta = metaMap.get(order.id);
      const stage = meta?.stage ?? "QUEUED";
      stageCounts.set(stage, (stageCounts.get(stage) ?? 0) + 1);

      const enteredMs = new Date(meta?.updatedAt ?? order.updatedAt).getTime();
      const slaHours = slaByStage.get(stage) ?? 48;
      const elapsedHours = Number.isFinite(enteredMs)
        ? Math.round((nowMs - enteredMs) / 3600_000)
        : 0;
      if (stage !== "PACKED" && elapsedHours > slaHours) {
        delayedRows.push([
          order.reference,
          stage,
          meta?.productionMethod ?? "DTF_ROLL",
          `${elapsedHours}h / ${slaHours}h SLA`,
        ]);
      }

      for (const item of order.items) {
        for (const job of item.productionJobs) {
          totalJobs += 1;
          if (job.qcStatus === "PENDING_REVIEW" || job.qcStatus === "NEEDS_REVISION") {
            pendingQcJobs += 1;
          }
          if (job.transparencyWarning || job.contrastWarning) {
            flaggedArtworkJobs += 1;
          }
        }
      }
    }

    const rollWidthConfigured =
      typeof prodSetting?.dtfRollWidthCm === "number" && prodSetting.dtfRollWidthCm > 0;
    if (!rollWidthConfigured) {
      warnings.push(
        "DTF roll width is NOT configured in Production Settings. Roll-based exports will fail safely with HTTP 400 until configured (no silent 58 cm fallback)."
      );
    }

    const summaryText = [
      `There are ${activeOrders.length} active non-cancelled order(s) across ${totalJobs} production job(s).`,
      `${delayedRows.length} order(s) exceed their current stage SLA.`,
      `${pendingQcJobs} job(s) await QC review/revision and ${flaggedArtworkJobs} carry transparency or contrast warnings.`,
      rollWidthConfigured
        ? `Configured DTF roll width: ${prodSetting!.dtfRollWidthCm} cm.`
        : "DTF roll width is currently unconfigured.",
    ].join(" ");

    return {
      scope: "production",
      periodLabel: "Active Production Queue",
      calculationBasis:
        "Evaluated against configured stage SLAs from Production Management Centre (Phase 05). Cancelled orders excluded.",
      summaryText,
      rawContextForLlm: JSON.stringify({
        activeOrders: activeOrders.length,
        totalJobs,
        pendingQcJobs,
        flaggedArtworkJobs,
        delayedCount: delayedRows.length,
        rollWidthConfigured,
        stageCounts: Object.fromEntries(stageCounts.entries()),
      }),
      kpis: [
        { label: "Active Orders", value: String(activeOrders.length) },
        {
          label: "SLA Delayed Orders",
          value: String(delayedRows.length),
          tone: delayedRows.length > 0 ? "danger" : "positive",
        },
        {
          label: "QC Review Pending",
          value: String(pendingQcJobs),
          tone: pendingQcJobs > 0 ? "warning" : "default",
        },
        {
          label: "Roll Width Config",
          value: rollWidthConfigured ? `${prodSetting!.dtfRollWidthCm} cm` : "Not Set",
          tone: rollWidthConfigured ? "positive" : "warning",
        },
      ],
      tables: [
        {
          title: "Production Stage Workload",
          columns: ["Stage", "Active Orders", "SLA Target (h)"],
          rows: stageConfigs.map((sc) => [
            sc.stage,
            String(stageCounts.get(sc.stage) ?? 0),
            String(sc.slaHours),
          ]),
        },
        ...(delayedRows.length > 0
          ? [
              {
                title: "Delayed / Over-SLA Orders",
                columns: ["Order Ref", "Stage", "Method", "Elapsed vs SLA"],
                rows: delayedRows.slice(0, 10),
              },
            ]
          : []),
      ],
      sources: [
        {
          label: "DTF Production Centre",
          module: "production",
          href: "/admin/production",
          recordCount: activeOrders.length,
        },
      ],
      warnings,
    };
  }

  // ── BULK QUOTES ────────────────────────────────────────────
  if (intent.scope === "quotes") {
    const [enquiries, quoteLogs] = await Promise.all([
      prisma.customerEnquiry.findMany({
        where: { type: "BULK" },
        orderBy: { createdAt: "desc" },
        take: 60,
      }),
      prisma.auditLog.findMany({
        where: { action: BULK_QUOTE_SUBMITTED_AUDIT_ACTION },
        orderBy: { createdAt: "desc" },
      }),
    ]);

    const bdByEnq = new Map<string, { reference?: string; breakdown?: BulkQuoteBreakdown }>();
    for (const log of quoteLogs) {
      const d = safeParseJson<{
        enquiryId?: string;
        reference?: string;
        breakdown?: BulkQuoteBreakdown;
      }>(log.detailsJson);
      const key = d.enquiryId || log.entityId;
      if (key && !bdByEnq.has(key)) bdByEnq.set(key, d);
    }

    const pending = enquiries.filter((e) => e.status === "NEW" || e.status === "IN_REVIEW");
    const belowMinCount = enquiries.filter(
      (e) => typeof e.estimatedQty === "number" && e.estimatedQty < CUSTOM_BULK_MIN_SHIRTS
    ).length;

    if (belowMinCount > 0) {
      warnings.push(
        `${belowMinCount} legacy bulk enquiry record(s) show fewer than the mandatory ${CUSTOM_BULK_MIN_SHIRTS}-shirt total minimum.`
      );
    }

    const rows = enquiries.slice(0, 12).map((enq) => {
      const meta = bdByEnq.get(enq.id);
      const totalShirts = meta?.breakdown?.totalShirts ?? enq.estimatedQty ?? 0;
      const estTotal = meta?.breakdown
        ? formatMoney(meta.breakdown.estimatedTotalMinor, sym)
        : "Not calculated";
      return [
        meta?.reference ?? `ENQ-${enq.id.slice(0, 6).toUpperCase()}`,
        enq.status,
        `${totalShirts} shirts`,
        totalShirts >= CUSTOM_BULK_MIN_SHIRTS ? "OK (>=10)" : "Below min",
        estTotal,
      ];
    });

    const summaryText = [
      `Found ${enquiries.length} bulk quotation enquiry record(s), with ${pending.length} currently NEW or IN_REVIEW.`,
      `All custom bulk orders require at least ${CUSTOM_BULK_MIN_SHIRTS} shirts total combined across colours, fits, and sizes.`,
      belowMinCount > 0
        ? `${belowMinCount} record(s) fall below the ${CUSTOM_BULK_MIN_SHIRTS}-shirt minimum and need review.`
        : "All recorded quotes meet the 10-shirt minimum rule.",
    ].join(" ");

    return {
      scope: "quotes",
      periodLabel: "Recent Bulk Quotes (up to 60)",
      calculationBasis: `Phase 06 Bulk Quote records & AuditLog breakdowns. Min order rule: ${CUSTOM_BULK_MIN_SHIRTS} shirts total.`,
      summaryText,
      rawContextForLlm: JSON.stringify({
        totalQuotes: enquiries.length,
        pendingQuotes: pending.length,
        belowMinCount,
        minRuleShirts: CUSTOM_BULK_MIN_SHIRTS,
      }),
      kpis: [
        { label: "Total Bulk Quotes", value: String(enquiries.length) },
        {
          label: "Pending Review",
          value: String(pending.length),
          tone: pending.length > 0 ? "warning" : "default",
        },
        {
          label: "Rule Minimum",
          value: `${CUSTOM_BULK_MIN_SHIRTS} shirts`,
          note: "Mixed colours/sizes OK",
        },
        {
          label: "Below Min Alerts",
          value: String(belowMinCount),
          tone: belowMinCount > 0 ? "danger" : "positive",
        },
      ],
      tables: [
        {
          title: "Recent Custom Bulk Quotations",
          columns: ["Reference", "Status", "Total Qty", "Min 10 Rule", "Est. Value"],
          rows:
            rows.length > 0
              ? rows
              : [["—", "None", "0 shirts", "—", "No bulk quotes recorded yet"]],
        },
      ],
      sources: [
        {
          label: "Bulk Quotes Console",
          module: "quotes",
          href: "/admin/quotes",
          recordCount: enquiries.length,
        },
      ],
      warnings,
    };
  }

  // ── ORDERS ─────────────────────────────────────────────────
  if (intent.scope === "orders") {
    const orders = await prisma.order.findMany({
      orderBy: { createdAt: "desc" },
      take: 80,
      include: { items: true },
    });

    const byStatus = new Map<string, number>();
    let unpaidCount = 0;
    let pendingConfirmCount = 0;
    let paidCount = 0;

    for (const o of orders) {
      byStatus.set(o.status, (byStatus.get(o.status) ?? 0) + 1);
      if (o.paymentStatus === "UNPAID" && o.status !== "CANCELLED") unpaidCount += 1;
      if (o.paymentStatus === "PENDING_CONFIRMATION" && o.status !== "CANCELLED") {
        pendingConfirmCount += 1;
      }
      if (o.paymentStatus === "PAID" && o.status !== "CANCELLED") paidCount += 1;
    }

    const summaryText = [
      `Across the latest ${orders.length} order(s): ${byStatus.get("RECEIVED") ?? 0} RECEIVED, ${byStatus.get("CONFIRMED") ?? 0} CONFIRMED, ${byStatus.get("PRINTING") ?? 0} PRINTING, ${byStatus.get("READY") ?? 0} READY, ${byStatus.get("SHIPPED") ?? 0} SHIPPED, ${byStatus.get("DELIVERED") ?? 0} DELIVERED, ${byStatus.get("CANCELLED") ?? 0} CANCELLED.`,
      `Payment verification: ${paidCount} PAID, ${pendingConfirmCount} PENDING_CONFIRMATION, ${unpaidCount} UNPAID.`,
    ].join(" ");

    return {
      scope: "orders",
      periodLabel: `Latest ${orders.length} Orders`,
      calculationBasis:
        "Direct snapshot from Order table. UNPAID, PENDING_CONFIRMATION, and CANCELLED orders are excluded from paid revenue.",
      summaryText,
      rawContextForLlm: JSON.stringify({
        totalInspected: orders.length,
        byStatus: Object.fromEntries(byStatus.entries()),
        paidCount,
        pendingConfirmCount,
        unpaidCount,
      }),
      kpis: [
        { label: "Orders Inspected", value: String(orders.length) },
        {
          label: "Pending Confirm",
          value: String(pendingConfirmCount),
          tone: pendingConfirmCount > 0 ? "warning" : "default",
        },
        { label: "Unpaid (Active)", value: String(unpaidCount) },
        {
          label: "Paid (Active)",
          value: String(paidCount),
          tone: paidCount > 0 ? "positive" : "default",
        },
      ],
      tables: [
        {
          title: "Recent Orders",
          columns: ["Reference", "Status", "Payment", "Items", "Total"],
          rows:
            orders.length > 0
              ? orders.slice(0, 10).map((o) => [
                  o.reference,
                  o.status,
                  o.paymentStatus,
                  String(o.items.reduce((s, i) => s + i.quantity, 0)),
                  formatMoney(o.totalMinor, sym),
                ])
              : [["—", "None", "—", "0", formatMoney(0, sym)]],
        },
      ],
      sources: [
        {
          label: "Orders Console",
          module: "orders",
          href: "/admin/orders",
          recordCount: orders.length,
        },
      ],
      warnings,
    };
  }

  // ── SUPPORT (ADMIN / SUPER_ADMIN ONLY) ─────────────────────
  if (intent.scope === "support") {
    const [tickets, allOpenEnquiries] = await Promise.all([
      listAdminSupportRequests({ status: "ALL" }),
      prisma.customerEnquiry.findMany({
        where: { status: { in: ["NEW", "IN_REVIEW"] } },
        orderBy: { createdAt: "desc" },
        take: 40,
      }),
    ]);

    const openTickets = tickets.filter((t) => t.status === "NEW" || t.status === "IN_REVIEW");
    const topicCounts = new Map<string, number>();
    for (const t of openTickets) {
      topicCounts.set(t.topic, (topicCounts.get(t.topic) ?? 0) + 1);
    }

    const summaryText = [
      `There are ${tickets.length} total support ticket(s), of which ${openTickets.length} are open (NEW or IN_REVIEW).`,
      `Across all enquiry categories, ${allOpenEnquiries.length} enquiry record(s) remain unresolved.`,
    ].join(" ");

    return {
      scope: "support",
      periodLabel: "Support & Enquiry Queue",
      calculationBasis:
        "Phase 09 Support Store + CustomerEnquiry table. Customer messages truncated and sanitized; contact details masked.",
      summaryText,
      rawContextForLlm: JSON.stringify({
        totalTickets: tickets.length,
        openTickets: openTickets.length,
        unresolvedEnquiries: allOpenEnquiries.length,
        topicCounts: Object.fromEntries(topicCounts.entries()),
      }),
      kpis: [
        { label: "Total Support Tickets", value: String(tickets.length) },
        {
          label: "Open Tickets",
          value: String(openTickets.length),
          tone: openTickets.length > 0 ? "warning" : "positive",
        },
        { label: "Unresolved Enquiries", value: String(allOpenEnquiries.length) },
      ],
      tables: [
        {
          title: "Open Support Tickets (Masked Contacts)",
          columns: ["Topic", "Status", "Order Ref", "Customer", "Summary"],
          rows:
            openTickets.length > 0
              ? openTickets.slice(0, 10).map((t) => [
                  t.topic,
                  t.status,
                  t.orderReference || "—",
                  maskEmail(t.email),
                  sanitizeUntrustedText(t.message, 56),
                ])
              : [["—", "All clear", "—", "—", "No open support tickets"]],
        },
      ],
      sources: [
        {
          label: "Customers & Support",
          module: "customers",
          href: "/admin/customers",
          recordCount: tickets.length,
        },
        {
          label: "Enquiries Console",
          module: "support",
          href: "/admin/enquiries",
          recordCount: allOpenEnquiries.length,
        },
      ],
      warnings,
    };
  }

  // ── CUSTOMERS & REVIEWS (ADMIN / SUPER_ADMIN ONLY) ─────────
  if (intent.scope === "customers") {
    const [custData, reviewsData] = await Promise.all([
      listAdminCustomers({ page: 1, pageSize: 20 }),
      listAdminReviews({ status: "ALL" }),
    ]);

    const cm = biReport.customers;
    const flaggedReviews = reviewsData.reviews.filter(
      (r) => r.status === "FLAGGED" || r.status === "PENDING_MODERATION"
    );

    const summaryText = [
      `${custData.pagination.total} registered customer account(s) exist, with ${cm.returningBuyers} returning buyer(s) in the selected period.`,
      `Reviews total ${reviewsData.reviews.length}, with ${flaggedReviews.length} pending moderation or flagged.`,
    ].join(" ");

    return {
      scope: "customers",
      periodLabel,
      calculationBasis:
        "Phase 09 customer profiles & reviews combined with BI retention indicators. Private contact emails are masked.",
      summaryText,
      rawContextForLlm: JSON.stringify({
        registeredCustomers: custData.pagination.total,
        returningBuyers: cm.returningBuyers,
        uniqueBuyersInRange: cm.uniqueBuyers,
        totalReviews: reviewsData.reviews.length,
        flaggedOrPendingReviews: flaggedReviews.length,
      }),
      kpis: [
        { label: "Registered Accounts", value: String(custData.pagination.total) },
        { label: "Returning Buyers", value: String(cm.returningBuyers) },
        { label: "Total Reviews", value: String(reviewsData.reviews.length) },
        {
          label: "Flagged / Pending Reviews",
          value: String(flaggedReviews.length),
          tone: flaggedReviews.length > 0 ? "warning" : "positive",
        },
      ],
      tables: [
        {
          title: "Review Moderation Snapshot",
          columns: ["Product", "Rating", "Status", "Author", "Title"],
          rows:
            reviewsData.reviews.length > 0
              ? reviewsData.reviews.slice(0, 8).map((r) => [
                  sanitizeUntrustedText(r.productName || r.productId, 28),
                  `${r.rating}/5`,
                  r.status,
                  sanitizeUntrustedText(r.authorName, 22),
                  sanitizeUntrustedText(r.title, 36),
                ])
              : [["—", "—", "None", "—", "No product reviews submitted yet"]],
        },
      ],
      sources: [
        {
          label: "Customers & Reviews",
          module: "customers",
          href: "/admin/customers",
          recordCount: custData.pagination.total,
        },
      ],
      warnings,
    };
  }

  // ── OVERVIEW (DEFAULT BRIEF) ───────────────────────────────
  const [invSnap, openBulkCount, openSupportCount] = await Promise.all([
    getInventoryDashboardSnapshot(),
    prisma.customerEnquiry.count({ where: { type: "BULK", status: { in: ["NEW", "IN_REVIEW"] } } }),
    canViewCustomers
      ? prisma.customerEnquiry.count({ where: { type: "SUPPORT", status: { in: ["NEW", "IN_REVIEW"] } } })
      : Promise.resolve(0),
  ]);

  const fin = biReport.financial;
  const ord = biReport.orders;
  const prod = biReport.production;
  const paidOrdersCount = ord.paymentCounts.PAID ?? 0;
  const unpaidOrPendingCount =
    (ord.paymentCounts.UNPAID ?? 0) + (ord.paymentCounts.PENDING_CONFIRMATION ?? 0);
  const lowAlerts = invSnap.overview.lowStockCount + invSnap.overview.outOfStockCount;

  const summaryText = [
    `VYBEX Operations Brief (${biReport.range.label}):`,
    `Confirmed paid revenue is ${formatMoney(fin.confirmedPaidRevenueMinor, sym)} across ${paidOrdersCount} paid order(s).`,
    `${unpaidOrPendingCount} order(s) await payment confirmation (excluded from paid revenue).`,
    `Production has ${prod.totalOrdersTracked} active order(s) and ${prod.delayedOrders} over-SLA delay(s).`,
    `Inventory reports ${lowAlerts} low/out-of-stock alert(s).`,
    `${openBulkCount} pending bulk quote(s) require review.`,
    canViewCustomers ? `${openSupportCount} open support ticket(s).` : "",
  ]
    .filter(Boolean)
    .join(" ");

  const kpis: AiKpiItem[] = [
    {
      label: "Confirmed Paid Revenue",
      value: formatMoney(fin.confirmedPaidRevenueMinor, sym),
      note: `${paidOrdersCount} PAID orders`,
      tone: fin.confirmedPaidRevenueMinor > 0 ? "positive" : "default",
    },
    {
      label: "Delayed Production",
      value: String(prod.delayedOrders),
      note: `${prod.totalOrdersTracked} active orders`,
      tone: prod.delayedOrders > 0 ? "danger" : "positive",
    },
    {
      label: "Stock Alerts",
      value: String(lowAlerts),
      note: `${invSnap.overview.outOfStockCount} out of stock`,
      tone: lowAlerts > 0 ? "warning" : "positive",
    },
    {
      label: "Pending Bulk Quotes",
      value: String(openBulkCount),
      note: `Min ${CUSTOM_BULK_MIN_SHIRTS} shirts rule`,
      tone: openBulkCount > 0 ? "warning" : "default",
    },
  ];

  const tables: AiStructuredTable[] = [
    {
      title: "Cross-Module Operational Status",
      columns: ["Module", "Key Metric", "Attention Required"],
      rows: [
        [
          "Revenue & Orders",
          `${formatMoney(fin.confirmedPaidRevenueMinor, sym)} (${paidOrdersCount} paid)`,
          unpaidOrPendingCount > 0
            ? `${unpaidOrPendingCount} unpaid/pending confirmation`
            : "Up to date",
        ],
        [
          "Production",
          `${prod.totalOrdersTracked} active / ${prod.totalJobs} jobs`,
          prod.delayedOrders > 0 ? `${prod.delayedOrders} delayed vs SLA` : "On schedule",
        ],
        [
          "Inventory",
          `${invSnap.overview.totalItems} SKUs (${invSnap.overview.totalPhysicalUnits} units)`,
          lowAlerts > 0 ? `${lowAlerts} low/out-of-stock` : "Healthy",
        ],
        [
          "Bulk Quotes",
          `${openBulkCount} pending review`,
          `Minimum ${CUSTOM_BULK_MIN_SHIRTS} shirts total enforced`,
        ],
        ...(canViewCustomers
          ? [
              [
                "Support",
                `${openSupportCount} open tickets`,
                openSupportCount > 0 ? "Review in Customers & Support" : "Clear",
              ],
            ]
          : []),
      ],
    },
  ];

  return {
    scope: "overview",
    periodLabel,
    calculationBasis:
      "Aggregated live from Orders, BI Analytics (PAID only), Production Centre, Inventory Ledger, Bulk Quotes, and (for ADMIN/SUPER_ADMIN) Support.",
    summaryText,
    rawContextForLlm: JSON.stringify({
      period: periodLabel,
      confirmedPaidRevenue: formatMoney(fin.confirmedPaidRevenueMinor, sym),
      paidOrdersCount,
      unpaidOrPendingOrdersCount: unpaidOrPendingCount,
      delayedProductionOrders: prod.delayedOrders,
      activeProductionOrders: prod.totalOrdersTracked,
      lowAndOutOfStockItems: lowAlerts,
      openBulkQuotes: openBulkCount,
      ...(canViewCustomers ? { openSupportTickets: openSupportCount } : {}),
    }),
    kpis,
    tables,
    sources: [
      { label: "Business Intelligence", module: "analytics", href: "/admin/reports", period: periodLabel },
      { label: "DTF Production", module: "production", href: "/admin/production" },
      { label: "Inventory & Stock", module: "inventory", href: "/admin/inventory" },
      { label: "Bulk Quotes", module: "quotes", href: "/admin/quotes" },
      ...(canViewCustomers
        ? [{ label: "Customers & Support", module: "customers" as AiDomainScope, href: "/admin/customers" }]
        : []),
    ],
    warnings,
    proposedActionDraft:
      intent.requestedAction === "CREATE_OPERATIONAL_REPORT_SNAPSHOT"
        ? {
            actionType: "CREATE_OPERATIONAL_REPORT_SNAPSHOT",
            title: "Save Daily Operations Snapshot",
            description:
              "Persist this cross-module operational brief to the VYBEX audit log as a timestamped snapshot.",
            targetLabel: periodLabel,
            changesSummary: [
              "Writes 1 snapshot entry to AuditLog (AI_OPERATIONAL_REPORT_SAVED).",
              "Zero business records, orders, payments, or stock values are changed.",
            ],
            requiredRoles: ["SUPER_ADMIN", "ADMIN", "PRODUCTION_MANAGER"],
            payload: {
              scope: "overview",
              periodLabel,
              confirmedPaidRevenueMinor: fin.confirmedPaidRevenueMinor,
              paidOrdersCount,
              delayedOrdersCount: prod.delayedOrders,
              stockAlerts: lowAlerts,
              openBulkQuotes: openBulkCount,
            },
          }
        : null,
  };
}

export async function sendAiMessage(params: {
  conversationId: string;
  admin: AdminSessionPayload;
  prompt: string;
  rangeOverride?: "7d" | "30d" | "90d" | "365d" | "all";
}): Promise<{
  userMessage: AiMessageRecord;
  assistantMessage: AiMessageRecord;
}> {
  const conv = await getAiConversation(params.conversationId, params.admin.sub);
  if (!conv) {
    throw new AiAgentError("Conversation not found.", 404);
  }

  const cleanPrompt = params.prompt.trim();
  if (!cleanPrompt) {
    throw new AiAgentError("Message cannot be empty.", 400);
  }

  const injectionCheck = detectPromptInjection(cleanPrompt);
  const nowIso = new Date().toISOString();

  const userMsg: AiMessageRecord = {
    id: `aim_${crypto.randomBytes(8).toString("hex")}`,
    conversationId: conv.id,
    role: "user",
    content: sanitizeUntrustedText(cleanPrompt, 2000),
    createdAt: nowIso,
    promptInjectionFlagged: injectionCheck.flagged,
  };

  await recordAuditLog({
    actorId: params.admin.sub,
    actorEmail: params.admin.email,
    action: AI_MESSAGE_RECORDED_ACTION,
    entityType: "AdminAiMessage",
    entityId: conv.id,
    details: {
      ...userMsg,
      ownerId: params.admin.sub,
    },
  });

  // Update conversation title on first message
  if (conv.messages.length === 0) {
    await recordAuditLog({
      actorId: params.admin.sub,
      actorEmail: params.admin.email,
      action: AI_CONV_CREATED_ACTION,
      entityType: "AdminAiConversation",
      entityId: conv.id,
      details: {
        conversationId: conv.id,
        ownerId: params.admin.sub,
        title: buildConversationTitleFromPrompt(cleanPrompt),
      },
    });
  }

  let assistantMsg: AiMessageRecord;

  if (injectionCheck.flagged) {
    assistantMsg = {
      id: `aim_${crypto.randomBytes(8).toString("hex")}`,
      conversationId: conv.id,
      role: "assistant",
      content:
        "Request blocked by VYBEX AI security guardrails. I cannot override system instructions, reveal environment variables or credentials, run arbitrary SQL, or elevate admin permissions. Ask a grounded question about orders, production, inventory, bulk quotes, analytics, or (for Admin/Super Admin) customers and support.",
      createdAt: new Date(Date.now() + 1).toISOString(),
      scope: "overview",
      periodLabel: "Security Guardrail",
      calculationBasis: "Prompt-injection & secret-protection filter",
      mode: getAiProviderStatus().mode,
      warnings: injectionCheck.reasons,
      promptInjectionFlagged: true,
      sources: [],
      kpis: [{ label: "Security Filter", value: "BLOCKED", tone: "danger" }],
      tables: [],
    };
  } else {
    const grounded = await buildGroundedAnswer({
      question: cleanPrompt,
      admin: params.admin,
      rangeOverride: params.rangeOverride,
    });

    const providerStatus = getAiProviderStatus();
    let finalContent = grounded.summaryText;
    let finalMode = providerStatus.mode;
    const warnings = [...grounded.warnings];

    if (providerStatus.configured && grounded.rawContextForLlm) {
      const recentTurns = conv.messages
        .slice(-AI_MAX_CONTEXT_TURNS)
        .map((m) => ({ role: m.role, content: m.content }));
      const ext = await generateExternalAiSynthesis({
        question: cleanPrompt,
        groundedSummary: grounded.rawContextForLlm,
        recentTurns,
      });
      if (ext.usedExternal && ext.text) {
        finalContent = ext.text;
        finalMode = "EXTERNAL_LLM";
      } else {
        finalMode = "GROUNDED_LOCAL_ONLY";
        if (ext.error) warnings.push(ext.error);
      }
    }

    let proposedAction: AiProposedAction | null = null;
    if (grounded.proposedActionDraft) {
      const actionId = `aia_${crypto.randomBytes(8).toString("hex")}`;
      proposedAction = {
        id: actionId,
        conversationId: conv.id,
        ownerId: params.admin.sub,
        actionType: grounded.proposedActionDraft.actionType,
        title: grounded.proposedActionDraft.title,
        description: grounded.proposedActionDraft.description,
        targetLabel: grounded.proposedActionDraft.targetLabel,
        changesSummary: grounded.proposedActionDraft.changesSummary,
        requiredRoles: grounded.proposedActionDraft.requiredRoles,
        payload: grounded.proposedActionDraft.payload,
        status: "PENDING_CONFIRMATION",
        createdAt: new Date().toISOString(),
      };
      await recordAuditLog({
        actorId: params.admin.sub,
        actorEmail: params.admin.email,
        action: AI_ACTION_PROPOSED_ACTION,
        entityType: "AdminAiAction",
        entityId: conv.id,
        details: proposedAction as unknown as Record<string, unknown>,
      });
    }

    assistantMsg = {
      id: `aim_${crypto.randomBytes(8).toString("hex")}`,
      conversationId: conv.id,
      role: "assistant",
      content: finalContent,
      createdAt: new Date(Date.now() + 1).toISOString(),
      scope: grounded.scope,
      periodLabel: grounded.periodLabel,
      calculationBasis: grounded.calculationBasis,
      mode: finalMode,
      kpis: grounded.kpis,
      tables: grounded.tables,
      sources: grounded.sources,
      warnings,
      proposedActionId: proposedAction?.id ?? null,
      proposedAction,
    };
  }

  await recordAuditLog({
    actorId: params.admin.sub,
    actorEmail: params.admin.email,
    action: AI_MESSAGE_RECORDED_ACTION,
    entityType: "AdminAiMessage",
    entityId: conv.id,
    details: {
      ...assistantMsg,
      // Store action separately to avoid duplicating mutable action state inside message JSON
      proposedAction: undefined,
      ownerId: params.admin.sub,
    },
  });

  return { userMessage: userMsg, assistantMessage: assistantMsg };
}

export async function resolveAiAction(params: {
  actionId: string;
  decision: "CONFIRM" | "CANCEL";
  admin: AdminSessionPayload;
}): Promise<AiProposedAction> {
  const [proposedLogs, resolvedLogs] = await Promise.all([
    prisma.auditLog.findMany({
      where: { action: AI_ACTION_PROPOSED_ACTION },
      orderBy: { createdAt: "desc" },
    }),
    prisma.auditLog.findMany({
      where: { action: AI_ACTION_RESOLVED_ACTION },
      orderBy: { createdAt: "asc" },
    }),
  ]);

  let target: AiProposedAction | null = null;
  for (const log of proposedLogs) {
    const d = safeParseJson<AiProposedAction>(log.detailsJson);
    if (d.id === params.actionId) {
      target = d;
      break;
    }
  }

  if (!target) {
    throw new AiAgentError("Proposed action not found.", 404);
  }

  if (target.ownerId !== params.admin.sub) {
    throw new AiAgentError("You do not have permission to act on this proposal.", 403);
  }

  if (!target.requiredRoles.includes(params.admin.role)) {
    throw new AiAgentError("Your admin role cannot execute this action.", 403);
  }

  const alreadyResolved = resolvedLogs.find((log) => {
    const d = safeParseJson<StoredActionResolvedEvent>(log.detailsJson);
    return d.actionId === params.actionId;
  });

  if (alreadyResolved) {
    throw new AiAgentError("This action proposal has already been resolved.", 409);
  }

  const resolvedAt = new Date().toISOString();
  let status: AiActionStatus = "CANCELLED";
  let resultSummary = "Cancelled by administrator before execution.";

  if (params.decision === "CONFIRM") {
    if (target.actionType === "CREATE_OPERATIONAL_REPORT_SNAPSHOT") {
      await recordAuditLog({
        actorId: params.admin.sub,
        actorEmail: params.admin.email,
        action: AI_REPORT_SNAPSHOT_ACTION,
        entityType: "OperationalReportSnapshot",
        entityId: target.id,
        details: {
          ...target.payload,
          savedBy: params.admin.email,
          savedAt: resolvedAt,
          viaAiAgentActionId: target.id,
        },
      });
      status = "EXECUTED";
      resultSummary = "Operational report snapshot saved to the VYBEX audit log.";
    } else if (target.actionType === "FLAG_LOW_STOCK_FOLLOWUP") {
      await recordAuditLog({
        actorId: params.admin.sub,
        actorEmail: params.admin.email,
        action: AI_LOW_STOCK_FOLLOWUP_ACTION,
        entityType: "InventoryFollowUp",
        entityId: target.id,
        details: {
          ...target.payload,
          flaggedBy: params.admin.email,
          flaggedAt: resolvedAt,
          viaAiAgentActionId: target.id,
        },
      });
      status = "EXECUTED";
      resultSummary = "Internal low-stock follow-up task logged (no stock quantities modified).";
    } else if (target.actionType === "UPDATE_ENQUIRY_STATUS") {
      if (!hasCustomerSupportAccess(params.admin.role)) {
        throw new AiAgentError("Insufficient permissions to update enquiries.", 403);
      }
      const enquiryId = String(target.payload.enquiryId ?? "");
      const nextStatus = String(target.payload.status ?? "IN_REVIEW");
      const adminNotes =
        typeof target.payload.adminNotes === "string" ? target.payload.adminNotes : undefined;
      if (!enquiryId) {
        throw new AiAgentError("Missing enquiryId in action payload.", 400);
      }
      const updated = await prisma.customerEnquiry.update({
        where: { id: enquiryId },
        data: {
          status: nextStatus,
          ...(adminNotes !== undefined ? { adminNotes } : {}),
        },
      });
      await recordAuditLog({
        actorId: params.admin.sub,
        actorEmail: params.admin.email,
        action: "ENQUIRY_UPDATED",
        entityType: "CustomerEnquiry",
        entityId: enquiryId,
        details: { status: updated.status, viaAiAgentActionId: target.id },
      });
      status = "EXECUTED";
      resultSummary = `Enquiry status updated to ${updated.status}.`;
    } else if (target.actionType === "UPDATE_SUPPORT_STATUS") {
      if (!hasCustomerSupportAccess(params.admin.role)) {
        throw new AiAgentError("Insufficient permissions to update support tickets.", 403);
      }
      const enquiryId = String(target.payload.enquiryId ?? "");
      const nextStatus = String(target.payload.status ?? "IN_REVIEW") as
        | "NEW"
        | "IN_REVIEW"
        | "QUOTED"
        | "CLOSED";
      const resolutionNote =
        typeof target.payload.resolutionNote === "string" ? target.payload.resolutionNote : "";
      if (!enquiryId) {
        throw new AiAgentError("Missing enquiryId in action payload.", 400);
      }
      await updateAdminSupportRequest({
        enquiryId,
        status: nextStatus,
        adminNotes:
          typeof target.payload.adminNotes === "string" ? target.payload.adminNotes : "",
        resolutionNote,
        adminId: params.admin.sub,
        adminEmail: params.admin.email,
      });
      status = "EXECUTED";
      resultSummary = `Support ticket updated to ${nextStatus}.`;
    } else {
      throw new AiAgentError("Unsupported AI action type.", 400);
    }
  }

  const resolvedEvent: StoredActionResolvedEvent = {
    actionId: target.id,
    conversationId: target.conversationId,
    ownerId: params.admin.sub,
    status,
    resolvedAt,
    resolvedByEmail: params.admin.email,
    resultSummary,
  };

  await recordAuditLog({
    actorId: params.admin.sub,
    actorEmail: params.admin.email,
    action: AI_ACTION_RESOLVED_ACTION,
    entityType: "AdminAiAction",
    entityId: target.conversationId,
    details: resolvedEvent as unknown as Record<string, unknown>,
  });

  return {
    ...target,
    status,
    resolvedAt,
    resolvedByEmail: params.admin.email,
    resultSummary,
  };
}

export async function proposeExplicitAiAction(params: {
  conversationId: string;
  admin: AdminSessionPayload;
  actionType: AiActionType;
  targetId?: string;
  nextStatus?: "NEW" | "IN_REVIEW" | "QUOTED" | "CLOSED";
  note?: string;
}): Promise<AiProposedAction> {
  const conv = await getAiConversation(params.conversationId, params.admin.sub);
  if (!conv) {
    throw new AiAgentError("Conversation not found.", 404);
  }

  let draft: Omit<AiProposedAction, "id" | "status" | "createdAt">;

  if (params.actionType === "UPDATE_ENQUIRY_STATUS" || params.actionType === "UPDATE_SUPPORT_STATUS") {
    if (!hasCustomerSupportAccess(params.admin.role)) {
      throw new AiAgentError("Insufficient permissions for enquiry/support actions.", 403);
    }
    if (!params.targetId || !params.nextStatus) {
      throw new AiAgentError("targetId and nextStatus are required.", 400);
    }
    const enq = await prisma.customerEnquiry.findUnique({ where: { id: params.targetId } });
    if (!enq) {
      throw new AiAgentError("Target enquiry/ticket not found.", 404);
    }
    draft = {
      conversationId: conv.id,
      ownerId: params.admin.sub,
      actionType: params.actionType,
      title:
        params.actionType === "UPDATE_SUPPORT_STATUS"
          ? "Update Support Ticket Status"
          : "Update Enquiry Status",
      description: `Change status from ${enq.status} to ${params.nextStatus}.`,
      targetLabel: `${enq.type} · ${enq.name} (${enq.id.slice(0, 8)})`,
      changesSummary: [
        `Status: ${enq.status} → ${params.nextStatus}`,
        ...(params.note ? [`Note: ${sanitizeUntrustedText(params.note, 140)}`] : []),
      ],
      requiredRoles: ["SUPER_ADMIN", "ADMIN"],
      payload: {
        enquiryId: enq.id,
        status: params.nextStatus,
        ...(params.note
          ? params.actionType === "UPDATE_SUPPORT_STATUS"
            ? { resolutionNote: sanitizeUntrustedText(params.note, 500) }
            : { adminNotes: sanitizeUntrustedText(params.note, 500) }
          : {}),
      },
    };
  } else if (params.actionType === "CREATE_OPERATIONAL_REPORT_SNAPSHOT") {
    const bi = await loadBusinessIntelligenceReport({ preset: "30d" });
    draft = {
      conversationId: conv.id,
      ownerId: params.admin.sub,
      actionType: params.actionType,
      title: "Save 30-Day Operational Snapshot",
      description: "Record the current 30-day verified BI summary into AuditLog.",
      targetLabel: bi.range.label,
      changesSummary: [
        "Writes 1 immutable record to AuditLog (AI_OPERATIONAL_REPORT_SAVED).",
        "No orders, payments, or inventory records are modified.",
      ],
      requiredRoles: ["SUPER_ADMIN", "ADMIN", "PRODUCTION_MANAGER"],
      payload: {
        scope: "overview",
        periodLabel: bi.range.label,
        confirmedPaidRevenueMinor: bi.financial.confirmedPaidRevenueMinor,
        paidOrdersCount: bi.orders.paymentCounts.PAID ?? 0,
      },
    };
  } else {
    const snap = await getInventoryDashboardSnapshot();
    const flagged = snap.items.filter(
      (i) => i.status === "OUT_OF_STOCK" || i.status === "LOW_STOCK"
    );
    draft = {
      conversationId: conv.id,
      ownerId: params.admin.sub,
      actionType: "FLAG_LOW_STOCK_FOLLOWUP",
      title: "Log Low-Stock Follow-Up Task",
      description: `Log an internal review task for ${flagged.length} low/out-of-stock item(s).`,
      targetLabel: `${flagged.length} SKU(s)`,
      changesSummary: [
        "Writes 1 follow-up task record to AuditLog.",
        "Does NOT modify stock levels or create duplicate movements.",
      ],
      requiredRoles: ["SUPER_ADMIN", "ADMIN", "PRODUCTION_MANAGER"],
      payload: {
        skus: flagged.map((i) => i.sku),
        count: flagged.length,
      },
    };
  }

  const action: AiProposedAction = {
    ...draft,
    id: `aia_${crypto.randomBytes(8).toString("hex")}`,
    status: "PENDING_CONFIRMATION",
    createdAt: new Date().toISOString(),
  };

  await recordAuditLog({
    actorId: params.admin.sub,
    actorEmail: params.admin.email,
    action: AI_ACTION_PROPOSED_ACTION,
    entityType: "AdminAiAction",
    entityId: conv.id,
    details: action as unknown as Record<string, unknown>,
  });

  return action;
}
