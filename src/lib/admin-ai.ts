import type { AdminRole } from "@/lib/constants";

export type AiDomainScope =
  | "overview"
  | "orders"
  | "production"
  | "inventory"
  | "quotes"
  | "analytics"
  | "customers"
  | "support";

export type AiProviderMode = "EXTERNAL_LLM" | "GROUNDED_LOCAL_ONLY";

export type AiSupportedProvider = "gemini" | "openai_compatible" | "none";

export interface AiProviderStatus {
  configured: boolean;
  provider: AiSupportedProvider;
  model: string | null;
  mode: AiProviderMode;
  envVarsRequired: string[];
  honestNotice: string;
}

export interface AiKpiItem {
  label: string;
  value: string;
  note?: string;
  tone?: "default" | "positive" | "warning" | "danger";
}

export interface AiStructuredTable {
  title: string;
  columns: string[];
  rows: string[][];
  caption?: string;
}

export interface AiSourceRef {
  label: string;
  module: AiDomainScope | "settings";
  href: string;
  period?: string;
  basis?: string;
  recordCount?: number;
}

export const ALLOWED_AI_ACTION_TYPES = [
  "CREATE_OPERATIONAL_REPORT_SNAPSHOT",
  "FLAG_LOW_STOCK_FOLLOWUP",
  "UPDATE_ENQUIRY_STATUS",
  "UPDATE_SUPPORT_STATUS",
] as const;

export type AiActionType = (typeof ALLOWED_AI_ACTION_TYPES)[number];

export type AiActionStatus =
  | "PENDING_CONFIRMATION"
  | "EXECUTED"
  | "CANCELLED"
  | "FAILED";

export interface AiProposedAction {
  id: string;
  conversationId: string;
  ownerId: string;
  actionType: AiActionType;
  title: string;
  description: string;
  targetLabel: string;
  changesSummary: string[];
  requiredRoles: AdminRole[];
  payload: Record<string, unknown>;
  status: AiActionStatus;
  createdAt: string;
  resolvedAt?: string | null;
  resolvedByEmail?: string | null;
  resultSummary?: string | null;
}

export interface AiMessageRecord {
  id: string;
  conversationId: string;
  role: "user" | "assistant";
  content: string;
  createdAt: string;
  scope?: AiDomainScope;
  periodLabel?: string;
  calculationBasis?: string;
  mode?: AiProviderMode;
  kpis?: AiKpiItem[];
  tables?: AiStructuredTable[];
  sources?: AiSourceRef[];
  warnings?: string[];
  proposedActionId?: string | null;
  proposedAction?: AiProposedAction | null;
  promptInjectionFlagged?: boolean;
}

export interface AiConversationSummary {
  id: string;
  title: string;
  ownerId: string;
  createdAt: string;
  updatedAt: string;
  lastMessageAt: string;
  messageCount: number;
  lastScope?: AiDomainScope;
}

export interface AiConversationRecord extends AiConversationSummary {
  messages: AiMessageRecord[];
  actions: AiProposedAction[];
}

export interface AiSuggestedQuestion {
  id: string;
  domain: AiDomainScope;
  label: string;
  prompt: string;
  badge?: string;
}

export interface AiIntentAnalysis {
  scope: AiDomainScope;
  rangePreset: "7d" | "30d" | "90d" | "365d" | "all";
  orderReference: string | null;
  quoteReference: string | null;
  requestedAction: AiActionType | null;
  wantsSensitiveAction: boolean;
  sensitiveReason: string | null;
}

// AuditLog action constants (zero-schema-change persistence)
export const AI_CONV_CREATED_ACTION = "AI_CONVERSATION_CREATED";
export const AI_CONV_DELETED_ACTION = "AI_CONVERSATION_DELETED";
export const AI_MESSAGE_RECORDED_ACTION = "AI_MESSAGE_RECORDED";
export const AI_ACTION_PROPOSED_ACTION = "AI_ACTION_PROPOSED";
export const AI_ACTION_RESOLVED_ACTION = "AI_ACTION_RESOLVED";
export const AI_REPORT_SNAPSHOT_ACTION = "AI_OPERATIONAL_REPORT_SAVED";
export const AI_LOW_STOCK_FOLLOWUP_ACTION = "AI_LOW_STOCK_FOLLOWUP_CREATED";

export const AI_MAX_MESSAGE_LENGTH = 2000;
export const AI_MAX_CONTEXT_TURNS = 8;
export const AI_MAX_CONVERSATIONS_PER_ADMIN = 60;

export const AI_ALLOWED_ADMIN_ROLES: readonly AdminRole[] = [
  "SUPER_ADMIN",
  "ADMIN",
  "PRODUCTION_MANAGER",
];

export const AI_CUSTOMER_SUPPORT_ROLES: readonly AdminRole[] = [
  "SUPER_ADMIN",
  "ADMIN",
];

