"use client";

import React, { useCallback, useEffect, useState } from "react";
import type { ProductionStageConfig } from "@/lib/production-workflow";

interface RollSettingDTO {
  id: string;
  dtfRollWidthCm: number | null;
  rollSafeMarginCm: number;
  maxSinglePrintHeightCm: number;
  heatPressNotes: string;
  settingsArePlaceholder: boolean;
}

interface ProductionStageSettingsProps {
  onSaved?: () => Promise<void> | void;
}

export function ProductionStageSettings({
  onSaved,
}: ProductionStageSettingsProps) {
  const [stages, setStages] = useState<ProductionStageConfig[]>([]);
  const [setting, setSetting] = useState<RollSettingDTO | null>(null);
  const [rollWidthInput, setRollWidthInput] = useState<string>("");
  const [safeMarginInput, setSafeMarginInput] = useState<string>("");
  const [maxHeightInput, setMaxHeightInput] = useState<string>("");
  const [heatPressNotes, setHeatPressNotes] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadSettings = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/production/stages", {
        cache: "no-store",
      });
      const json = await res.json();
      if (!res.ok || !json.ok || !json.data) {
        throw new Error(json.error || "Could not load stage settings.");
      }
      setStages(json.data.stageConfigs ?? []);
      const s: RollSettingDTO | null = json.data.setting ?? null;
      setSetting(s);
      // Audit Fix #5: Do not flash a hardcoded 58 cm fallback before settings load.
      setRollWidthInput(
        s && typeof s.dtfRollWidthCm === "number" ? String(s.dtfRollWidthCm) : ""
      );
      setSafeMarginInput(
        s && typeof s.rollSafeMarginCm === "number"
          ? String(s.rollSafeMarginCm)
          : ""
      );
      setMaxHeightInput(
        s && typeof s.maxSinglePrintHeightCm === "number"
          ? String(s.maxSinglePrintHeightCm)
          : ""
      );
      setHeatPressNotes(s?.heatPressNotes ?? "");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not load production stage settings."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  function updateStage(
    idx: number,
    patch: Partial<ProductionStageConfig>
  ) {
    setStages((prev) =>
      prev.map((row, i) => (i === idx ? { ...row, ...patch } : row))
    );
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    setError(null);
    try {
      const payload: Record<string, unknown> = { stages };
      const parsedWidth = Number(rollWidthInput);
      const parsedMargin = Number(safeMarginInput);
      const parsedMaxHeight = Number(maxHeightInput);

      if (rollWidthInput.trim() !== "" && Number.isFinite(parsedWidth)) {
        payload.dtfRollWidthCm = parsedWidth;
      }
      if (safeMarginInput.trim() !== "" && Number.isFinite(parsedMargin)) {
        payload.rollSafeMarginCm = parsedMargin;
      }
      if (maxHeightInput.trim() !== "" && Number.isFinite(parsedMaxHeight)) {
        payload.maxSinglePrintHeightCm = parsedMaxHeight;
      }
      payload.heatPressNotes = heatPressNotes;

      const res = await fetch("/api/admin/production/stages", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json.error || "Failed to save stage & roll settings.");
      }
      setFeedback("Production stages and DTF roll settings saved.");
      await loadSettings();
      if (onSaved) await onSaved();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to save settings."
      );
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="border border-vx-divider bg-vx-surface p-8 font-mono text-xs text-vx-muted">
        Loading production stage &amp; DTF roll configuration…
      </div>
    );
  }

  return (
    <form onSubmit={handleSave} className="space-y-6">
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

      {/* Roll Configuration */}
      <section className="border border-vx-divider bg-vx-surface p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-vx-divider pb-3">
          <div>
            <h2 className="font-display text-lg font-bold text-vx-heading">
              DTF Roll &amp; Press Parameters
            </h2>
            <p className="font-mono text-[11px] text-vx-muted">
              {setting?.dtfRollWidthCm
                ? `Configured Roll Width: ${setting.dtfRollWidthCm} cm`
                : "Roll width not yet configured"}
              {setting?.settingsArePlaceholder ? " · Placeholder values active" : ""}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <label className="space-y-1 block">
            <span className="font-mono text-[10px] uppercase text-vx-muted block">
              DTF Roll Width (cm)
            </span>
            <input
              type="number"
              step="0.5"
              min="20"
              max="200"
              value={rollWidthInput}
              onChange={(e) => setRollWidthInput(e.target.value)}
              placeholder="Enter roll width"
              className="w-full bg-vx-surface-elevated border border-vx-input-border px-3 py-2 text-sm font-mono text-vx-text"
            />
          </label>
          <label className="space-y-1 block">
            <span className="font-mono text-[10px] uppercase text-vx-muted block">
              Safe Edge Margin (cm)
            </span>
            <input
              type="number"
              step="0.1"
              min="0"
              max="15"
              value={safeMarginInput}
              onChange={(e) => setSafeMarginInput(e.target.value)}
              placeholder="Enter margin"
              className="w-full bg-vx-surface-elevated border border-vx-input-border px-3 py-2 text-sm font-mono text-vx-text"
            />
          </label>
          <label className="space-y-1 block">
            <span className="font-mono text-[10px] uppercase text-vx-muted block">
              Max Single Print Height (cm)
            </span>
            <input
              type="number"
              step="0.5"
              min="10"
              max="150"
              value={maxHeightInput}
              onChange={(e) => setMaxHeightInput(e.target.value)}
              placeholder="Enter max height"
              className="w-full bg-vx-surface-elevated border border-vx-input-border px-3 py-2 text-sm font-mono text-vx-text"
            />
          </label>
        </div>

        <label className="space-y-1 block">
          <span className="font-mono text-[10px] uppercase text-vx-muted block">
            Heat Press &amp; Curing Notes
          </span>
          <textarea
            rows={2}
            value={heatPressNotes}
            onChange={(e) => setHeatPressNotes(e.target.value)}
            className="w-full bg-vx-surface-elevated border border-vx-input-border px-3 py-2 text-xs text-vx-text"
          />
        </label>
      </section>

      {/* Stage Definitions */}
      <section className="border border-vx-divider bg-vx-surface p-5 space-y-4">
        <div className="border-b border-vx-divider pb-3">
          <h2 className="font-display text-lg font-bold text-vx-heading">
            Kanban Stage Limits &amp; SLAs
          </h2>
          <p className="font-mono text-[11px] text-vx-muted">
            Configure column labels, WIP limits, SLA targets, and active visibility.
          </p>
        </div>

        <div className="space-y-3">
          {stages.map((stage, idx) => (
            <div
              key={stage.stage}
              className="border border-vx-divider bg-vx-surface-elevated p-4 grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
            >
              <div className="md:col-span-3 space-y-1">
                <span className="font-mono text-[10px] uppercase text-vx-muted block">
                  {stage.stage} Label
                </span>
                <input
                  type="text"
                  value={stage.label}
                  onChange={(e) => updateStage(idx, { label: e.target.value })}
                  className="w-full bg-vx-surface border border-vx-input-border px-2.5 py-1.5 text-xs text-vx-text"
                />
              </div>
              <div className="md:col-span-4 space-y-1">
                <span className="font-mono text-[10px] uppercase text-vx-muted block">
                  Description
                </span>
                <input
                  type="text"
                  value={stage.description}
                  onChange={(e) =>
                    updateStage(idx, { description: e.target.value })
                  }
                  className="w-full bg-vx-surface border border-vx-input-border px-2.5 py-1.5 text-xs text-vx-text"
                />
              </div>
              <div className="md:col-span-2 space-y-1">
                <span className="font-mono text-[10px] uppercase text-vx-muted block">
                  WIP Limit
                </span>
                <input
                  type="number"
                  min={1}
                  max={500}
                  value={stage.wipLimit}
                  onChange={(e) =>
                    updateStage(idx, {
                      wipLimit: Math.max(1, Number(e.target.value) || 1),
                    })
                  }
                  className="w-full bg-vx-surface border border-vx-input-border px-2.5 py-1.5 text-xs font-mono text-vx-text"
                />
              </div>
              <div className="md:col-span-2 space-y-1">
                <span className="font-mono text-[10px] uppercase text-vx-muted block">
                  SLA (hrs)
                </span>
                <input
                  type="number"
                  min={1}
                  max={720}
                  value={stage.slaHours}
                  onChange={(e) =>
                    updateStage(idx, {
                      slaHours: Math.max(1, Number(e.target.value) || 1),
                    })
                  }
                  className="w-full bg-vx-surface border border-vx-input-border px-2.5 py-1.5 text-xs font-mono text-vx-text"
                />
              </div>
              <div className="md:col-span-1 flex items-center md:justify-center pb-1.5">
                <label className="inline-flex items-center gap-1.5 text-xs font-mono text-vx-text cursor-pointer">
                  <input
                    type="checkbox"
                    checked={stage.enabled}
                    onChange={(e) =>
                      updateStage(idx, { enabled: e.target.checked })
                    }
                    className="accent-vx-accent"
                  />
                  <span>On</span>
                </label>
              </div>
            </div>
          ))}
        </div>
      </section>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={saving}
          className="px-6 py-2.5 bg-vx-accent text-vx-accent-ink font-mono text-xs uppercase tracking-wider font-bold hover:opacity-90 disabled:opacity-50"
        >
          {saving ? "Saving…" : "Save Production Configuration"}
        </button>
      </div>
    </form>
  );
}
