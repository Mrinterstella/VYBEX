"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { QC_STATUSES, type ProductionStage } from "@/lib/constants";
import type {
  KanbanCardDTO,
  ProductionStageConfig,
} from "@/lib/production-workflow";
import { ProductionKanbanBoard } from "@/components/admin/ProductionKanbanBoard";
import { ProductionStageSettings } from "@/components/admin/ProductionStageSettings";

interface ProductionJob {
  id: string;
  side: string;
  sourceType: string;
  qcStatus: string;
  physicalWidthCm: number;
  physicalHeightCm: number;
  effectiveDpi: number;
  dpiStatus: string;
  hasAlpha: boolean;
  transparencyWarning: string | null;
  contrastWarning: string | null;
  rightsVerified: boolean;
  productionFilePath: string | null;
  productionPixelW: number | null;
  productionPixelH: number | null;
  rollWidthSnapshotCm: number;
  rollBatchCode: string | null;
  reviewerNotes: string;
  artworkUploadId: string | null;
  artworkUpload: {
    id: string;
    originalFilename: string;
    pixelWidth: number;
    pixelHeight: number;
    mimeType: string;
  } | null;
  orderItem: {
    quantity: number;
    colorName: string;
    fitName: string;
    sizeCode: string;
    order: {
      id: string;
      reference: string;
      status: string;
    };
  };
}

interface GangSheetPlan {
  usableWidthCm: number;
  totalLengthCm: number;
  efficiencyPercent: number;
  placements: Array<{
    id: string;
    label: string;
    xCm: number;
    yCm: number;
    widthCm: number;
    heightCm: number;
    rotated: boolean;
  }>;
  unfitItems: string[];
}

type ProductionTab = "kanban" | "qc" | "stages";