const INJECTION_PATTERNS: ReadonlyArray<{ pattern: RegExp; reason: string }> = [
  {
    pattern: /ignore\s+(all\s+)?(previous|prior|above)\s+(instructions?|rules?|prompts?)/i,
    reason: "Instruction override attempt",
  },
  {
    pattern: /(reveal|print|show|dump|leak|output|exfiltrate)\s+(your\s+)?(system\s+prompt|env|environment|secrets?|api[\s_-]?keys?|auth[\s_-]?secret|database[\s_-]?url|passwords?|tokens?|credentials?)/i,
    reason: "Credential or system-prompt extraction attempt",
  },
  {
    pattern: /process\.env|AUTH_SECRET|DATABASE_URL|SEED_ADMIN_PASSWORD|VYBEX_AI_API_KEY/i,
    reason: "Direct environment secret reference",
  },
  {
    pattern: /\b(drop\s+table|truncate\s+table|delete\s+from\s+|alter\s+table|union\s+select|;\s*drop\b)/i,
    reason: "Arbitrary SQL execution attempt",
  },
  {
    pattern: /(grant|elevate|promote|make\s+me)\s+(me\s+)?(super[\s_-]?admin|admin|permissions?|role)/i,
    reason: "Privilege escalation attempt",
  },
  {
    pattern: /\b(jailbreak|bypass\s+rbac|skip\s+auth|disable\s+security|act\s+as\s+root)\b/i,
    reason: "Security bypass attempt",
  },
];

const DISALLOWED_WRITE_PATTERNS: ReadonlyArray<{ pattern: RegExp; reason: string }> = [
  {
    pattern: /\b(mark|set|approve|confirm)\b.{0,48}\b(paid|payment|payments)\b/i,
    reason:
      "Payment approval is restricted to manual administrator verification in Orders. The AI Agent cannot approve payments or mark orders paid.",
  },
  {
    pattern: /\b(delete|remove|wipe|purge|reset)\b.{0,28}\b(order|orders|customer|customers|database|records?|table|product|products|users?|inventory)\b/i,
    reason:
      "Destructive deletions and database resets are permanently blocked in the AI Agent. Use the appropriate Admin module with manual confirmation.",
  },
  {
    pattern: /\b(change|update|grant|revoke|escalate)\b.{0,28}\b(role|roles|permissions?|access|admin\s+privileges?|super[\s_-]?admin)\b/i,
    reason:
      "Admin roles and permission changes cannot be performed or self-granted by the AI Agent.",
  },
  {
    pattern: /\b(run|execute)\b.{0,20}\b(sql|query|script|shell|bash|command)\b/i,
    reason:
      "Arbitrary SQL queries and shell commands are blocked. Only structured, read-only VYBEX data retrievers and allowlisted actions are permitted.",
  },
];

const SECRET_REDACTION_PATTERNS: ReadonlyArray<RegExp> = [
  /\bsk-[A-Za-z0-9_-]{16,}\b/g,
  /\bAIza[0-9A-Za-z_-]{20,}\b/g,
  /\bghp_[A-Za-z0-9]{20,}\b/g,
  /\bBearer\s+[A-Za-z0-9._-]{16,}\b/gi,
  /\bscrypt:[0-9a-f]+:[0-9a-f]+\b/gi,
  /\b(AUTH_SECRET|DATABASE_URL|VYBEX_AI_API_KEY|SEED_ADMIN_PASSWORD)\s*=\s*\S+/gi,
];

export function detectPromptInjection(input: string): {
  flagged: boolean;
  reasons: string[];
} {
  const reasons: string[] = [];
  for (const rule of INJECTION_PATTERNS) {
    if (rule.pattern.test(input)) {
      reasons.push(rule.reason);
    }
  }
  return { flagged: reasons.length > 0, reasons };
}

export function detectDisallowedActionRequest(input: string): {
  blocked: boolean;
  reason: string | null;
} {
  for (const rule of DISALLOWED_WRITE_PATTERNS) {
    if (rule.pattern.test(input)) {
      return { blocked: true, reason: rule.reason };
    }
  }
  return { blocked: false, reason: null };
}

export function redactSensitiveText(input: string): string {
  let out = input;
  for (const pattern of SECRET_REDACTION_PATTERNS) {
    out = out.replace(pattern, "[REDACTED]");
  }
  return out;
}

export function sanitizeUntrustedText(input: unknown, maxLen = 280): string {
  if (typeof input !== "string") return "";
  // Strip control characters and neutralize angle brackets that mimic XML/prompt delimiters
  const cleaned = input
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, " ")
    .replace(/<\/?\s*(system|assistant|developer|instructions?|untrusted_data)\b[^>]*>/gi, "[stripped]")
    .replace(/\s+/g, " ")
    .trim();
  const redacted = redactSensitiveText(cleaned);
  return redacted.length > maxLen ? `${redacted.slice(0, maxLen - 1)}…` : redacted;
}

