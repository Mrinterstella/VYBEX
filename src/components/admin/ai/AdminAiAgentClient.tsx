"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowUpRight,
  Check,
  Copy,
  Cpu,
  Database,
  ExternalLink,
  History,
  Menu,
  Plus,
  Send,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import type {
  AiConversationRecord,
  AiConversationSummary,
  AiMessageRecord,
  AiProposedAction,
  AiProviderStatus,
  AiSuggestedQuestion,
} from "@/lib/admin-ai";

interface StatusPayload {
  provider: AiProviderStatus;
  role: string;
  capabilities: {
    orders: boolean;
    production: boolean;
    inventory: boolean;
    quotes: boolean;
    analytics: boolean;
    customers: boolean;
    support: boolean;
    writeMode: string;
    blockedOperations: string[];
  };
  suggestions: AiSuggestedQuestion[];
}

type RangeChoice = "auto" | "7d" | "30d" | "90d" | "365d" | "all";

const RANGE_OPTIONS: Array<{ value: RangeChoice; label: string }> = [
  { value: "auto", label: "Auto Range" },
  { value: "7d", label: "7 Days" },
  { value: "30d", label: "30 Days" },
  { value: "90d", label: "90 Days" },
  { value: "365d", label: "1 Year" },
  { value: "all", label: "All Time" },
];

function toneClass(tone?: "default" | "positive" | "warning" | "danger") {
  if (tone === "positive") return "text-emerald-700 dark:text-emerald-300";
  if (tone === "warning") return "text-amber-700 dark:text-amber-300";
  if (tone === "danger") return "text-red-700 dark:text-red-300";
  return "text-vx-heading";
}

function formatTime(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
}

