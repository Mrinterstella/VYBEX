"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { QC_STATUSES } from "@/lib/constants";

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
      customerName: string;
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

export default function AdminProductionPage() {
  const [jobs, setJobs] = useState<ProductionJob[]>([]);
  const [gangPlan, setGangPlan] = useState<GangSheetPlan | null>(null);
  const [rollWidthCm, setRollWidthCm] = useState<number>(58);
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
        setGangPlan(json.data.gangPlan ?? null);
        setRollWidthCm(json.data.setting?.dtfRollWidthCm ?? 58);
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
      setFeedback(`Updated QC status to ${qcStatus}.`);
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
    <div className="p-6 sm:p-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold">
            DTF Roll Production &amp; Artwork QC
          </h1>
          <p className="font-mono text-xs text-zinc-400 mt-1">
            Configured Roll Width: {rollWidthCm} cm (Not locked to A3)
          </p>
        </div>
        <select
          value={qcFilter}
          onChange={(e) => setQcFilter(e.target.value)}
          className="bg-obsidian border border-border-dark text-off-white px-3 py-2 text-xs font-mono"
        >
          <option value="ALL">All QC States</option>
          {QC_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      {feedback && (
        <div className="bg-obsidian border border-acid-lime text-acid-lime px-4 py-2.5 font-mono text-xs">
          {feedback}
        </div>
      )}
      {error && (
        <div className="bg-red-950/70 border border-red-700 text-red-200 px-4 py-2.5 text-xs">
          {error}
        </div>
      )}

      {/* Roll Gang Sheet Nesting Plan */}
      {gangPlan && (
        <div className="bg-obsidian border border-border-dark p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-mono text-xs uppercase tracking-wider text-acid-lime font-bold">
              Roll Gang-Sheet Nesting Plan (Approved / Exported Jobs)
            </h2>
            <div className="font-mono text-xs text-zinc-300 flex flex-wrap gap-4">
              <span>Usable Roll Width: {gangPlan.usableWidthCm} cm</span>
              <span>Estimated Roll Length: {gangPlan.totalLengthCm} cm</span>
              <span>Efficiency: {gangPlan.efficiencyPercent}%</span>
            </div>
          </div>
          {gangPlan.placements.length === 0 ? (
            <p className="text-xs text-zinc-400">
              Approve one or more print jobs to compute gang-sheet roll nesting.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {gangPlan.placements.map((p) => (
                <div
                  key={p.id}
                  className="bg-charcoal border border-border-dark px-3 py-2 font-mono text-[11px]"
                >
                  <div className="font-bold text-off-white truncate">{p.label}</div>
                  <div className="text-zinc-400">
                    Pos ({p.xCm}, {p.yCm}) cm · {p.widthCm}×{p.heightCm} cm
                    {p.rotated ? " · Rotated 90°" : ""}
                  </div>
                </div>
              ))}
            </div>
          )}
          {gangPlan.unfitItems.length > 0 && (
            <div className="text-xs text-red-400 font-mono">
              Exceeds usable roll width: {gangPlan.unfitItems.join(", ")}
            </div>
          )}
        </div>
      )}

      {/* Jobs List */}
      <div className="space-y-4">
        {loading ? (
          <div className="font-mono text-xs text-zinc-400">Loading production queue…</div>
        ) : jobs.length === 0 ? (
          <div className="bg-obsidian border border-border-dark p-8 text-center font-mono text-xs text-zinc-400">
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
    <div className="bg-obsidian border border-border-dark p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-3">
            <Link
              href={`/admin/orders/${job.orderItem.order.id}`}
              className="font-mono font-bold text-acid-lime hover:underline"
            >
              {job.orderItem.order.reference}
            </Link>
            <span className="font-mono text-xs px-2 py-0.5 bg-charcoal border border-border-dark">
              {job.side} · {job.sourceType}
            </span>
            <span className="font-mono text-xs text-zinc-300">
              {job.qcStatus}
            </span>
          </div>
          <p className="text-xs text-zinc-300 mt-1">
            {job.orderItem.order.customerName} · {job.orderItem.quantity}×{" "}
            {job.orderItem.colorName} {job.orderItem.fitName} ({job.orderItem.sizeCode})
          </p>
        </div>

        <div className="font-mono text-xs text-right space-y-0.5">
          <div>
            Size: {job.physicalWidthCm.toFixed(1)} × {job.physicalHeightCm.toFixed(1)} cm
          </div>
          <div className="text-zinc-400">
            {Math.round(job.effectiveDpi)} DPI ({job.dpiStatus}) · Rights:{" "}
            {job.rightsVerified ? "Yes" : "No"}
          </div>
        </div>
      </div>

      {(job.transparencyWarning || job.contrastWarning) && (
        <div className="bg-amber-950/50 border border-amber-700 text-amber-200 px-3 py-2 text-xs space-y-1">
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
            className="px-3 py-1.5 border border-border-dark bg-charcoal text-off-white hover:border-acid-lime"
          >
            Download Customer Original ({job.artworkUpload.originalFilename} ·{" "}
            {job.artworkUpload.pixelWidth}×{job.artworkUpload.pixelHeight})
          </a>
        )}
        <button
          type="button"
          disabled={busy}
          onClick={() => onExportPng(job.id)}
          className="px-3 py-1.5 bg-acid-lime text-obsidian font-bold hover:bg-acid-lime-dark disabled:opacity-50"
        >
          {busy ? "Working…" : "Generate Production DTF PNG"}
        </button>
        {job.productionFilePath && (
          <a
            href={`/api/admin/files/production/${job.id}`}
            target="_blank"
            rel="noopener noreferrer"
            className="px-3 py-1.5 border border-acid-lime text-acid-lime hover:bg-acid-lime hover:text-obsidian"
          >
            Download Exported DTF PNG ({job.productionPixelW}×{job.productionPixelH} px)
          </a>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-3 pt-2 border-t border-border-dark text-xs">
        <div>
          <label className="block font-mono text-[10px] uppercase text-zinc-400 mb-1">
            QC Decision
          </label>
          <select
            value={qcStatus}
            onChange={(e) => setQcStatus(e.target.value)}
            className="w-full bg-charcoal border border-border-dark px-2.5 py-2 text-off-white"
          >
            {QC_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block font-mono text-[10px] uppercase text-zinc-400 mb-1">
            Roll Batch Code
          </label>
          <input
            type="text"
            value={batchCode}
            onChange={(e) => setBatchCode(e.target.value)}
            placeholder="e.g. ROLL-012"
            className="w-full bg-charcoal border border-border-dark px-2.5 py-2 text-off-white font-mono"
          />
        </div>
        <div>
          <label className="block font-mono text-[10px] uppercase text-zinc-400 mb-1">
            Reviewer Notes
          </label>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="QC notes"
            className="w-full bg-charcoal border border-border-dark px-2.5 py-2 text-off-white"
          />
        </div>
        <div className="flex items-end">
          <button
            type="button"
            disabled={busy}
            onClick={() => onUpdateQc(job.id, qcStatus, notes, batchCode)}
            className="w-full border border-off-white text-off-white font-mono uppercase py-2 hover:bg-off-white hover:text-obsidian disabled:opacity-50"
          >
            Save QC Review
          </button>
        </div>
      </div>
    </div>
  );
}
