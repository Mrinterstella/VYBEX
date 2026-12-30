"use client";

import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  PackageCheck,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import {
  INVENTORY_CATEGORY_LABELS,
  INVENTORY_UNITS,
  STOCK_MOVEMENT_LABELS,
  applyMovementDelta,
  type InventoryCategory,
  type InventoryItem,
  type InventorySupplier,
  type InventoryUnit,
  type PurchaseOrder,
  type StockMovementRecord,
  type StockMovementType,
} from "@/lib/inventory";
import { formatMoney } from "@/lib/pricing";

const MANUAL_MOVEMENT_TYPES: StockMovementType[] = [
  "STOCK_ADD",
  "STOCK_DEDUCT",
  "MANUAL_ADJUST",
  "RESERVE",
  "RELEASE",
  "PRODUCTION_ALLOCATE",
  "PRODUCTION_CONSUME",
  "DAMAGED",
  "RETURNED",
  "RECONCILE",
];

function ModalShell({
  title,
  subtitle,
  onClose,
  wide = false,
  children,
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  wide?: boolean;
  children: React.ReactNode;
}) {
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4"
    >
      <div
        className={`w-full ${wide ? "max-w-3xl" : "max-w-lg"} max-h-[92vh] overflow-y-auto border border-vx-divider bg-vx-surface text-vx-text shadow-xl`}
      >
        <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-vx-divider bg-vx-surface-elevated px-5 py-4">
          <div>
            <h3 className="font-display text-xl font-bold text-vx-heading">{title}</h3>
            {subtitle && (
              <p className="font-mono text-[11px] text-vx-muted mt-0.5">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={`Close ${title}`}
            className="p-1.5 border border-vx-input-border bg-vx-surface text-vx-muted hover:text-vx-heading transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

export function StockOperationModal({
  item,
  onClose,
  onSuccess,
}: {
  item: InventoryItem;
  onClose: () => void;
  onSuccess: (message: string) => void;
}) {
  const [type, setType] = useState<StockMovementType>("STOCK_ADD");
  const [quantity, setQuantity] = useState("10");
  const [reason, setReason] = useState("");
  const [referenceId, setReferenceId] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const preview = applyMovementDelta(
    {
      physicalQty: item.physicalQty,
      reservedQty: item.reservedQty,
      damagedQty: item.damagedQty,
    },
    type,
    Number(quantity)
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!preview.ok) {
      setError(preview.error);
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/inventory/movements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          itemId: item.id,
          type,
          quantity: Number(quantity),
          reason: reason.trim() || `${STOCK_MOVEMENT_LABELS[type]} via Inventory Centre`,
          referenceType: referenceId.trim() ? "MANUAL_REF" : null,
          referenceId: referenceId.trim() || null,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.ok) {
        setError(json?.error || "Could not record stock movement.");
      } else {
        onSuccess(`${STOCK_MOVEMENT_LABELS[type]} recorded for ${item.sku}.`);
      }
    } catch {
      setError("Network error while recording stock movement.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <ModalShell
      title="Record Stock Movement"
      subtitle={`${item.sku} · ${item.name}`}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-3 gap-2 text-center border border-vx-divider bg-vx-surface-elevated p-3">
          <div>
            <div className="font-mono text-[10px] uppercase text-vx-muted">Physical</div>
            <div className="font-display text-xl font-bold text-vx-heading">
              {item.physicalQty}
            </div>
          </div>
          <div>
            <div className="font-mono text-[10px] uppercase text-vx-muted">Reserved</div>
            <div className="font-display text-xl font-bold text-vx-text">
              {item.reservedQty}
            </div>
          </div>
          <div>
            <div className="font-mono text-[10px] uppercase text-vx-muted">Available</div>
            <div className="font-display text-xl font-bold text-vx-heading">
              {item.availableQty}
            </div>
          </div>
        </div>

        <label className="block space-y-1">
          <span className="font-mono text-[10px] uppercase tracking-wider text-vx-muted">
            Operation Type
          </span>
          <select
            value={type}
            onChange={(e) => {
              setType(e.target.value as StockMovementType);
              setError(null);
            }}
            className="w-full border border-vx-input-border bg-vx-surface-elevated px-3 py-2 text-sm text-vx-text"
          >
            {MANUAL_MOVEMENT_TYPES.map((t) => (
              <option key={t} value={t}>
                {STOCK_MOVEMENT_LABELS[t]}
              </option>
            ))}
          </select>
        </label>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="block space-y-1">
            <span className="font-mono text-[10px] uppercase tracking-wider text-vx-muted">
              {type === "RECONCILE"
                ? `New Physical Count (${item.unit})`
                : type === "MANUAL_ADJUST"
                  ? `Delta (+ or − ${item.unit})`
                  : `Quantity (${item.unit})`}
            </span>
            <input
              type="number"
              step="any"
              required
              value={quantity}
              onChange={(e) => {
                setQuantity(e.target.value);
                setError(null);
              }}
              className="w-full border border-vx-input-border bg-vx-surface-elevated px-3 py-2 font-mono text-sm text-vx-text"
            />
          </label>
          <label className="block space-y-1">
            <span className="font-mono text-[10px] uppercase tracking-wider text-vx-muted">
              Reference (Optional)
            </span>
            <input
              type="text"
              value={referenceId}
              onChange={(e) => setReferenceId(e.target.value)}
              placeholder="Order #, Batch, Invoice..."
              className="w-full border border-vx-input-border bg-vx-surface-elevated px-3 py-2 font-mono text-sm text-vx-text"
            />
          </label>
        </div>

        <label className="block space-y-1">
          <span className="font-mono text-[10px] uppercase tracking-wider text-vx-muted">
            Audit Reason *
          </span>
          <input
            type="text"
            required
            minLength={2}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Describe why stock is changing..."
            className="w-full border border-vx-input-border bg-vx-surface-elevated px-3 py-2 text-sm text-vx-text"
          />
        </label>

        {/* Live transition preview */}
        {preview.ok ? (
          <div className="border border-vx-accent bg-vx-surface-elevated p-3 text-xs font-mono space-y-1">
            <div className="text-[10px] uppercase tracking-wider text-vx-muted">
              Projected Stock After Operation
            </div>
            <div className="flex flex-wrap items-center gap-3 text-vx-heading">
              <span>
                Physical: {preview.before.physicalQty} <ArrowRight className="inline w-3 h-3" />{" "}
                <strong>{preview.after.physicalQty}</strong>
              </span>
              <span>
                Reserved: {preview.before.reservedQty} <ArrowRight className="inline w-3 h-3" />{" "}
                <strong>{preview.after.reservedQty}</strong>
              </span>
              <span>
                Damaged: {preview.before.damagedQty} <ArrowRight className="inline w-3 h-3" />{" "}
                <strong>{preview.after.damagedQty}</strong>
              </span>
            </div>
          </div>
        ) : (
          <div className="flex items-start gap-2 border border-red-500/60 bg-vx-surface-elevated p-3 text-xs text-red-700 dark:text-red-300">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{preview.error}</span>
          </div>
        )}

        {error && (
          <div className="border border-red-500/60 bg-vx-surface-elevated p-2.5 text-xs text-red-700 dark:text-red-300">
            {error}
          </div>
        )}

        <div className="flex justify-end gap-2 pt-2 border-t border-vx-divider">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 border border-vx-input-border font-mono text-xs uppercase tracking-wider text-vx-muted hover:text-vx-text"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting || !preview.ok}
            className="px-4 py-2 bg-vx-accent text-vx-accent-ink font-mono text-xs uppercase tracking-wider font-bold disabled:opacity-45"
          >
            {submitting ? "Recording…" : "Confirm Movement"}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

export function ItemDetailDrawer({
  itemId,
  suppliers,
  currencySymbol,
  currencyCode,
  onClose,
  onSaved,
  onOpenMovement,
}: {
  itemId: string;
  suppliers: InventorySupplier[];
  currencySymbol: string;
  currencyCode: string;
  onClose: () => void;
  onSaved: (message: string) => void;
  onOpenMovement: (item: InventoryItem) => void;
}) {
  const [item, setItem] = useState<InventoryItem | null>(null);
  const [movements, setMovements] = useState<StockMovementRecord[]>([]);
  const [relatedPOs, setRelatedPOs] = useState<PurchaseOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [reorderThreshold, setReorderThreshold] = useState("15");
  const [reorderQty, setReorderQty] = useState("50");
  const [unitCostMajor, setUnitCostMajor] = useState("");
  const [supplierId, setSupplierId] = useState("");
  const [location, setLocation] = useState("");
  const [notes, setNotes] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const res = await fetch(`/api/admin/inventory/${encodeURIComponent(itemId)}`, {
          cache: "no-store",
        });
        const json = await res.json();
        if (!active) return;
        if (!res.ok || !json?.ok) {
          setError(json?.error || "Could not load item details.");
        } else {
          const loaded = json.data.item as InventoryItem;
          setItem(loaded);
          setMovements(json.data.movements ?? []);
          setRelatedPOs(json.data.relatedPurchaseOrders ?? []);
          setReorderThreshold(String(loaded.reorderThreshold));
          setReorderQty(String(loaded.reorderQty));
          setUnitCostMajor(
            loaded.unitCostMinor !== null ? String(loaded.unitCostMinor / 100) : ""
          );
          setSupplierId(loaded.supplierId ?? "");
          setLocation(loaded.location ?? "");
          setNotes(loaded.notes ?? "");
        }
      } catch {
        if (active) setError("Network error while loading item details.");
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [itemId]);

  async function handleSaveMeta(e: React.FormEvent) {
    e.preventDefault();
    if (!item) return;
    setSaving(true);
    setError(null);
    try {
      const parsedCost =
        unitCostMajor.trim() === ""
          ? null
          : Math.max(0, Math.round(Number(unitCostMajor) * 100));
      const res = await fetch("/api/admin/inventory", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          itemId: item.id,
          reorderThreshold: Math.max(0, Number(reorderThreshold) || 0),
          reorderQty: Math.max(1, Number(reorderQty) || 1),
          unitCostMinor: parsedCost,
          supplierId: supplierId || null,
          location,
          notes,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.ok) {
        setError(json?.error || "Failed to save item settings.");
      } else {
        onSaved(`Updated settings for ${item.sku}.`);
      }
    } catch {
      setError("Network error while saving settings.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Inventory item details"
      className="fixed inset-0 z-50 bg-slate-950/60 flex justify-end"
    >
      <div className="w-full max-w-xl h-full overflow-y-auto border-l border-vx-divider bg-vx-surface text-vx-text shadow-2xl flex flex-col">
        <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-vx-divider bg-vx-surface-elevated px-5 py-4">
          <div className="min-w-0">
            <div className="font-mono text-[10px] uppercase tracking-widest text-vx-muted">
              {item ? INVENTORY_CATEGORY_LABELS[item.category] : "Inventory Item"}
            </div>
            <h3 className="font-display text-xl font-bold text-vx-heading truncate">
              {item?.sku ?? "Loading…"}
            </h3>
            {item && <p className="text-xs text-vx-muted truncate">{item.name}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close item drawer"
            className="p-1.5 border border-vx-input-border bg-vx-surface text-vx-muted hover:text-vx-heading"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-6 flex-1">
          {loading ? (
            <div className="py-12 text-center font-mono text-xs uppercase tracking-widest text-vx-muted">
              Loading stock profile…
            </div>
          ) : error && !item ? (
            <div className="p-3 border border-red-500/60 text-sm text-red-700 dark:text-red-300">
              {error}
            </div>
          ) : (
            item && (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
                  {[
                    { label: "Physical", val: item.physicalQty },
                    { label: "Reserved", val: item.reservedQty },
                    { label: "Available", val: item.availableQty },
                    { label: "Damaged", val: item.damagedQty },
                  ].map((s) => (
                    <div
                      key={s.label}
                      className="border border-vx-divider bg-vx-surface-elevated p-3"
                    >
                      <div className="font-mono text-[10px] uppercase text-vx-muted">
                        {s.label}
                      </div>
                      <div className="font-display text-2xl font-bold text-vx-heading mt-0.5">
                        {s.val}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border border-vx-divider bg-vx-surface-elevated p-3 text-xs">
                  <div className="font-mono text-vx-muted">
                    Unit: <span className="text-vx-heading">{item.unit}</span> · Value:{" "}
                    <span className="text-vx-heading">
                      {item.unitCostMinor !== null
                        ? formatMoney(
                            Math.round(item.physicalQty * item.unitCostMinor),
                            currencySymbol,
                            currencyCode
                          )
                        : "Cost unset"}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenMovement(item)}
                    className="px-3 py-1.5 bg-vx-accent text-vx-accent-ink font-mono text-[10px] uppercase tracking-wider font-bold"
                  >
                    Record Movement
                  </button>
                </div>

                {error && (
                  <div className="p-2.5 border border-red-500/60 text-xs text-red-700 dark:text-red-300">
                    {error}
                  </div>
                )}

                <form
                  onSubmit={handleSaveMeta}
                  className="border border-vx-divider p-4 space-y-3"
                >
                  <h4 className="font-display text-base font-bold text-vx-heading">
                    Reorder &amp; Storage Settings
                  </h4>
                  <div className="grid grid-cols-2 gap-3">
                    <label className="space-y-1">
                      <span className="block font-mono text-[10px] uppercase text-vx-muted">
                        Reorder Threshold
                      </span>
                      <input
                        type="number"
                        min={0}
                        value={reorderThreshold}
                        onChange={(e) => setReorderThreshold(e.target.value)}
                        className="w-full border border-vx-input-border bg-vx-surface-elevated px-2.5 py-1.5 font-mono text-xs text-vx-text"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="block font-mono text-[10px] uppercase text-vx-muted">
                        Default Reorder Qty
                      </span>
                      <input
                        type="number"
                        min={1}
                        value={reorderQty}
                        onChange={(e) => setReorderQty(e.target.value)}
                        className="w-full border border-vx-input-border bg-vx-surface-elevated px-2.5 py-1.5 font-mono text-xs text-vx-text"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="block font-mono text-[10px] uppercase text-vx-muted">
                        Unit Cost ({currencySymbol})
                      </span>
                      <input
                        type="number"
                        min={0}
                        step="0.01"
                        placeholder="Optional"
                        value={unitCostMajor}
                        onChange={(e) => setUnitCostMajor(e.target.value)}
                        className="w-full border border-vx-input-border bg-vx-surface-elevated px-2.5 py-1.5 font-mono text-xs text-vx-text"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="block font-mono text-[10px] uppercase text-vx-muted">
                        Supplier
                      </span>
                      <select
                        value={supplierId}
                        onChange={(e) => setSupplierId(e.target.value)}
                        className="w-full border border-vx-input-border bg-vx-surface-elevated px-2.5 py-1.5 text-xs text-vx-text"
                      >
                        <option value="">Unassigned</option>
                        {suppliers.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                  <label className="block space-y-1">
                    <span className="block font-mono text-[10px] uppercase text-vx-muted">
                      Storage Location
                    </span>
                    <input
                      type="text"
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      className="w-full border border-vx-input-border bg-vx-surface-elevated px-2.5 py-1.5 text-xs text-vx-text"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="block font-mono text-[10px] uppercase text-vx-muted">
                      Internal Notes
                    </span>
                    <textarea
                      rows={2}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      className="w-full border border-vx-input-border bg-vx-surface-elevated px-2.5 py-1.5 text-xs text-vx-text"
                    />
                  </label>
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={saving}
                      className="px-4 py-2 bg-vx-accent text-vx-accent-ink font-mono text-xs uppercase tracking-wider font-bold disabled:opacity-50"
                    >
                      {saving ? "Saving…" : "Save Settings"}
                    </button>
                  </div>
                </form>

                {relatedPOs.length > 0 && (
                  <div className="space-y-2">
                    <h4 className="font-display text-base font-bold text-vx-heading">
                      Related Purchase Orders
                    </h4>
                    <div className="space-y-1.5">
                      {relatedPOs.map((po) => (
                        <div
                          key={po.id}
                          className="border border-vx-divider bg-vx-surface-elevated px-3 py-2 flex justify-between text-xs font-mono"
                        >
                          <span className="text-vx-heading font-semibold">{po.reference}</span>
                          <span className="text-vx-muted">
                            {po.supplierName} · {po.status}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="space-y-2">
                  <h4 className="font-display text-base font-bold text-vx-heading">
                    Movement History ({movements.length})
                  </h4>
                  {movements.length === 0 ? (
                    <div className="border border-dashed border-vx-divider p-4 text-xs text-vx-muted text-center">
                      No movements recorded for this SKU yet.
                    </div>
                  ) : (
                    <ul className="space-y-2">
                      {movements.map((m) => (
                        <li
                          key={m.id}
                          className="border border-vx-divider bg-vx-surface-elevated p-3 text-xs space-y-1"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono font-bold text-vx-heading">
                              {STOCK_MOVEMENT_LABELS[m.type]} ({m.quantity})
                            </span>
                            <span className="font-mono text-[10px] text-vx-muted">
                              {new Date(m.createdAt).toLocaleString()}
                            </span>
                          </div>
                          <div className="font-mono text-[11px] text-vx-text">
                            Physical {m.beforePhysical} → {m.afterPhysical} · Reserved{" "}
                            {m.beforeReserved} → {m.afterReserved}
                            {m.afterDamaged !== m.beforeDamaged
                              ? ` · Damaged ${m.beforeDamaged} → ${m.afterDamaged}`
                              : ""}
                          </div>
                          <div className="text-vx-muted">
                            {m.reason} — <span className="font-mono">{m.actorEmail}</span>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </>
            )
          )}
        </div>
      </div>
    </div>
  );
}

export function CreateItemModal({
  suppliers,
  currencySymbol,
  onClose,
  onCreated,
}: {
  suppliers: InventorySupplier[];
  currencySymbol: string;
  onClose: () => void;
  onCreated: (message: string) => void;
}) {
  const [sku, setSku] = useState("");
  const [name, setName] = useState("");
  const [category, setCategory] = useState<Exclude<InventoryCategory, "FINISHED_PRODUCT">>(
    "BLANK_GARMENT"
  );
  const [unit, setUnit] = useState<InventoryUnit>("pcs");
  const [initialQty, setInitialQty] = useState("0");
  const [reorderThreshold, setReorderThreshold] = useState("15");
  const [reorderQty, setReorderQty] = useState("50");
  const [unitCostMajor, setUnitCostMajor] = useState("");
  const [supplierId, setSupplierId] = useState("");
  const [location, setLocation] = useState("Studio Storage");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/inventory", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sku,
          name,
          category,
          unit,
          initialQty: Math.max(0, Number(initialQty) || 0),
          reorderThreshold: Math.max(0, Number(reorderThreshold) || 0),
          reorderQty: Math.max(1, Number(reorderQty) || 1),
          unitCostMinor:
            unitCostMajor.trim() === ""
              ? null
              : Math.max(0, Math.round(Number(unitCostMajor) * 100)),
          supplierId: supplierId || null,
          location,
          notes,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.ok) {
        setError(json?.error || "Could not create inventory item.");
      } else {
        onCreated(`Registered ${sku.toUpperCase()}.`);
      }
    } catch {
      setError("Network error while creating item.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <ModalShell
      title="Register Inventory Item"
      subtitle="Add blank garments, DTF consumables, or packaging SKUs"
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-3">
        {error && (
          <div className="p-2.5 border border-red-500/60 text-xs text-red-700 dark:text-red-300">
            {error}
          </div>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="space-y-1">
            <span className="font-mono text-[10px] uppercase text-vx-muted">SKU *</span>
            <input
              type="text"
              required
              placeholder="BLK-OVS-L-240"
              value={sku}
              onChange={(e) => setSku(e.target.value)}
              className="w-full border border-vx-input-border bg-vx-surface-elevated px-3 py-2 font-mono text-xs text-vx-text"
            />
          </label>
          <label className="space-y-1">
            <span className="font-mono text-[10px] uppercase text-vx-muted">Category *</span>
            <select
              value={category}
              onChange={(e) =>
                setCategory(e.target.value as Exclude<InventoryCategory, "FINISHED_PRODUCT">)
              }
              className="w-full border border-vx-input-border bg-vx-surface-elevated px-3 py-2 text-xs text-vx-text"
            >
              <option value="BLANK_GARMENT">Blank Garment</option>
              <option value="PRODUCTION_MATERIAL">Production Material</option>
              <option value="PACKAGING">Packaging</option>
            </select>
          </label>
        </div>

        <label className="block space-y-1">
          <span className="font-mono text-[10px] uppercase text-vx-muted">Item Name *</span>
          <input
            type="text"
            required
            placeholder="Heavyweight Blank Tee — Black Oversized L"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full border border-vx-input-border bg-vx-surface-elevated px-3 py-2 text-xs text-vx-text"
          />
        </label>

        <div className="grid grid-cols-3 gap-3">
          <label className="space-y-1">
            <span className="font-mono text-[10px] uppercase text-vx-muted">Unit</span>
            <select
              value={unit}
              onChange={(e) => setUnit(e.target.value as InventoryUnit)}
              className="w-full border border-vx-input-border bg-vx-surface-elevated px-2.5 py-2 text-xs text-vx-text"
            >
              {INVENTORY_UNITS.map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1">
            <span className="font-mono text-[10px] uppercase text-vx-muted">Initial Qty</span>
            <input
              type="number"
              min={0}
              step="any"
              value={initialQty}
              onChange={(e) => setInitialQty(e.target.value)}
              className="w-full border border-vx-input-border bg-vx-surface-elevated px-2.5 py-2 font-mono text-xs text-vx-text"
            />
          </label>
          <label className="space-y-1">
            <span className="font-mono text-[10px] uppercase text-vx-muted">
              Cost ({currencySymbol})
            </span>
            <input
              type="number"
              min={0}
              step="0.01"
              placeholder="Optional"
              value={unitCostMajor}
              onChange={(e) => setUnitCostMajor(e.target.value)}
              className="w-full border border-vx-input-border bg-vx-surface-elevated px-2.5 py-2 font-mono text-xs text-vx-text"
            />
          </label>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <label className="space-y-1">
            <span className="font-mono text-[10px] uppercase text-vx-muted">Reorder Min</span>
            <input
              type="number"
              min={0}
              value={reorderThreshold}
              onChange={(e) => setReorderThreshold(e.target.value)}
              className="w-full border border-vx-input-border bg-vx-surface-elevated px-2.5 py-2 font-mono text-xs text-vx-text"
            />
          </label>
          <label className="space-y-1">
            <span className="font-mono text-[10px] uppercase text-vx-muted">Reorder Qty</span>
            <input
              type="number"
              min={1}
              value={reorderQty}
              onChange={(e) => setReorderQty(e.target.value)}
              className="w-full border border-vx-input-border bg-vx-surface-elevated px-2.5 py-2 font-mono text-xs text-vx-text"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="space-y-1">
            <span className="font-mono text-[10px] uppercase text-vx-muted">Supplier</span>
            <select
              value={supplierId}
              onChange={(e) => setSupplierId(e.target.value)}
              className="w-full border border-vx-input-border bg-vx-surface-elevated px-2.5 py-2 text-xs text-vx-text"
            >
              <option value="">Unassigned</option>
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1">
            <span className="font-mono text-[10px] uppercase text-vx-muted">Location</span>
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className="w-full border border-vx-input-border bg-vx-surface-elevated px-2.5 py-2 text-xs text-vx-text"
            />
          </label>
        </div>

        <label className="block space-y-1">
          <span className="font-mono text-[10px] uppercase text-vx-muted">Notes</span>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full border border-vx-input-border bg-vx-surface-elevated px-2.5 py-2 text-xs text-vx-text"
          />
        </label>

        <div className="flex justify-end gap-2 pt-2 border-t border-vx-divider">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 border border-vx-input-border font-mono text-xs uppercase tracking-wider text-vx-muted"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 bg-vx-accent text-vx-accent-ink font-mono text-xs uppercase tracking-wider font-bold disabled:opacity-50"
          >
            {saving ? "Saving…" : "Register Item"}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

export function SupplierModal({
  onClose,
  onSaved,
}: {
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const [name, setName] = useState("");
  const [contactPerson, setContactPerson] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [leadTimeDays, setLeadTimeDays] = useState("7");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/inventory/purchases", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "supplier",
          name,
          contactPerson,
          phone,
          email,
          leadTimeDays: leadTimeDays === "" ? null : Math.max(0, Number(leadTimeDays) || 0),
          notes,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.ok) {
        setError(json?.error || "Could not save supplier.");
      } else {
        onSaved(`Supplier "${name}" added.`);
      }
    } catch {
      setError("Network error while saving supplier.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <ModalShell title="Add Supplier" onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-3">
        {error && (
          <div className="p-2.5 border border-red-500/60 text-xs text-red-700 dark:text-red-300">
            {error}
          </div>
        )}
        <label className="block space-y-1">
          <span className="font-mono text-[10px] uppercase text-vx-muted">Supplier Name *</span>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full border border-vx-input-border bg-vx-surface-elevated px-3 py-2 text-xs text-vx-text"
          />
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="space-y-1">
            <span className="font-mono text-[10px] uppercase text-vx-muted">Contact Person</span>
            <input
              type="text"
              value={contactPerson}
              onChange={(e) => setContactPerson(e.target.value)}
              className="w-full border border-vx-input-border bg-vx-surface-elevated px-3 py-2 text-xs text-vx-text"
            />
          </label>
          <label className="space-y-1">
            <span className="font-mono text-[10px] uppercase text-vx-muted">Phone / WhatsApp</span>
            <input
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full border border-vx-input-border bg-vx-surface-elevated px-3 py-2 text-xs text-vx-text"
            />
          </label>
          <label className="space-y-1">
            <span className="font-mono text-[10px] uppercase text-vx-muted">Email</span>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full border border-vx-input-border bg-vx-surface-elevated px-3 py-2 text-xs text-vx-text"
            />
          </label>
          <label className="space-y-1">
            <span className="font-mono text-[10px] uppercase text-vx-muted">Lead Time (days)</span>
            <input
              type="number"
              min={0}
              value={leadTimeDays}
              onChange={(e) => setLeadTimeDays(e.target.value)}
              className="w-full border border-vx-input-border bg-vx-surface-elevated px-3 py-2 font-mono text-xs text-vx-text"
            />
          </label>
        </div>
        <label className="block space-y-1">
          <span className="font-mono text-[10px] uppercase text-vx-muted">Notes</span>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full border border-vx-input-border bg-vx-surface-elevated px-3 py-2 text-xs text-vx-text"
          />
        </label>
        <div className="flex justify-end gap-2 pt-2 border-t border-vx-divider">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 border border-vx-input-border font-mono text-xs uppercase text-vx-muted"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 bg-vx-accent text-vx-accent-ink font-mono text-xs uppercase font-bold disabled:opacity-50"
          >
            {saving ? "Saving…" : "Save Supplier"}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

export function CreatePurchaseOrderModal({
  items,
  suppliers,
  currencySymbol,
  onClose,
  onCreated,
}: {
  items: InventoryItem[];
  suppliers: InventorySupplier[];
  currencySymbol: string;
  onClose: () => void;
  onCreated: (message: string) => void;
}) {
  const [supplierId, setSupplierId] = useState("");
  const [expectedDate, setExpectedDate] = useState("");
  const [notes, setNotes] = useState("");
  const [lines, setLines] = useState<Array<{ itemId: string; expectedQty: string; cost: string }>>([
    { itemId: items[0]?.id ?? "", expectedQty: "50", cost: "" },
  ]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function updateLine(idx: number, patch: Partial<(typeof lines)[number]>) {
    setLines((prev) => prev.map((l, i) => (i === idx ? { ...l, ...patch } : l)));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const payloadLines = lines
        .filter((l) => l.itemId && Number(l.expectedQty) > 0)
        .map((l) => ({
          itemId: l.itemId,
          expectedQty: Number(l.expectedQty),
          unitCostMinor:
            l.cost.trim() === "" ? null : Math.max(0, Math.round(Number(l.cost) * 100)),
        }));
      if (payloadLines.length === 0) {
        setError("Add at least one line item with positive quantity.");
        setSaving(false);
        return;
      }
      const res = await fetch("/api/admin/inventory/purchases", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          supplierId: supplierId || null,
          expectedDate: expectedDate || null,
          notes,
          lines: payloadLines,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.ok) {
        setError(json?.error || "Could not create purchase order.");
      } else {
        onCreated(`Purchase order ${json.data.purchaseOrder.reference} created.`);
      }
    } catch {
      setError("Network error while creating purchase order.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <ModalShell
      title="Create Purchase Order"
      subtitle="Track expected stock deliveries before receiving"
      onClose={onClose}
      wide
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="p-2.5 border border-red-500/60 text-xs text-red-700 dark:text-red-300">
            {error}
          </div>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="space-y-1">
            <span className="font-mono text-[10px] uppercase text-vx-muted">Supplier</span>
            <select
              value={supplierId}
              onChange={(e) => setSupplierId(e.target.value)}
              className="w-full border border-vx-input-border bg-vx-surface-elevated px-3 py-2 text-xs text-vx-text"
            >
              <option value="">Direct Purchase</option>
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1">
            <span className="font-mono text-[10px] uppercase text-vx-muted">Expected Date</span>
            <input
              type="date"
              value={expectedDate}
              onChange={(e) => setExpectedDate(e.target.value)}
              className="w-full border border-vx-input-border bg-vx-surface-elevated px-3 py-2 font-mono text-xs text-vx-text"
            />
          </label>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] uppercase text-vx-muted">Line Items</span>
            <button
              type="button"
              onClick={() =>
                setLines((prev) => [
                  ...prev,
                  { itemId: items[0]?.id ?? "", expectedQty: "25", cost: "" },
                ])
              }
              className="inline-flex items-center gap-1 px-2.5 py-1 border border-vx-input-border font-mono text-[10px] uppercase text-vx-heading"
            >
              <Plus className="w-3 h-3" /> Add Line
            </button>
          </div>
          {lines.map((line, idx) => (
            <div key={idx} className="grid grid-cols-12 gap-2 items-center">
              <select
                value={line.itemId}
                onChange={(e) => updateLine(idx, { itemId: e.target.value })}
                className="col-span-6 border border-vx-input-border bg-vx-surface-elevated px-2.5 py-2 text-xs text-vx-text"
              >
                {items.map((it) => (
                  <option key={it.id} value={it.id}>
                    {it.sku} — {it.name}
                  </option>
                ))}
              </select>
              <input
                type="number"
                min={1}
                step="any"
                placeholder="Qty"
                value={line.expectedQty}
                onChange={(e) => updateLine(idx, { expectedQty: e.target.value })}
                className="col-span-2 border border-vx-input-border bg-vx-surface-elevated px-2 py-2 font-mono text-xs text-vx-text"
              />
              <input
                type="number"
                min={0}
                step="0.01"
                placeholder={`Cost ${currencySymbol}`}
                value={line.cost}
                onChange={(e) => updateLine(idx, { cost: e.target.value })}
                className="col-span-3 border border-vx-input-border bg-vx-surface-elevated px-2 py-2 font-mono text-xs text-vx-text"
              />
              <button
                type="button"
                disabled={lines.length <= 1}
                onClick={() => setLines((prev) => prev.filter((_, i) => i !== idx))}
                aria-label="Remove PO line"
                className="col-span-1 flex justify-center p-1.5 text-vx-muted hover:text-red-600 disabled:opacity-30"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>

        <label className="block space-y-1">
          <span className="font-mono text-[10px] uppercase text-vx-muted">Notes</span>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full border border-vx-input-border bg-vx-surface-elevated px-3 py-2 text-xs text-vx-text"
          />
        </label>

        <div className="flex justify-end gap-2 pt-2 border-t border-vx-divider">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 border border-vx-input-border font-mono text-xs uppercase text-vx-muted"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 bg-vx-accent text-vx-accent-ink font-mono text-xs uppercase font-bold disabled:opacity-50"
          >
            {saving ? "Creating…" : "Create PO"}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

export function ReceiveDeliveryModal({
  po,
  onClose,
  onReceived,
}: {
  po: PurchaseOrder;
  onClose: () => void;
  onReceived: (message: string) => void;
}) {
  const [receipts, setReceipts] = useState(() =>
    po.lines.map((l) => ({
      itemId: l.itemId,
      receivedQty: String(Math.max(0, l.expectedQty - l.receivedQty - l.damagedQty)),
      damagedQty: "0",
    }))
  );
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const payload = receipts.map((r) => ({
        itemId: r.itemId,
        receivedQty: Math.max(0, Number(r.receivedQty) || 0),
        damagedQty: Math.max(0, Number(r.damagedQty) || 0),
      }));
      const res = await fetch("/api/admin/inventory/purchases", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          purchaseOrderId: po.id,
          receipts: payload,
          notes,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.ok) {
        setError(json?.error || "Could not record delivery.");
      } else {
        onReceived(`Delivery recorded for ${po.reference} (${json.data.purchaseOrder.status}).`);
      }
    } catch {
      setError("Network error while recording delivery.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <ModalShell
      title={`Receive Delivery — ${po.reference}`}
      subtitle={`Supplier: ${po.supplierName} · Supports partial deliveries & damaged counts`}
      onClose={onClose}
      wide
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="p-2.5 border border-red-500/60 text-xs text-red-700 dark:text-red-300">
            {error}
          </div>
        )}
        <div className="overflow-x-auto border border-vx-divider">
          <table className="w-full text-left text-xs">
            <thead className="bg-vx-surface-elevated border-b border-vx-divider font-mono uppercase text-[10px] text-vx-muted">
              <tr>
                <th className="px-3 py-2">SKU / Item</th>
                <th className="px-3 py-2">Ordered</th>
                <th className="px-3 py-2">Already Rcvd</th>
                <th className="px-3 py-2">Good Now</th>
                <th className="px-3 py-2">Damaged Now</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-vx-divider">
              {po.lines.map((line, idx) => (
                <tr key={line.itemId}>
                  <td className="px-3 py-2">
                    <div className="font-mono font-semibold text-vx-heading">{line.sku}</div>
                    <div className="text-[11px] text-vx-muted">{line.itemName}</div>
                  </td>
                  <td className="px-3 py-2 font-mono">
                    {line.expectedQty} {line.unit}
                  </td>
                  <td className="px-3 py-2 font-mono text-vx-muted">
                    {line.receivedQty} (+{line.damagedQty} dmg)
                  </td>
                  <td className="px-3 py-2">
                    <input
                      type="number"
                      min={0}
                      step="any"
                      value={receipts[idx]?.receivedQty ?? "0"}
                      onChange={(e) =>
                        setReceipts((prev) =>
                          prev.map((r, i) =>
                            i === idx ? { ...r, receivedQty: e.target.value } : r
                          )
                        )
                      }
                      className="w-24 border border-vx-input-border bg-vx-surface-elevated px-2 py-1 font-mono text-xs text-vx-text"
                    />
                  </td>
                  <td className="px-3 py-2">
                    <input
                      type="number"
                      min={0}
                      step="any"
                      value={receipts[idx]?.damagedQty ?? "0"}
                      onChange={(e) =>
                        setReceipts((prev) =>
                          prev.map((r, i) =>
                            i === idx ? { ...r, damagedQty: e.target.value } : r
                          )
                        )
                      }
                      className="w-24 border border-vx-input-border bg-vx-surface-elevated px-2 py-1 font-mono text-xs text-vx-text"
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <label className="block space-y-1">
          <span className="font-mono text-[10px] uppercase text-vx-muted">Receiving Notes</span>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Courier reference, carton condition, missing items..."
            className="w-full border border-vx-input-border bg-vx-surface-elevated px-3 py-2 text-xs text-vx-text"
          />
        </label>

        <div className="flex justify-end gap-2 pt-2 border-t border-vx-divider">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 border border-vx-input-border font-mono text-xs uppercase text-vx-muted"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-vx-accent text-vx-accent-ink font-mono text-xs uppercase font-bold disabled:opacity-50"
          >
            <PackageCheck className="w-3.5 h-3.5" />
            {saving ? "Receiving…" : "Confirm Receipt"}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}