export default function AdminProductionPage() {
  const [activeTab, setActiveTab] = useState<ProductionTab>("kanban");
  const [jobs, setJobs] = useState<ProductionJob[]>([]);
  const [kanbanCards, setKanbanCards] = useState<KanbanCardDTO[]>([]);
  const [stageConfigs, setStageConfigs] = useState<ProductionStageConfig[]>([]);
  const [gangPlan, setGangPlan] = useState<GangSheetPlan | null>(null);
  // Audit Fix #5: Start null rather than pretending roll width is 58 cm before loaded.
  const [rollWidthCm, setRollWidthCm] = useState<number | null>(null);
  const [qcFilter, setQcFilter] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [busyJobId, setBusyJobId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadProduction = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (qcFilter !== "ALL") params.set("qcStatus", qcFilter);
      const res = await fetch(`/api/admin/production?${params.toString()}`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (res.ok && json.ok && json.data) {
        setJobs(json.data.jobs ?? []);
        setKanbanCards(json.data.kanbanCards ?? []);
        setStageConfigs(json.data.stageConfigs ?? []);
        setGangPlan(json.data.gangPlan ?? null);
        const loadedWidth = json.data.setting?.dtfRollWidthCm;
        setRollWidthCm(
          typeof loadedWidth === "number" && Number.isFinite(loadedWidth)
            ? loadedWidth
            : null
        );
      } else {
        setError(json.error || "Could not load DTF production queue.");
      }
    } catch {
      setError("Could not load DTF production queue.");
    } finally {
      setLoading(false);
    }
  }, [qcFilter]);

  useEffect(() => {
    loadProduction();
  }, [loadProduction]);

  async function handleMoveStage(orderId: string, toStage: ProductionStage) {
    setError(null);
    setFeedback(null);
    const previousCards = kanbanCards;
    setKanbanCards((prev) =>
      prev.map((card) =>
        card.orderId === orderId ? { ...card, stage: toStage } : card
      )
    );

    const res = await fetch("/api/admin/production/kanban", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderId, toStage }),
    });
    const json = await res.json();
    if (!res.ok || !json.ok) {
      setKanbanCards(previousCards);
      throw new Error(json.error || "Stage move rejected.");
    }
    const updatedCard: KanbanCardDTO | undefined = json.data?.card;
    if (updatedCard) {
      setKanbanCards((prev) =>
        prev.map((card) => (card.orderId === orderId ? updatedCard : card))
      );
    }
    setFeedback(
      json.data?.unchanged
        ? "Order is already in that stage."
        : `Moved order to ${toStage.replace(/_/g, " ")}.`
    );
  }

  async function updateQc(
    jobId: string,
    qcStatus: string,
    reviewerNotes?: string,
    rollBatchCode?: string
  ) {
    setBusyJobId(jobId);
    setError(null);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/production", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jobId,
          qcStatus,
          ...(reviewerNotes !== undefined ? { reviewerNotes } : {}),
          ...(rollBatchCode !== undefined ? { rollBatchCode } : {}),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json.error || "Failed to update QC status");
      }
      setFeedback(
        json.data?.unchanged
          ? "No QC changes detected."
          : `Updated QC status to ${qcStatus}.`
      );
      await loadProduction();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update QC.");
    } finally {
      setBusyJobId(null);
    }
  }

  async function exportPng(jobId: string) {
    setBusyJobId(jobId);
    setError(null);
    setFeedback(null);
    try {
      const res = await fetch(`/api/admin/production/${jobId}/export`, {
        method: "POST",
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json.error || "Export failed");
      }
      setFeedback("Production DTF PNG generated at target resolution.");
      await loadProduction();
    } catch (err) {
      setError(err instanceof Error ? err.message : "PNG export failed.");
    } finally {
      setBusyJobId(null);
    }
  }

  return (
    <div className="p-6 sm:p-8 space-y-6 text-vx-text">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-vx-divider pb-5">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-vx-heading">
            Production Management Centre
          </h1>
          <p className="font-mono text-xs text-vx-muted mt-1">
            {loading
              ? "Loading configured DTF roll width…"
              : rollWidthCm !== null
                ? `Configured Roll Width: ${rollWidthCm} cm`
                : "DTF Roll Width: Not configured yet"}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              ["kanban", "Kanban Board"],
              ["qc", "Artwork QC & Gang Sheet"],
              ["stages", "Stage & Roll Settings"],
            ] as const
          ).map(([tab, label]) => (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveTab(tab)}
              className={`px-3.5 py-2 font-mono text-xs uppercase tracking-wider border transition-colors ${
                activeTab === tab
                  ? "bg-vx-accent text-vx-accent-ink border-vx-accent font-bold"
                  : "bg-vx-surface border-vx-input-border text-vx-text hover:bg-vx-surface-elevated"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {feedback && (
        <div
          role="status"
          className="bg-vx-surface-elevated border border-vx-accent text-vx-heading px-4 py-2.5 font-mono text-xs"
        >
          {feedback}
        </div>
      )}
      {error && (
        <div
          role="alert"
          className="bg-red-600/10 border border-red-600/60 text-vx-text px-4 py-2.5 text-xs font-mono"
        >
          {error}
        </div>
      )}

      {activeTab === "kanban" && (
        <div className="space-y-4">
          {loading ? (
            <div className="border border-vx-divider bg-vx-surface p-8 font-mono text-xs text-vx-muted">
              Loading production Kanban board…
            </div>
          ) : (
            <ProductionKanbanBoard
              cards={kanbanCards}
              stageConfigs={stageConfigs}
              onMoveStage={handleMoveStage}
            />
          )}
        </div>
      )}

      {activeTab === "qc" && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-xl font-bold text-vx-heading">
              Artwork QC Queue
            </h2>
            <select
              aria-label="Filter QC status"
              value={qcFilter}
              onChange={(e) => setQcFilter(e.target.value)}
              className="bg-vx-surface border border-vx-input-border text-vx-text px-3 py-2 text-xs font-mono"
            >
              <option value="ALL">All QC States</option>
              {QC_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          {gangPlan && (
            <div className="bg-vx-surface border border-vx-divider p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-mono text-xs uppercase tracking-wider text-vx-heading font-bold">
                  Roll Gang-Sheet Nesting Plan (Approved / Exported Jobs)
                </h3>
                <div className="font-mono text-xs text-vx-muted flex flex-wrap gap-4">
                  <span>Usable Roll Width: {gangPlan.usableWidthCm} cm</span>
                  <span>Estimated Roll Length: {gangPlan.totalLengthCm} cm</span>
                  <span>Efficiency: {gangPlan.efficiencyPercent}%</span>
                </div>
              </div>
              {gangPlan.placements.length === 0 ? (
                <p className="text-xs text-vx-muted">
                  Approve one or more print jobs to compute gang-sheet roll nesting.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                  {gangPlan.placements.map((p) => (
                    <div
                      key={p.id}
                      className="bg-vx-surface-elevated border border-vx-divider px-3 py-2 font-mono text-[11px]"
                    >
                      <div className="font-bold text-vx-text truncate">{p.label}</div>
                      <div className="text-vx-muted">
                        Pos ({p.xCm}, {p.yCm}) cm · {p.widthCm}×{p.heightCm} cm
                        {p.rotated ? " · Rotated 90°" : ""}
                      </div>
                    </div>
                  ))}
                </div>
              )}
              {gangPlan.unfitItems.length > 0 && (
                <div className="text-xs text-red-700 dark:text-red-300 font-mono">
                  Exceeds usable roll width: {gangPlan.unfitItems.join(", ")}
                </div>
              )}
            </div>
          )}

          <div className="space-y-4">
            {loading ? (
              <div className="font-mono text-xs text-vx-muted">
                Loading production queue…
              </div>
            ) : jobs.length === 0 ? (
              <div className="bg-vx-surface border border-vx-divider p-8 text-center font-mono text-xs text-vx-muted">
                No DTF production jobs matching filter.
              </div>
            ) : (
              jobs.map((job) => (
                <ProductionJobCard
                  key={job.id}
                  job={job}
                  busy={busyJobId === job.id}
                  onUpdateQc={updateQc}
                  onExportPng={exportPng}
                />
              ))
            )}
          </div>
        </div>
      )}

      {activeTab === "stages" && (
        <ProductionStageSettings onSaved={loadProduction} />
      )}
    </div>
  );
}

function ProductionJobCard({
  job,
  busy,
  onUpdateQc,
  onExportPng,
}: {
  job: ProductionJob;
  busy: boolean;
  onUpdateQc: (
    jobId: string,
    qcStatus: string,
    reviewerNotes?: string,
    rollBatchCode?: string
  ) => Promise<void>;
  onExportPng: (jobId: string) => Promise<void>;
}) {
  const [qcStatus, setQcStatus] = useState(job.qcStatus);
  const [notes, setNotes] = useState(job.reviewerNotes);
  const [batchCode, setBatchCode] = useState(job.rollBatchCode ?? "");

  return (
    <div className="bg-vx-surface border border-vx-divider p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <Link
              href={`/admin/production/${job.orderItem.order.id}`}
              className="font-mono font-bold text-vx-heading hover:underline"
            >
              {job.orderItem.order.reference}
            </Link>
            <span className="font-mono text-xs px-2 py-0.5 bg-vx-surface-elevated border border-vx-divider text-vx-text">
              {job.side} · {job.sourceType}
            </span>
            <span className="font-mono text-xs text-vx-muted">
              {job.qcStatus}
            </span>
          </div>
          <p className="text-xs text-vx-muted mt-1">
            {job.orderItem.quantity}× {job.orderItem.colorName}{" "}
            {job.orderItem.fitName} ({job.orderItem.sizeCode})
          </p>
        </div>

        <div className="font-mono text-xs text-right space-y-0.5">
          <div className="text-vx-text">
            Size: {job.physicalWidthCm.toFixed(1)} × {job.physicalHeightCm.toFixed(1)} cm
          </div>
          <div className="text-vx-muted">
            {Math.round(job.effectiveDpi)} DPI ({job.dpiStatus}) · Rights:{" "}
            {job.rightsVerified ? "Yes" : "No"}
          </div>
        </div>
      </div>

      {(job.transparencyWarning || job.contrastWarning) && (
        <div className="bg-amber-500/15 border border-amber-600/50 text-vx-text px-3 py-2 text-xs space-y-1">
          {job.transparencyWarning && <p>Alpha warning: {job.transparencyWarning}</p>}
          {job.contrastWarning && <p>Contrast warning: {job.contrastWarning}</p>}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3 text-xs font-mono">
        {job.artworkUpload && (
          <a
            href={`/api/admin/files/upload/${job.artworkUpload.id}`}
            target="_blank"
            rel="noopener noreferrer"
            className="px-3 py-1.5 border border-vx-input-border bg-vx-surface-elevated text-vx-text hover:border-vx-accent"
          >
            Download Customer Original ({job.artworkUpload.originalFilename} ·{" "}
            {job.artworkUpload.pixelWidth}×{job.artworkUpload.pixelHeight})
          </a>
        )}
        <button
          type="button"
          disabled={busy}
          onClick={() => onExportPng(job.id)}
          className="px-3 py-1.5 bg-vx-accent text-vx-accent-ink font-bold hover:opacity-90 disabled:opacity-50"
        >
          {busy ? "Working…" : "Generate Production DTF PNG"}
        </button>
        {job.productionFilePath && (
          <a
            href={`/api/admin/files/production/${job.id}`}
            target="_blank"
            rel="noopener noreferrer"
            className="px-3 py-1.5 border border-vx-accent text-vx-heading hover:bg-vx-accent hover:text-vx-accent-ink transition-colors"
          >
            Download Exported DTF PNG ({job.productionPixelW}×{job.productionPixelH} px)
          </a>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-3 pt-3 border-t border-vx-divider text-xs">
        <div>
          <label className="block font-mono text-[10px] uppercase text-vx-muted mb-1">
            QC Decision
          </label>
          <select
            value={qcStatus}
            onChange={(e) => setQcStatus(e.target.value)}
            className="w-full bg-vx-surface-elevated border border-vx-input-border px-2.5 py-2 text-vx-text"
          >
            {QC_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block font-mono text-[10px] uppercase text-vx-muted mb-1">
            Roll Batch Code
          </label>
          <input
            type="text"
            value={batchCode}
            onChange={(e) => setBatchCode(e.target.value)}
            placeholder="e.g. ROLL-012"
            className="w-full bg-vx-surface-elevated border border-vx-input-border px-2.5 py-2 text-vx-text font-mono"
          />
        </div>
        <div>
          <label className="block font-mono text-[10px] uppercase text-vx-muted mb-1">
            Reviewer Notes
          </label>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="QC notes"
            className="w-full bg-vx-surface-elevated border border-vx-input-border px-2.5 py-2 text-vx-text"
          />
        </div>
        <div className="flex items-end">
          <button
            type="button"
            disabled={busy}
            onClick={() => onUpdateQc(job.id, qcStatus, notes, batchCode)}
            className="w-full border border-vx-accent text-vx-heading font-mono uppercase py-2 hover:bg-vx-accent hover:text-vx-accent-ink transition-colors disabled:opacity-50"
          >
            Save QC Review
          </button>
        </div>
      </div>
    </div>
  );
}
