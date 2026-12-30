"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import {
  PRODUCTION_METHODS,
  PRODUCTION_METHOD_LABELS,
  type ProductionMethod,
  type ProductionStage,
} from "@/lib/constants";
import type {
  OrderProductionMeta,
  ProductionOperator,
  ProductionStageConfig,
} from "@/lib/production-workflow";

interface ProductionOrderDetail {
  id: string;
  reference: string;
  status: string;
  paymentStatus: string;
  createdAt: string;
  updatedAt: string;
  items: Array<{
    id: string;
    productName: string;
    sku: string;
    colorName: string;
    fitName: string;
    sizeCode: string;
    quantity: number;
    productionJobs: Array<{
      id: string;
      side: string;
      sourceType: string;
      qcStatus: string;
      physicalWidthCm: number;
      physicalHeightCm: number;
      effectiveDpi: number;
      dpiStatus: string;
      transparencyWarning: string | null;
      contrastWarning: string | null;
      productionFilePath: string | null;
      productionPixelW: number | null;
      productionPixelH: number | null;
      artworkUpload: {
        id: string;
        originalFilename: string;
        pixelWidth: number;
        pixelHeight: number;
      } | null;
    }>;
  }>;
}

interface TimelineEntry {
  id: string;
  action: string;
  actorLabel: string;
  details: Record<string, unknown>;
  createdAt: string;
}