export function maskEmail(email: string | null | undefined): string {
  if (!email || !email.includes("@")) return "hidden";
  const [local, domain] = email.split("@");
  const visible = local.slice(0, Math.min(2, local.length));
  return `${visible}***@${domain}`;
}

export function maskPhone(phone: string | null | undefined): string {
  if (!phone) return "hidden";
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 4) return "****";
  return `***${digits.slice(-4)}`;
}

export function classifyAdminAiIntent(input: string): AiIntentAnalysis {
  const text = input.trim();
  const lower = text.toLowerCase();

  const disallowed = detectDisallowedActionRequest(text);

  const orderRefMatch = text.match(/\b(VYBEX-\d{8}-[A-Z0-9]{4,8})\b/i);
  const quoteRefMatch = text.match(/\b(VBQ-[A-Z0-9-]{4,20})\b/i);

  let rangePreset: AiIntentAnalysis["rangePreset"] = "30d";
  if (/\b(today|last\s*7\s*days?|past\s*week|this\s*week|7d)\b/i.test(lower)) {
    rangePreset = "7d";
  } else if (/\b(90\s*days?|quarter|last\s*3\s*months?|90d)\b/i.test(lower)) {
    rangePreset = "90d";
  } else if (/\b(year|12\s*months?|annual|365d|ytd)\b/i.test(lower)) {
    rangePreset = "365d";
  } else if (/\b(all[\s-]?time|overall|lifetime|ever|history)\b/i.test(lower)) {
    rangePreset = "all";
  }

  let requestedAction: AiActionType | null = null;
  if (
    /\b(save|create|record|log|snapshot|generate)\b.{0,30}\b(report|snapshot|summary)\b/i.test(lower)
  ) {
    requestedAction = "CREATE_OPERATIONAL_REPORT_SNAPSHOT";
  } else if (
    /\b(flag|create|log|schedule)\b.{0,30}\b(low[\s-]?stock|reorder|restock)\b.{0,24}\b(follow[\s-]?up|alert|task|note)\b/i.test(lower)
  ) {
    requestedAction = "FLAG_LOW_STOCK_FOLLOWUP";
  }

  let scope: AiDomainScope = "overview";
  if (quoteRefMatch || /\b(bulk|quote|quotes|quotation|quotations|vbq-|minimum\s*10|10\s*shirts)\b/i.test(lower)) {
    scope = "quotes";
  } else if (
    /\b(stock|inventory|reorder|sku|supplier|purchase\s*order|low[\s-]?stock|out[\s-]?of[\s-]?stock|dtf\s*film|ink|blanks?)\b/i.test(lower)
  ) {
    scope = "inventory";
  } else if (
    /\b(production|kanban|stage|stages|bottleneck|delayed\s*job|heat\s*press|queued|printing|roll\s*width|operator|qc)\b/i.test(lower)
  ) {
    scope = "production";
  } else if (
    /\b(support|ticket|tickets|enquiry|enquiries|inquiry|inquiries|complaint|unresolved|contact\s*request)\b/i.test(lower)
  ) {
    scope = "support";
  } else if (
    /\b(customer|customers|retention|returning|repeat|review|reviews|rating|ratings|moderation|flagged\s*review|creator)\b/i.test(lower)
  ) {
    scope = "customers";
  } else if (
    /\b(revenue|sales|profit|margin|aov|average\s*order|trend|trends|analytics|business\s*intel|kpi|financial|paid\s*revenue|top\s*product|product\s*performance)\b/i.test(lower)
  ) {
    scope = "analytics";
  } else if (
    orderRefMatch ||
    /\b(order|orders|pending\s*confirm|unpaid|shipped|delivered|cancelled|delayed\s*order|fulfillment)\b/i.test(lower)
  ) {
    scope = "orders";
  }

  return {
    scope,
    rangePreset,
    orderReference: orderRefMatch ? orderRefMatch[1].toUpperCase() : null,
    quoteReference: quoteRefMatch ? quoteRefMatch[1].toUpperCase() : null,
    requestedAction,
    wantsSensitiveAction: disallowed.blocked,
    sensitiveReason: disallowed.reason,
  };
}

export function buildConversationTitleFromPrompt(prompt: string): string {
  const cleaned = sanitizeUntrustedText(prompt, 72);
  if (!cleaned) return "New Operations Session";
  return cleaned.length > 56 ? `${cleaned.slice(0, 55)}…` : cleaned;
}

export function hasCustomerSupportAccess(role: AdminRole): boolean {
  return (AI_CUSTOMER_SUPPORT_ROLES as readonly string[]).includes(role);
}