export function AdminAiAgentClient() {
  const [statusData, setStatusData] = useState<StatusPayload | null>(null);
  const [conversations, setConversations] = useState<AiConversationSummary[]>([]);
  const [activeConv, setActiveConv] = useState<AiConversationRecord | null>(null);
  const [loadingInit, setLoadingInit] = useState(true);
  const [loadingConv, setLoadingConv] = useState(false);
  const [sending, setSending] = useState(false);
  const [resolvingActionId, setResolvingActionId] = useState<string | null>(null);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [prompt, setPrompt] = useState("");
  const [rangeChoice, setRangeChoice] = useState<RangeChoice>("auto");
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);
  const [showBoundaries, setShowBoundaries] = useState(false);

  const endRef = useRef<HTMLDivElement>(null);

  const fetchConversations = useCallback(async () => {
    const res = await fetch("/api/admin/ai/conversations", { cache: "no-store" });
    const json = (await res.json()) as {
      ok: boolean;
      data?: { conversations: AiConversationSummary[] };
      error?: string;
    };
    if (!res.ok || !json.ok) {
      throw new Error(json.error || "Failed to load conversations.");
    }
    return json.data?.conversations ?? [];
  }, []);

  const loadConversation = useCallback(async (conversationId: string) => {
    setLoadingConv(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/ai/conversations/${encodeURIComponent(conversationId)}`, {
        cache: "no-store",
      });
      const json = (await res.json()) as {
        ok: boolean;
        data?: { conversation: AiConversationRecord };
        error?: string;
      };
      if (!res.ok || !json.ok || !json.data) {
        throw new Error(json.error || "Failed to load conversation.");
      }
      setActiveConv(json.data.conversation);
      setSidebarOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load conversation.");
    } finally {
      setLoadingConv(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function init() {
      setLoadingInit(true);
      setError(null);
      try {
        const [statusRes, convList] = await Promise.all([
          fetch("/api/admin/ai/status", { cache: "no-store" }),
          fetchConversations(),
        ]);
        const statusJson = (await statusRes.json()) as {
          ok: boolean;
          data?: StatusPayload;
          error?: string;
        };
        if (!statusRes.ok || !statusJson.ok || !statusJson.data) {
          throw new Error(statusJson.error || "Failed to load AI Agent status.");
        }
        if (cancelled) return;
        setStatusData(statusJson.data);
        setConversations(convList);
        if (convList.length > 0) {
          await loadConversation(convList[0].id);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Unable to initialize AI Agent.");
        }
      } finally {
        if (!cancelled) setLoadingInit(false);
      }
    }
    void init();
    return () => {
      cancelled = true;
    };
  }, [fetchConversations, loadConversation]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "auto", block: "end" });
  }, [activeConv?.messages.length, sending]);

  async function createNewConversation(): Promise<AiConversationSummary | null> {
    setError(null);
    try {
      const res = await fetch("/api/admin/ai/conversations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: "New Operations Session" }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        data?: { conversation: AiConversationSummary };
        error?: string;
      };
      if (!res.ok || !json.ok || !json.data) {
        throw new Error(json.error || "Could not create session.");
      }
      const created = json.data.conversation;
      setConversations((prev) => [created, ...prev]);
      setActiveConv({ ...created, messages: [], actions: [] });
      setSidebarOpen(false);
      return created;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create session.");
      return null;
    }
  }

  async function handleDeleteConversation(id: string) {
    setError(null);
    try {
      const res = await fetch(`/api/admin/ai/conversations/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      const json = (await res.json()) as { ok: boolean; error?: string };
      if (!res.ok || !json.ok) {
        throw new Error(json.error || "Could not delete session.");
      }
      setPendingDeleteId(null);
      const updatedList = conversations.filter((c) => c.id !== id);
      setConversations(updatedList);
      if (activeConv?.id === id) {
        if (updatedList.length > 0) {
          await loadConversation(updatedList[0].id);
        } else {
          setActiveConv(null);
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete session.");
    }
  }

  async function handleSendPrompt(overridePrompt?: string) {
    const text = (overridePrompt ?? prompt).trim();
    if (!text || sending) return;

    setSending(true);
    setError(null);
    try {
      let targetConvId = activeConv?.id ?? null;
      if (!targetConvId) {
        const created = await createNewConversation();
        if (!created) return;
        targetConvId = created.id;
      }

      const payload: { prompt: string; range?: "7d" | "30d" | "90d" | "365d" | "all" } = {
        prompt: text,
      };
      if (rangeChoice !== "auto") {
        payload.range = rangeChoice;
      }

      const res = await fetch(
        `/api/admin/ai/conversations/${encodeURIComponent(targetConvId)}/messages`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      const json = (await res.json()) as {
        ok: boolean;
        data?: {
          userMessage: AiMessageRecord;
          assistantMessage: AiMessageRecord;
        };
        error?: string;
      };
      if (!res.ok || !json.ok || !json.data) {
        throw new Error(json.error || "Failed to get AI Agent response.");
      }

      if (!overridePrompt) setPrompt("");

      const { userMessage, assistantMessage } = json.data;
      setActiveConv((prev) => {
        if (!prev || prev.id !== targetConvId) return prev;
        return {
          ...prev,
          messageCount: prev.messageCount + 2,
          lastMessageAt: assistantMessage.createdAt,
          updatedAt: assistantMessage.createdAt,
          lastScope: assistantMessage.scope,
          messages: [...prev.messages, userMessage, assistantMessage],
          actions: assistantMessage.proposedAction
            ? [...prev.actions, assistantMessage.proposedAction]
            : prev.actions,
        };
      });

      const refreshedList = await fetchConversations();
      setConversations(refreshedList);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to send message.");
    } finally {
      setSending(false);
    }
  }

  async function handleActionDecision(
    actionId: string,
    decision: "CONFIRM" | "CANCEL"
  ) {
    setResolvingActionId(actionId);
    setError(null);
    try {
      const res = await fetch(
        `/api/admin/ai/actions/${encodeURIComponent(actionId)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ decision }),
        }
      );
      const json = (await res.json()) as {
        ok: boolean;
        data?: { action: AiProposedAction };
        error?: string;
      };
      if (!res.ok || !json.ok || !json.data) {
        throw new Error(json.error || "Failed to resolve action.");
      }
      const resolved = json.data.action;
      setActiveConv((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          actions: prev.actions.map((a) => (a.id === resolved.id ? resolved : a)),
          messages: prev.messages.map((m) =>
            m.proposedActionId === resolved.id
              ? { ...m, proposedAction: resolved }
              : m
          ),
        };
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not process action decision.");
    } finally {
      setResolvingActionId(null);
    }
  }

  async function handleQuickSnapshot() {
    if (sending) return;
    setError(null);
    try {
      let targetConvId = activeConv?.id ?? null;
      if (!targetConvId) {
        const created = await createNewConversation();
        if (!created) return;
        targetConvId = created.id;
      }
      await handleSendPrompt(
        "Save an operational report snapshot of VYBEX over the last 30 days."
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to propose snapshot.");
    }
  }

  async function copyAnswer(msg: AiMessageRecord) {
    const lines = [msg.content];
    if (msg.periodLabel) lines.push(`Period: ${msg.periodLabel}`);
    if (msg.calculationBasis) lines.push(`Basis: ${msg.calculationBasis}`);
    if (msg.tables?.length) {
      for (const table of msg.tables) {
        lines.push("", table.title);
        lines.push(table.columns.join(" | "));
        for (const row of table.rows) {
          lines.push(row.join(" | "));
        }
      }
    }
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setCopiedMsgId(msg.id);
      setTimeout(() => setCopiedMsgId(null), 1800);
    } catch {
      setError("Clipboard copy is unavailable in this browser.");
    }
  }

  const provider = statusData?.provider;
  const suggestions = statusData?.suggestions ?? [];

  return (
    <div className="min-h-screen flex flex-col bg-vx-bg text-vx-text">
      {/* Compact Header */}
      <header className="border-b border-vx-divider bg-vx-surface px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setSidebarOpen((v) => !v)}
            aria-label="Toggle session history"
            className="lg:hidden inline-flex items-center justify-center p-2 border border-vx-input-border bg-vx-surface-elevated text-vx-heading hover:bg-vx-accent hover:text-vx-accent-ink transition-colors"
          >
            {sidebarOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
          <div className="w-9 h-9 border border-vx-input-border bg-vx-surface-elevated flex items-center justify-center text-vx-heading shrink-0">
            <Cpu className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h1 className="font-display text-xl sm:text-2xl font-bold text-vx-heading leading-tight">
              AI Operations Agent
            </h1>
            <p className="font-mono text-[11px] text-vx-muted truncate">
              Admin-only grounded intelligence · Read-only by default · Confirmation-gated actions
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {provider && (
            <div
              className={`inline-flex items-center gap-2 border px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-wider ${
                provider.configured
                  ? "border-emerald-600/50 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200"
                  : "border-vx-input-border bg-vx-surface-elevated text-vx-muted"
              }`}
              title={provider.honestNotice}
            >
              <Database className="w-3.5 h-3.5 shrink-0" />
              <span>
                {provider.configured
                  ? `${provider.provider} · ${provider.model}`
                  : "Local Grounded Mode"}
              </span>
            </div>
          )}

          <button
            type="button"
            onClick={() => setShowBoundaries((v) => !v)}
            className="inline-flex items-center gap-1.5 border border-vx-input-border bg-vx-surface-elevated px-3 py-1.5 font-mono text-[10px] uppercase tracking-wider text-vx-heading hover:bg-vx-accent hover:text-vx-accent-ink transition-colors"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            Guardrails
          </button>

          <button
            type="button"
            onClick={handleQuickSnapshot}
            disabled={sending || loadingInit}
            className="inline-flex items-center gap-1.5 border border-vx-accent bg-vx-accent px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-vx-accent-ink hover:opacity-90 disabled:opacity-50 transition-opacity"
          >
            <Plus className="w-3.5 h-3.5" />
            Snapshot
          </button>
        </div>
      </header>

      {/* Expandable Guardrails / Provider Transparency Banner */}
      {showBoundaries && statusData && (
        <section className="border-b border-vx-divider bg-vx-surface-elevated px-4 sm:px-6 py-4 grid gap-4 md:grid-cols-2">
          <div className="space-y-1.5">
            <h2 className="font-mono text-[11px] font-bold uppercase tracking-wider text-vx-heading">
              Provider Status &amp; Activation
            </h2>
            <p className="text-xs text-vx-text leading-relaxed">
              {statusData.provider.honestNotice}
            </p>
            {!statusData.provider.configured && (
              <p className="font-mono text-[11px] text-vx-muted">
                Optional server env vars for external LLM synthesis:{" "}
                {statusData.provider.envVarsRequired.join(", ")}.
              </p>
            )}
          </div>
          <div className="space-y-1.5">
            <h2 className="font-mono text-[11px] font-bold uppercase tracking-wider text-vx-heading">
              Active Role ({statusData.role}) &amp; Blocked Operations
            </h2>
            <p className="text-xs text-vx-muted">
              Modules accessible: Orders, Production, Inventory, Bulk Quotes, BI Analytics
              {statusData.capabilities.customers ? ", Customers, Reviews & Support" : " (Customers/Support restricted)"}.
            </p>
            <ul className="text-[11px] text-vx-text space-y-0.5 list-disc pl-4">
              {statusData.capabilities.blockedOperations.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {/* Main 3-Zone Workspace */}
      <div className="flex-1 flex min-h-[calc(100vh-88px)] relative">
        {/* Session History Sidebar */}
        <aside
          aria-label="AI session history"
          className={`${
            sidebarOpen ? "flex fixed inset-y-0 left-0 z-40 shadow-lg" : "hidden"
          } lg:flex lg:static flex-col w-72 shrink-0 border-r border-vx-divider bg-vx-surface`}
        >
          <div className="p-3 border-b border-vx-divider flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-vx-heading">
              <History className="w-3.5 h-3.5" />
              Your Sessions
            </span>
            <button
              type="button"
              onClick={createNewConversation}
              disabled={loadingInit}
              className="inline-flex items-center gap-1 border border-vx-input-border bg-vx-surface-elevated px-2.5 py-1 font-mono text-[10px] font-bold uppercase text-vx-heading hover:bg-vx-accent hover:text-vx-accent-ink disabled:opacity-50 transition-colors"
            >
              <Plus className="w-3 h-3" />
              New
            </button>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-vx-divider">
            {loadingInit ? (
              <div className="p-4 font-mono text-xs text-vx-muted">Loading sessions…</div>
            ) : conversations.length === 0 ? (
              <div className="p-4 text-xs text-vx-muted leading-relaxed">
                No private sessions yet. Ask a business question or select a prompt to start an audited session.
              </div>
            ) : (
              conversations.map((conv) => {
                const isActive = activeConv?.id === conv.id;
                const confirmingDelete = pendingDeleteId === conv.id;
                return (
                  <div
                    key={conv.id}
                    className={`p-3 transition-colors ${
                      isActive ? "bg-vx-surface-elevated border-l-2 border-vx-accent" : "hover:bg-vx-surface-elevated/60"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => void loadConversation(conv.id)}
                        className="text-left flex-1 min-w-0"
                      >
                        <p className="text-xs font-semibold text-vx-heading truncate">
                          {conv.title}
                        </p>
                        <p className="font-mono text-[10px] text-vx-muted mt-0.5">
                          {conv.messageCount} msgs · {formatTime(conv.lastMessageAt)}
                        </p>
                      </button>
                      {!confirmingDelete && (
                        <button
                          type="button"
                          onClick={() => setPendingDeleteId(conv.id)}
                          aria-label={`Delete session ${conv.title}`}
                          className="p-1 text-vx-muted hover:text-red-700 dark:hover:text-red-400 shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    {confirmingDelete && (
                      <div className="mt-2 pt-2 border-t border-vx-divider flex items-center justify-between gap-2">
                        <span className="font-mono text-[10px] text-vx-muted">Delete session?</span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setPendingDeleteId(null)}
                            className="border border-vx-input-border px-2 py-0.5 font-mono text-[10px] text-vx-text"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteConversation(conv.id)}
                            className="border border-red-700 bg-red-700 px-2 py-0.5 font-mono text-[10px] font-bold text-white"
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>

          <div className="p-3 border-t border-vx-divider bg-vx-surface-elevated/60 space-y-1">
            <p className="font-mono text-[10px] uppercase tracking-wider text-vx-heading font-bold">
              Isolation Notice
            </p>
            <p className="text-[11px] text-vx-muted leading-snug">
              Sessions are private to your admin account. Other administrators cannot read or delete your history.
            </p>
          </div>
        </aside>

        {/* Backdrop for mobile drawer */}
        {sidebarOpen && (
          <button
            type="button"
            aria-label="Close session drawer"
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden fixed inset-0 z-30 bg-black/40"
          />
        )}

        {/* Center Conversation & Data Stream */}
        <main className="flex-1 min-w-0 flex flex-col">
          {error && (
            <div
              role="alert"
              className="mx-4 sm:mx-6 mt-4 border border-red-600/50 bg-red-500/10 px-4 py-2.5 flex items-center justify-between gap-3 text-xs text-red-900 dark:text-red-200"
            >
              <span className="inline-flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                {error}
              </span>
              <button
                type="button"
                onClick={() => setError(null)}
                aria-label="Dismiss error"
                className="p-1"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Scrollable Timeline */}
          <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 space-y-5">
            {provider && !provider.configured && (
              <div className="border border-vx-divider bg-vx-surface px-4 py-3 flex items-start gap-3">
                <Database className="w-4 h-4 text-vx-heading mt-0.5 shrink-0" />
                <div className="text-xs text-vx-muted leading-relaxed">
                  <span className="font-semibold text-vx-heading">
                    External AI provider not configured.
                  </span>{" "}
                  Answers below are computed deterministically from live VYBEX database records, BI analytics, production SLAs, inventory ledgers, and quote records. No fabricated AI narrative is used.
                </div>
              </div>
            )}

            {loadingConv ? (
              <div className="py-12 text-center font-mono text-xs uppercase tracking-wider text-vx-muted">
                Loading session messages…
              </div>
            ) : !activeConv || activeConv.messages.length === 0 ? (
              <div className="py-6 space-y-5">
                <div className="space-y-1">
                  <h2 className="font-display text-lg font-bold text-vx-heading">
                    Operational Intelligence Briefings
                  </h2>
                  <p className="text-sm text-vx-muted max-w-2xl">
                    Ask structured questions across orders, DTF production stages, inventory alerts, bulk quotations (10-shirt minimum rule), confirmed paid revenue, and authorized customer/support records.
                  </p>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  {suggestions.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      disabled={sending}
                      onClick={() => void handleSendPrompt(s.prompt)}
                      className="text-left border border-vx-divider bg-vx-surface hover:bg-vx-surface-elevated hover:border-vx-input-border p-4 transition-colors disabled:opacity-50"
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="font-mono text-[10px] uppercase tracking-wider text-vx-heading font-bold">
                          {s.domain}
                        </span>
                        {s.badge && (
                          <span className="border border-vx-input-border bg-vx-surface-elevated px-1.5 py-0.5 font-mono text-[10px] text-vx-text">
                            {s.badge}
                          </span>
                        )}
                      </div>
                      <p className="text-sm font-semibold text-vx-text">{s.label}</p>
                      <p className="text-xs text-vx-muted mt-1 line-clamp-2">{s.prompt}</p>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="space-y-5 max-w-5xl">
                {activeConv.messages.map((msg) => {
                  const isUser = msg.role === "user";
                  if (isUser) {
                    return (
                      <div key={msg.id} className="flex justify-end">
                        <div className="max-w-2xl border border-vx-accent bg-vx-accent text-vx-accent-ink px-4 py-3 space-y-1">
                          <div className="flex items-center justify-between gap-4 font-mono text-[10px] opacity-80">
                            <span>Administrator</span>
                            <span>{formatTime(msg.createdAt)}</span>
                          </div>
                          <p className="text-sm leading-relaxed whitespace-pre-wrap">{msg.content}</p>
                        </div>
                      </div>
                    );
                  }

                  const action = msg.proposedAction ?? null;

                  return (
                    <article
                      key={msg.id}
                      className="border border-vx-divider bg-vx-surface p-4 sm:p-5 space-y-4"
                    >
                      {/* Assistant Metadata Header */}
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-vx-divider pb-2.5">
                        <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] uppercase tracking-wider">
                          <span className="font-bold text-vx-heading">
                            {msg.scope ? `${msg.scope} report` : "Operations Brief"}
                          </span>
                          {msg.periodLabel && (
                            <span className="border border-vx-divider bg-vx-surface-elevated px-2 py-0.5 text-vx-muted">
                              {msg.periodLabel}
                            </span>
                          )}
                          <span className="text-vx-muted">
                            {msg.mode === "EXTERNAL_LLM" ? "External LLM + Grounded" : "Grounded Local"}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[10px] text-vx-muted">
                            {formatTime(msg.createdAt)}
                          </span>
                          <button
                            type="button"
                            onClick={() => void copyAnswer(msg)}
                            className="inline-flex items-center gap-1 border border-vx-input-border bg-vx-surface-elevated px-2 py-1 font-mono text-[10px] text-vx-heading hover:bg-vx-accent hover:text-vx-accent-ink transition-colors"
                          >
                            {copiedMsgId === msg.id ? (
                              <>
                                <Check className="w-3 h-3" /> Copied
                              </>
                            ) : (
                              <>
                                <Copy className="w-3 h-3" /> Copy
                              </>
                            )}
                          </button>
                        </div>
                      </div>

                      {/* Main Text Answer */}
                      <p className="text-sm text-vx-text leading-relaxed whitespace-pre-wrap">
                        {msg.content}
                      </p>

                      {/* Security / Data Warnings */}
                      {msg.warnings && msg.warnings.length > 0 && (
                        <div className="space-y-1.5">
                          {msg.warnings.map((w, idx) => (
                            <div
                              key={idx}
                              className="border border-amber-600/40 bg-amber-500/10 px-3 py-2 flex items-start gap-2 text-xs text-amber-900 dark:text-amber-200"
                            >
                              {msg.promptInjectionFlagged ? (
                                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                              ) : (
                                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                              )}
                              <span>{w}</span>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* KPI Strip */}
                      {msg.kpis && msg.kpis.length > 0 && (
                        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                          {msg.kpis.map((kpi, idx) => (
                            <div
                              key={idx}
                              className="border border-vx-divider bg-vx-surface-elevated p-3 space-y-1"
                            >
                              <p className="font-mono text-[10px] uppercase tracking-wider text-vx-muted">
                                {kpi.label}
                              </p>
                              <p className={`font-display text-lg font-bold ${toneClass(kpi.tone)}`}>
                                {kpi.value}
                              </p>
                              {kpi.note && (
                                <p className="font-mono text-[10px] text-vx-muted">{kpi.note}</p>
                              )}
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Structured Tables */}
                      {msg.tables &&
                        msg.tables.map((table, tIdx) => (
                          <div key={tIdx} className="space-y-1.5">
                            <h3 className="font-mono text-[11px] font-bold uppercase tracking-wider text-vx-heading">
                              {table.title}
                            </h3>
                            <div className="border border-vx-divider overflow-x-auto">
                              <table className="w-full text-left border-collapse text-xs">
                                <thead className="bg-vx-surface-elevated border-b border-vx-divider">
                                  <tr>
                                    {table.columns.map((col) => (
                                      <th
                                        key={col}
                                        className="px-3 py-2 font-mono text-[10px] uppercase tracking-wider text-vx-heading whitespace-nowrap"
                                      >
                                        {col}
                                      </th>
                                    ))}
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-vx-divider">
                                  {table.rows.map((row, rIdx) => (
                                    <tr key={rIdx} className="bg-vx-surface hover:bg-vx-surface-elevated/40">
                                      {row.map((cell, cIdx) => (
                                        <td key={cIdx} className="px-3 py-2 text-vx-text whitespace-nowrap">
                                          {cell}
                                        </td>
                                      ))}
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          </div>
                        ))}

                      {/* Controlled Write Action Proposal */}
                      {action && (
                        <div className="border border-vx-input-border bg-vx-surface-elevated p-4 space-y-3">
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div>
                              <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-vx-heading">
                                Confirmation-Gated Action
                              </p>
                              <h4 className="font-display text-sm font-bold text-vx-text mt-0.5">
                                {action.title}
                              </h4>
                              <p className="text-xs text-vx-muted mt-0.5">{action.description}</p>
                            </div>
                            <span
                              className={`border px-2 py-0.5 font-mono text-[10px] uppercase font-bold ${
                                action.status === "EXECUTED"
                                  ? "border-emerald-600/50 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200"
                                  : action.status === "CANCELLED"
                                    ? "border-vx-divider bg-vx-surface text-vx-muted"
                                    : "border-amber-600/50 bg-amber-500/10 text-amber-800 dark:text-amber-200"
                              }`}
                            >
                              {action.status.replace(/_/g, " ")}
                            </span>
                          </div>

                          <div className="border-t border-vx-divider pt-2 space-y-1">
                            <p className="font-mono text-[10px] uppercase text-vx-muted">
                              Target: {action.targetLabel}
                            </p>
                            <ul className="text-xs text-vx-text list-disc pl-4 space-y-0.5">
                              {action.changesSummary.map((line, i) => (
                                <li key={i}>{line}</li>
                              ))}
                            </ul>
                          </div>

                          {action.status === "PENDING_CONFIRMATION" ? (
                            <div className="flex flex-wrap items-center gap-2 pt-1">
                              <button
                                type="button"
                                disabled={resolvingActionId === action.id}
                                onClick={() => void handleActionDecision(action.id, "CONFIRM")}
                                className="inline-flex items-center gap-1.5 border border-vx-accent bg-vx-accent px-3 py-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-vx-accent-ink hover:opacity-90 disabled:opacity-50"
                              >
                                <Check className="w-3.5 h-3.5" />
                                {resolvingActionId === action.id ? "Applying…" : "Confirm & Execute"}
                              </button>
                              <button
                                type="button"
                                disabled={resolvingActionId === action.id}
                                onClick={() => void handleActionDecision(action.id, "CANCEL")}
                                className="inline-flex items-center gap-1.5 border border-vx-input-border bg-vx-surface px-3 py-1.5 font-mono text-[11px] uppercase tracking-wider text-vx-text hover:bg-vx-surface-elevated disabled:opacity-50"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <p className="font-mono text-[11px] text-vx-muted">
                              {action.resultSummary}
                              {action.resolvedByEmail ? ` · By ${action.resolvedByEmail}` : ""}
                            </p>
                          )}
                        </div>
                      )}

                      {/* Calculation Basis & Sources */}
                      <div className="border-t border-vx-divider pt-3 flex flex-wrap items-center justify-between gap-3">
                        <div className="text-[11px] text-vx-muted max-w-2xl">
                          {msg.calculationBasis && (
                            <>
                              <span className="font-mono uppercase text-[10px] font-bold text-vx-heading mr-1.5">
                                Basis:
                              </span>
                              {msg.calculationBasis}
                            </>
                          )}
                        </div>
                        {msg.sources && msg.sources.length > 0 && (
                          <div className="flex flex-wrap items-center gap-1.5">
                            {msg.sources.map((src, sIdx) => (
                              <Link
                                key={sIdx}
                                href={src.href}
                                className="inline-flex items-center gap-1 border border-vx-divider bg-vx-surface-elevated px-2 py-1 font-mono text-[10px] text-vx-heading hover:border-vx-input-border transition-colors"
                              >
                                {src.label}
                                <ArrowUpRight className="w-3 h-3" />
                              </Link>
                            ))}
                          </div>
                        )}
                      </div>
                    </article>
                  );
                })}

                {sending && (
                  <div className="border border-vx-divider bg-vx-surface px-4 py-3 font-mono text-xs text-vx-muted">
                    Retrieving grounded VYBEX records and compiling operational summary…
                  </div>
                )}
                <div ref={endRef} />
              </div>
            )}
          </div>

          {/* Prompt Composer */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleSendPrompt();
            }}
            className="border-t border-vx-divider bg-vx-surface px-4 sm:px-6 py-3 space-y-2"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {RANGE_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setRangeChoice(opt.value)}
                    className={`border px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider transition-colors ${
                      rangeChoice === opt.value
                        ? "border-vx-accent bg-vx-accent text-vx-accent-ink font-bold"
                        : "border-vx-divider bg-vx-surface-elevated text-vx-muted hover:text-vx-text"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              <span className="font-mono text-[10px] text-vx-muted">
                {prompt.length}/2000
              </span>
            </div>

            <div className="flex items-end gap-2">
              <textarea
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    void handleSendPrompt();
                  }
                }}
                rows={2}
                maxLength={2000}
                placeholder="Ask about confirmed paid revenue, production bottlenecks, low-stock risks, bulk quotes, orders (e.g. VYBEX-...), or support tickets…"
                aria-label="Ask VYBEX Admin AI Agent"
                className="flex-1 resize-none border border-vx-input-border bg-vx-surface-elevated px-3 py-2 text-sm text-vx-text placeholder:text-vx-muted focus:outline-none focus:ring-2 focus:ring-vx-accent"
              />
              <button
                type="submit"
                disabled={sending || !prompt.trim()}
                className="inline-flex items-center justify-center gap-1.5 border border-vx-accent bg-vx-accent px-4 py-2.5 font-mono text-xs font-bold uppercase tracking-wider text-vx-accent-ink hover:opacity-90 disabled:opacity-40 transition-opacity shrink-0"
              >
                <Send className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Run Query</span>
              </button>
            </div>
          </form>
        </main>

        {/* Right Quick Prompts & Module Links (Desktop xl+) */}
        <aside
          aria-label="Suggested business questions"
          className="hidden xl:flex flex-col w-72 shrink-0 border-l border-vx-divider bg-vx-surface p-4 space-y-5 overflow-y-auto"
        >
          <div className="space-y-2.5">
            <h2 className="font-mono text-[11px] font-bold uppercase tracking-wider text-vx-heading">
              Suggested Prompts
            </h2>
            <div className="space-y-2">
              {suggestions.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  disabled={sending}
                  onClick={() => void handleSendPrompt(s.prompt)}
                  className="w-full text-left border border-vx-divider bg-vx-surface-elevated px-3 py-2.5 hover:border-vx-input-border transition-colors disabled:opacity-50"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] uppercase text-vx-heading font-bold">
                      {s.domain}
                    </span>
                    {s.badge && (
                      <span className="font-mono text-[10px] text-vx-muted">{s.badge}</span>
                    )}
                  </div>
                  <p className="text-xs font-medium text-vx-text mt-1">{s.label}</p>
                </button>
              ))}
            </div>
          </div>

          <div className="border-t border-vx-divider pt-4 space-y-2">
            <h2 className="font-mono text-[11px] font-bold uppercase tracking-wider text-vx-heading">
              Connected Modules
            </h2>
            <nav className="space-y-1 text-xs">
              {[
                { label: "Orders Console", href: "/admin/orders" },
                { label: "DTF Production", href: "/admin/production" },
                { label: "Inventory & Stock", href: "/admin/inventory" },
                { label: "Bulk Quotes", href: "/admin/quotes" },
                { label: "Business Intelligence", href: "/admin/reports" },
                ...(statusData?.capabilities.customers
                  ? [
                      { label: "Customers & Reviews", href: "/admin/customers" },
                      { label: "Enquiries & Support", href: "/admin/enquiries" },
                    ]
                  : []),
              ].map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className="flex items-center justify-between px-2 py-1.5 text-vx-muted hover:text-vx-heading hover:bg-vx-surface-elevated transition-colors"
                >
                  <span>{link.label}</span>
                  <ExternalLink className="w-3 h-3" />
                </Link>
              ))}
            </nav>
          </div>
        </aside>
      </div>
    </div>
  );
}