export default function AdminProductionOrderDetailPage() {
  const params = useParams<{ orderId: string }>();
  const orderId = params?.orderId ?? "";

  const [order, setOrder] = useState<ProductionOrderDetail | null>(null);
  const [meta, setMeta] = useState<OrderProductionMeta | null>(null);
  const [stageConfigs, setStageConfigs] = useState<ProductionStageConfig[]>([]);
  const [operators, setOperators] = useState<ProductionOperator[]>([]);
  const [validTargetStages, setValidTargetStages] = useState<ProductionStage[]>([]);
  const [timeline, setTimeline] = useState<TimelineEntry[]>([]);

  const [stageInput, setStageInput] = useState<ProductionStage>("QUEUED");
  const [methodInput, setMethodInput] = useState<ProductionMethod>("DTF_ROLL");
  const [operatorInput, setOperatorInput] = useState<string>("");
  const [operatorDirty, setOperatorDirty] = useState(false);
  const [batchCodeInput, setBatchCodeInput] = useState("");
  const [notesInput, setNotesInput] = useState("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [busyJobId, setBusyJobId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadDetail = useCallback(async () => {
    if (!orderId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/production/orders/${orderId}`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (!res.ok || !json.ok || !json.data) {
        throw new Error(json.error || "Order production details not found.");
      }
      const nextOrder: ProductionOrderDetail = json.data.order;
      const nextMeta: OrderProductionMeta = json.data.meta;
      setOrder(nextOrder);
      setMeta(nextMeta);
      setStageConfigs(json.data.stageConfigs ?? []);
      setOperators(json.data.operators ?? []);
      setValidTargetStages(json.data.validTargetStages ?? []);
      setTimeline(json.data.timeline ?? []);

      setStageInput(nextMeta.stage);
      setMethodInput(nextMeta.productionMethod);
      setOperatorInput(nextMeta.assignedOperatorId ?? "");
      setOperatorDirty(false);
      setBatchCodeInput(nextMeta.rollBatchCode);
      setNotesInput(nextMeta.internalNotes);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not load production order detail."
      );
    } finally {
      setLoading(false);
    }
  }, [orderId]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!meta) return;
    setSaving(true);
    setFeedback(null);
    setError(null);
    try {
      const payload: Record<string, unknown> = {
        rollBatchCode: batchCodeInput,
        internalNotes: notesInput,
      };
      if (stageInput !== meta.stage) {
        payload.stage = stageInput;
      }
      // Audit Fix #2: Only send productionMethod when it actually changed.
      if (methodInput !== meta.productionMethod) {
        payload.productionMethod = methodInput;
      }
      // Audit Fix #3: Only send operator assignment when actively changed by user.
      if (operatorDirty) {
        payload.assignedOperatorId = operatorInput === "" ? null : operatorInput;
        payload.explicitOperatorChange = true;
      }

      const res = await fetch(`/api/admin/production/orders/${orderId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json.error || "Failed to save production details.");
      }
      setFeedback("Production order settings updated.");
      await loadDetail();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to save updates."
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleExportPng(jobId: string) {
    setBusyJobId(jobId);
    setFeedback(null);
    setError(null);
    try {
      const res = await fetch(`/api/admin/production/${jobId}/export`, {
        method: "POST",
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json.error || "PNG export failed.");
      }
      setFeedback("Production PNG generated.");
      await loadDetail();
    } catch (err) {
      setError(err instanceof Error ? err.message : "PNG export failed.");
    } finally {
      setBusyJobId(null);
    }
  }

  const assignedInactiveMissing = Boolean(
    meta?.assignedOperatorId &&
      !operators.some((op) => op.id === meta.assignedOperatorId)
  );

  if (loading) {
    return (
      <div className="p-6 sm:p-8 font-mono text-xs text-vx-muted">
        Loading production order details…
      </div>
    );
  }

  if (!order || !meta) {
    return (
      <div className="p-6 sm:p-8 space-y-4">
        <Link
          href="/admin/production"
          className="inline-flex items-center gap-2 font-mono text-xs text-vx-heading hover:underline"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Production
        </Link>
        <div className="border border-red-600/60 bg-red-600/10 p-5 text-sm text-vx-text">
          {error || "Order not found."}
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 sm:p-8 space-y-6 text-vx-text max-w-6xl">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-vx-divider pb-5">
        <div className="space-y-1">
          <Link
            href="/admin/production"
            className="inline-flex items-center gap-1.5 font-mono text-xs text-vx-muted hover:text-vx-heading"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Production Centre
          </Link>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-vx-heading">
            {order.reference}
          </h1>
          <p className="font-mono text-xs text-vx-muted">
            Order Status: {order.status} · Payment: {order.paymentStatus}
          </p>
        </div>

        <Link
          href={`/admin/orders/${order.id}`}
          className="px-4 py-2 border border-vx-input-border bg-vx-surface font-mono text-xs uppercase text-vx-text hover:border-vx-accent"
        >
          Open Full Order View
        </Link>
      </div>

      {feedback && (
        <div
          role="status"
          className="border border-vx-accent bg-vx-surface-elevated text-vx-heading px-4 py-2.5 font-mono text-xs"
        >
          {feedback}
        </div>
      )}
      {error && (
        <div
          role="alert"
          className="border border-red-600/60 bg-red-600/10 text-vx-text px-4 py-2.5 text-xs font-mono"
        >
          {error}
        </div>
      )}

      {/* Workflow Controls */}
      <form
        onSubmit={handleSave}
        className="border border-vx-divider bg-vx-surface p-5 space-y-4"
      >
        <h2 className="font-display text-lg font-bold text-vx-heading border-b border-vx-divider pb-2">
          Workflow Assignment &amp; Stage
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <label className="space-y-1 block">
            <span className="font-mono text-[10px] uppercase text-vx-muted block">
              Production Stage
            </span>
            <select
              value={stageInput}
              onChange={(e) => setStageInput(e.target.value as ProductionStage)}
              className="w-full bg-vx-surface-elevated border border-vx-input-border px-2.5 py-2 text-xs font-mono text-vx-text"
            >
              <option value={meta.stage}>
                {stageConfigs.find((s) => s.stage === meta.stage)?.label ??
                  meta.stage}{" "}
                (current)
              </option>
              {validTargetStages.map((target) => (
                <option key={target} value={target}>
                  {stageConfigs.find((s) => s.stage === target)?.label ?? target}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1 block">
            <span className="font-mono text-[10px] uppercase text-vx-muted block">
              Production Method
            </span>
            <select
              value={methodInput}
              onChange={(e) =>
                setMethodInput(e.target.value as ProductionMethod)
              }
              className="w-full bg-vx-surface-elevated border border-vx-input-border px-2.5 py-2 text-xs font-mono text-vx-text"
            >
              {PRODUCTION_METHODS.map((m) => (
                <option key={m} value={m}>
                  {PRODUCTION_METHOD_LABELS[m]}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1 block">
            <span className="font-mono text-[10px] uppercase text-vx-muted block">
              Assigned Operator
            </span>
            <select
              value={operatorInput}
              onChange={(e) => {
                setOperatorInput(e.target.value);
                setOperatorDirty(true);
              }}
              className="w-full bg-vx-surface-elevated border border-vx-input-border px-2.5 py-2 text-xs text-vx-text"
            >
              <option value="">Unassigned</option>
              {assignedInactiveMissing && meta.assignedOperatorId && (
                <option value={meta.assignedOperatorId}>
                  {meta.assignedOperatorLabel || meta.assignedOperatorId} (Preserved)
                </option>
              )}
              {operators.map((op) => (
                <option key={op.id} value={op.id}>
                  {op.name} ({op.role.replace(/_/g, " ")})
                  {op.active ? "" : " — Inactive"}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1 block">
            <span className="font-mono text-[10px] uppercase text-vx-muted block">
              Roll Batch Code
            </span>
            <input
              type="text"
              value={batchCodeInput}
              onChange={(e) => setBatchCodeInput(e.target.value)}
              placeholder="e.g. ROLL-014"
              className="w-full bg-vx-surface-elevated border border-vx-input-border px-2.5 py-2 text-xs font-mono text-vx-text"
            />
          </label>
        </div>

        <label className="space-y-1 block">
          <span className="font-mono text-[10px] uppercase text-vx-muted block">
            Internal Production Notes
          </span>
          <textarea
            rows={2}
            value={notesInput}
            onChange={(e) => setNotesInput(e.target.value)}
            placeholder="Special curing, alignment, or QC notes for operators"
            className="w-full bg-vx-surface-elevated border border-vx-input-border px-3 py-2 text-xs text-vx-text"
          />
        </label>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2 bg-vx-accent text-vx-accent-ink font-mono text-xs uppercase font-bold hover:opacity-90 disabled:opacity-50"
          >
            {saving ? "Saving…" : "Save Production Details"}
          </button>
        </div>
      </form>

      {/* Garments & Print Jobs */}
      <section className="space-y-3">
        <h2 className="font-display text-lg font-bold text-vx-heading">
          Garments &amp; Print Jobs
        </h2>
        {order.items.map((item) => (
          <div
            key={item.id}
            className="border border-vx-divider bg-vx-surface p-4 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-vx-divider pb-2">
              <div className="font-semibold text-sm text-vx-text">
                {item.quantity}× {item.productName} ({item.colorName} ·{" "}
                {item.fitName} · {item.sizeCode})
              </div>
              <span className="font-mono text-[11px] text-vx-muted">
                SKU: {item.sku}
              </span>
            </div>

            {item.productionJobs.length === 0 ? (
              <p className="text-xs font-mono text-vx-muted">
                No custom print jobs attached to this item.
              </p>
            ) : (
              <div className="space-y-2">
                {item.productionJobs.map((job) => (
                  <div
                    key={job.id}
                    className="border border-vx-divider bg-vx-surface-elevated p-3 flex flex-wrap items-center justify-between gap-3 text-xs"
                  >
                    <div className="space-y-0.5">
                      <div className="font-mono font-bold text-vx-heading">
                        {job.side} · {job.sourceType} · {job.qcStatus}
                      </div>
                      <div className="font-mono text-[11px] text-vx-muted">
                        {job.physicalWidthCm.toFixed(1)}×{job.physicalHeightCm.toFixed(1)} cm ·{" "}
                        {Math.round(job.effectiveDpi)} DPI ({job.dpiStatus})
                      </div>
                      {(job.transparencyWarning || job.contrastWarning) && (
                        <div className="text-amber-700 dark:text-amber-300 text-[11px]">
                          {job.transparencyWarning || job.contrastWarning}
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
                      {job.artworkUpload && (
                        <a
                          href={`/api/admin/files/upload/${job.artworkUpload.id}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-2.5 py-1.5 border border-vx-input-border bg-vx-surface text-vx-text hover:border-vx-accent"
                        >
                          Original File
                        </a>
                      )}
                      <button
                        type="button"
                        disabled={busyJobId === job.id}
                        onClick={() => handleExportPng(job.id)}
                        className="px-2.5 py-1.5 bg-vx-accent text-vx-accent-ink font-bold hover:opacity-90 disabled:opacity-50"
                      >
                        {busyJobId === job.id ? "Working…" : "Generate PNG"}
                      </button>
                      {job.productionFilePath && (
                        <a
                          href={`/api/admin/files/production/${job.id}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-2.5 py-1.5 border border-vx-accent text-vx-heading hover:bg-vx-accent hover:text-vx-accent-ink"
                        >
                          Export ({job.productionPixelW}×{job.productionPixelH})
                        </a>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
      </section>

      {/* Audit Timeline */}
      <section className="border border-vx-divider bg-vx-surface p-5 space-y-3">
        <h2 className="font-display text-lg font-bold text-vx-heading border-b border-vx-divider pb-2">
          Production Audit Timeline
        </h2>
        {timeline.length === 0 ? (
          <p className="font-mono text-xs text-vx-muted">
            No production events recorded yet.
          </p>
        ) : (
          <ul className="space-y-2">
            {timeline.map((entry) => (
              <li
                key={entry.id}
                className="border border-vx-divider bg-vx-surface-elevated px-3 py-2 text-xs flex flex-wrap items-center justify-between gap-2"
              >
                <div className="space-y-0.5">
                  <span className="font-mono font-bold text-vx-heading">
                    {entry.action.replace(/_/g, " ")}
                  </span>
                  <span className="text-vx-muted ml-2 font-mono text-[11px]">
                    by {entry.actorLabel}
                  </span>
                </div>
                <span className="font-mono text-[10px] text-vx-muted">
                  {new Date(entry.createdAt).toLocaleString()}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Inventory & Material Consumption Link */}
      <section className="border border-vx-divider bg-vx-surface p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-bold text-vx-heading">
            Blank Garments &amp; DTF Materials
          </h2>
          <p className="text-xs text-vx-muted">
            Log DTF film meters, ink consumption, or damaged blanks against batch{" "}
            <span className="font-mono text-vx-heading">
              {meta?.rollBatchCode || order?.reference || "—"}
            </span>
            . Operator assignments remain untouched.
          </p>
        </div>
        <Link
          href="/admin/inventory"
          className="inline-flex items-center justify-center px-4 py-2 border border-vx-accent bg-vx-surface-elevated font-mono text-xs uppercase tracking-wider text-vx-heading hover:bg-vx-accent hover:text-vx-accent-ink transition-colors whitespace-nowrap"
        >
          Open Inventory Centre →
        </Link>
      </section>
    </div>
  );
}
