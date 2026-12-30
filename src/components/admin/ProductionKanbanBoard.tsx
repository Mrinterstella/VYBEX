"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { AlertTriangle, ArrowRight, GripVertical, Layers, User } from "lucide-react";
import {
  PRODUCTION_METHOD_LABELS,
  type ProductionStage,
} from "@/lib/constants";
import {
  getValidTargetStages,
  type KanbanCardDTO,
  type ProductionStageConfig,
} from "@/lib/production-workflow";

interface ProductionKanbanBoardProps {
  cards: KanbanCardDTO[];
  stageConfigs: ProductionStageConfig[];
  onMoveStage: (orderId: string, toStage: ProductionStage) => Promise<void>;
}

export function ProductionKanbanBoard({
  cards,
  stageConfigs,
  onMoveStage,
}: ProductionKanbanBoardProps) {
  const [draggingOrderId, setDraggingOrderId] = useState<string | null>(null);
  const [dragOriginStage, setDragOriginStage] = useState<ProductionStage | null>(
    null
  );
  const [hoverStage, setHoverStage] = useState<ProductionStage | null>(null);
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);
  const [moveError, setMoveError] = useState<string | null>(null);

  const validTargets = useMemo(() => {
    if (!dragOriginStage) return new Set<ProductionStage>();
    return new Set<ProductionStage>(getValidTargetStages(dragOriginStage));
  }, [dragOriginStage]);

  const cardsByStage = useMemo(() => {
    const grouped = new Map<ProductionStage, KanbanCardDTO[]>();
    for (const cfg of stageConfigs) {
      grouped.set(cfg.stage, []);
    }
    for (const card of cards) {
      const bucket = grouped.get(card.stage);
      if (bucket) {
        bucket.push(card);
      }
    }
    return grouped;
  }, [cards, stageConfigs]);

  const visibleStages = useMemo(
    () => stageConfigs.filter((c) => c.enabled),
    [stageConfigs]
  );

  function resetDragState() {
    setDraggingOrderId(null);
    setDragOriginStage(null);
    setHoverStage(null);
  }

  async function commitMove(orderId: string, toStage: ProductionStage) {
    setMoveError(null);
    setBusyOrderId(orderId);
    try {
      await onMoveStage(orderId, toStage);
    } catch (err) {
      setMoveError(
        err instanceof Error
          ? err.message
          : "Could not move order to that production stage."
      );
    } finally {
      setBusyOrderId(null);
    }
  }

  return (
    <div className="space-y-4">
      {moveError && (
        <div
          role="alert"
          className="border border-red-600/60 bg-red-600/10 text-vx-text px-4 py-2.5 text-xs font-mono"
        >
          {moveError}
        </div>
      )}

      {draggingOrderId && dragOriginStage && (
        <div className="border border-vx-input-border bg-vx-surface-elevated px-4 py-2 text-xs font-mono text-vx-muted flex flex-wrap items-center gap-2">
          <span>Moving from</span>
          <strong className="text-vx-heading">{dragOriginStage.replace(/_/g, " ")}</strong>
          <span>— valid drop targets:</span>
          {Array.from(validTargets).map((target) => (
            <span
              key={target}
              className="px-2 py-0.5 border border-vx-accent text-vx-heading bg-vx-surface"
            >
              {target.replace(/_/g, " ")}
            </span>
          ))}
        </div>
      )}

      <div className="overflow-x-auto pb-4">
        <div className="flex gap-4 min-w-max items-start">
          {visibleStages.map((col) => {
            const colCards = cardsByStage.get(col.stage) ?? [];
            const isDragging = Boolean(draggingOrderId && dragOriginStage);
            const isOrigin = isDragging && dragOriginStage === col.stage;
            const isValidTarget = isDragging && validTargets.has(col.stage);
            const isInvalidTarget = isDragging && !isOrigin && !isValidTarget;
            const isHovered = isValidTarget && hoverStage === col.stage;
            const overWip = colCards.length > col.wipLimit;

            return (
              <section
                key={col.stage}
                aria-label={`${col.label} stage column`}
                data-stage={col.stage}
                data-drop-state={
                  isInvalidTarget
                    ? "blocked"
                    : isValidTarget
                      ? "valid"
                      : isOrigin
                        ? "origin"
                        : "idle"
                }
                onDragOver={(e) => {
                  if (!isDragging || !isValidTarget) return;
                  e.preventDefault();
                  e.dataTransfer.dropEffect = "move";
                  if (hoverStage !== col.stage) {
                    setHoverStage(col.stage);
                  }
                }}
                onDragLeave={() => {
                  if (hoverStage === col.stage) {
                    setHoverStage(null);
                  }
                }}
                onDrop={async (e) => {
                  e.preventDefault();
                  const orderId =
                    e.dataTransfer.getData("text/plain") || draggingOrderId;
                  const origin = dragOriginStage;
                  resetDragState();
                  if (!orderId || !origin || origin === col.stage) return;
                  if (!getValidTargetStages(origin).includes(col.stage)) {
                    setMoveError(
                      `Blocked invalid drop: cannot move directly from ${origin.replace(/_/g, " ")} to ${col.stage.replace(/_/g, " ")}.`
                    );
                    return;
                  }
                  await commitMove(orderId, col.stage);
                }}
                className={`w-[272px] shrink-0 border transition-all flex flex-col max-h-[70vh] ${
                  isHovered
                    ? "border-vx-accent bg-vx-surface-elevated ring-2 ring-vx-accent"
                    : isValidTarget
                      ? "border-vx-accent bg-vx-surface-elevated"
                      : isInvalidTarget
                        ? "border-vx-divider bg-vx-surface opacity-45"
                        : "border-vx-divider bg-vx-surface"
                }`}
              >
                <header className="p-3 border-b border-vx-divider space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-sm font-bold text-vx-heading truncate">
                      {col.label}
                    </h3>
                    <span
                      className={`font-mono text-[11px] px-2 py-0.5 border ${
                        overWip
                          ? "border-red-600 text-red-700 dark:text-red-300 bg-red-600/10 font-bold"
                          : "border-vx-divider text-vx-muted bg-vx-surface-elevated"
                      }`}
                    >
                      {colCards.length}/{col.wipLimit}
                    </span>
                  </div>
                  <p className="text-[11px] text-vx-muted leading-snug">
                    SLA {col.slaHours}h
                    {isValidTarget
                      ? " · Drop here"
                      : isInvalidTarget
                        ? " · Transition blocked"
                        : ""}
                  </p>
                </header>

                <div className="p-2.5 space-y-2.5 overflow-y-auto flex-1">
                  {colCards.length === 0 ? (
                    <div className="border border-dashed border-vx-divider py-6 px-3 text-center font-mono text-[11px] text-vx-muted">
                      No orders in {col.label}
                    </div>
                  ) : (
                    colCards.map((card) => {
                      const nextTargets = getValidTargetStages(card.stage);
                      const isBusy = busyOrderId === card.orderId;

                      return (
                        <article
                          key={card.orderId}
                          draggable={!isBusy}
                          onDragStart={(e) => {
                            setMoveError(null);
                            setDraggingOrderId(card.orderId);
                            setDragOriginStage(card.stage);
                            e.dataTransfer.setData("text/plain", card.orderId);
                            e.dataTransfer.effectAllowed = "move";
                          }}
                          onDragEnd={resetDragState}
                          className={`border border-vx-divider bg-vx-surface-elevated p-3 space-y-2 cursor-grab active:cursor-grabbing transition-colors hover:border-vx-input-border ${
                            isBusy ? "opacity-60 pointer-events-none" : ""
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <GripVertical className="w-3.5 h-3.5 text-vx-muted shrink-0" />
                              <Link
                                href={`/admin/production/${card.orderId}`}
                                className="font-mono text-xs font-bold text-vx-heading hover:underline truncate"
                              >
                                {card.reference}
                              </Link>
                            </div>
                            {card.hasWarning && (
                              <span
                                title="Artwork QC warning"
                                className="text-amber-700 dark:text-amber-300 shrink-0"
                              >
                                <AlertTriangle className="w-3.5 h-3.5" />
                              </span>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[10px] text-vx-muted">
                            <span className="border border-vx-divider px-1.5 py-0.5 bg-vx-surface text-vx-text">
                              {PRODUCTION_METHOD_LABELS[card.productionMethod]}
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <Layers className="w-3 h-3" />
                              {card.itemCount} item{card.itemCount === 1 ? "" : "s"} ·{" "}
                              {card.jobCount} job{card.jobCount === 1 ? "" : "s"}
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
                            <span className="text-vx-muted">
                              QC: {card.qcApprovedCount}/{card.jobCount} ok
                            </span>
                            {card.rollBatchCode && (
                              <span className="text-vx-text border border-vx-divider px-1.5 py-0.5 bg-vx-surface">
                                {card.rollBatchCode}
                              </span>
                            )}
                          </div>

                          {card.assignedOperatorLabel && (
                            <div className="flex items-center gap-1.5 text-[11px] text-vx-muted truncate">
                              <User className="w-3 h-3 shrink-0" />
                              <span className="truncate">
                                {card.assignedOperatorLabel}
                              </span>
                            </div>
                          )}

                          <div className="pt-2 border-t border-vx-divider flex items-center justify-between gap-2">
                            <select
                              aria-label={`Move ${card.reference} to stage`}
                              value={card.stage}
                              onChange={async (e) => {
                                const next = e.target.value as ProductionStage;
                                if (next !== card.stage) {
                                  await commitMove(card.orderId, next);
                                }
                              }}
                              className="flex-1 min-w-0 bg-vx-surface border border-vx-input-border text-vx-text font-mono text-[10px] px-1.5 py-1"
                            >
                              <option value={card.stage}>
                                {card.stage.replace(/_/g, " ")} (current)
                              </option>
                              {nextTargets.map((target) => (
                                <option key={target} value={target}>
                                  Move → {target.replace(/_/g, " ")}
                                </option>
                              ))}
                            </select>
                            <Link
                              href={`/admin/production/${card.orderId}`}
                              aria-label={`Open production details for ${card.reference}`}
                              className="inline-flex items-center justify-center p-1 border border-vx-input-border text-vx-heading hover:bg-vx-accent hover:text-vx-accent-ink transition-colors"
                            >
                              <ArrowRight className="w-3 h-3" />
                            </Link>
                          </div>
                        </article>
                      );
                    })
                  )}
                </div>
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
}
