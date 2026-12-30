"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowUpDown,
  Boxes,
  CheckSquare,
  Download,
  History,
  LayoutDashboard,
  PackagePlus,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Truck,
} from "lucide-react";
import {
  INVENTORY_CATEGORIES,
  INVENTORY_CATEGORY_LABELS,
  STOCK_MOVEMENT_LABELS,
  STOCK_MOVEMENT_TYPES,
  STOCK_STATUSES,
  type InventoryItem,
  type InventoryOverviewMetrics,
  type InventorySupplier,
  type PurchaseOrder,
  type ReorderSuggestion,
  type StockMovementRecord,
  type StockStatus,
} from "@/lib/inventory";
import { formatMoney } from "@/lib/pricing";
import {
  CreateItemModal,
  CreatePurchaseOrderModal,
  ItemDetailDrawer,
  ReceiveDeliveryModal,
  StockOperationModal,
  SupplierModal,
} from "@/components/admin/inventory/InventoryModals";

type TabId = "overview" | "catalogue" | "movements" | "receiving" | "reports";

function statusBadgeClass(status: StockStatus): string {
  switch (status) {
    case "IN_STOCK":
      return "border-emerald-600/40 bg-emerald-500/15 text-emerald-800 dark:text-emerald-300";
    case "LOW_STOCK":
      return "border-amber-600/50 bg-amber-500/15 text-amber-800 dark:text-amber-300";
    case "OUT_OF_STOCK":
      return "border-red-600/50 bg-red-500/15 text-red-800 dark:text-red-300";
    default:
      return "border-vx-input-border bg-vx-surface-elevated text-vx-muted";
  }
}

export default function AdminInventoryPage() {
  const [tab, setTab] = useState<TabId>("overview");
  const [overview, setOverview] = useState<InventoryOverviewMetrics | null>(null);
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [allCatalogCount, setAllCatalogCount] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [reorderSuggestions, setReorderSuggestions] = useState<ReorderSuggestion[]>([]);
  const [suppliers, setSuppliers] = useState<InventorySupplier[]>([]);
  const [purchaseOrders, setPurchaseOrders] = useState<PurchaseOrder[]>([]);
  const [movements, setMovements] = useState<StockMovementRecord[]>([]);
  const [currencySymbol, setCurrencySymbol] = useState("₹");
  const [currencyCode, setCurrencyCode] = useState("INR");

  // Filters
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [colorFilter, setColorFilter] = useState("ALL");
  const [sizeFilter, setSizeFilter] = useState("ALL");
  const [sortBy, setSortBy] = useState("sku");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [movementTypeFilter, setMovementTypeFilter] = useState("ALL");

  // Bulk selection
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkThreshold, setBulkThreshold] = useState("20");
  const [bulkBusy, setBulkBusy] = useState(false);

  // UI state
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Modals / Drawers
  const [activeMovementItem, setActiveMovementItem] = useState<InventoryItem | null>(null);
  const [detailItemId, setDetailItemId] = useState<string | null>(null);
  const [showCreateItem, setShowCreateItem] = useState(false);
  const [showSupplierModal, setShowSupplierModal] = useState(false);
  const [showCreatePo, setShowCreatePo] = useState(false);
  const [receivingPo, setReceivingPo] = useState<PurchaseOrder | null>(null);

  const loadInventory = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({
        page: String(page),
        pageSize: "20",
        category,
        status: statusFilter,
        color: colorFilter,
        size: sizeFilter,
        sortBy,
        sortDir,
        ...(search.trim() ? { search: search.trim() } : {}),
      });
      const res = await fetch(`/api/admin/inventory?${qs.toString()}`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (!res.ok || !json?.ok) {
        setError(json?.error || "Failed to load inventory.");
      } else {
        setOverview(json.data.overview);
        setItems(json.data.items ?? []);
        setAllCatalogCount(json.data.totalFiltered ?? 0);
        setTotalPages(json.data.totalPages ?? 1);
        setReorderSuggestions(json.data.reorderSuggestions ?? []);
        setSuppliers(json.data.suppliers ?? []);
        setPurchaseOrders(json.data.purchaseOrders ?? []);
        setMovements(json.data.recentMovements ?? []);
        setCurrencySymbol(json.data.currencySymbol ?? "₹");
        setCurrencyCode(json.data.currencyCode ?? "INR");
      }
    } catch {
      setError("Network error while loading inventory.");
    } finally {
      setLoading(false);
    }
  }, [page, category, statusFilter, colorFilter, sizeFilter, sortBy, sortDir, search]);

  const loadMovements = useCallback(async () => {
    try {
      const res = await fetch(
        `/api/admin/inventory/movements?type=${encodeURIComponent(movementTypeFilter)}&limit=150`,
        { cache: "no-store" }
      );
      const json = await res.json();
      if (json?.ok) {
        setMovements(json.data.movements ?? []);
      }
    } catch {
      // Keep previous list on transient error
    }
  }, [movementTypeFilter]);

  useEffect(() => {
    loadInventory();
  }, [loadInventory]);

  useEffect(() => {
    if (tab === "movements") {
      loadMovements();
    }
  }, [tab, loadMovements]);

  function flashSuccess(msg: string) {
    setNotice(msg);
    setError(null);
    loadInventory();
    if (tab === "movements") loadMovements();
  }

  function toggleSort(column: string) {
    if (sortBy === column) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortBy(column);
      setSortDir("asc");
    }
    setPage(1);
  }

  function toggleRowSelect(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleSelectPage() {
    const pageIds = items.map((i) => i.id);
    const allSelected = pageIds.length > 0 && pageIds.every((id) => selectedIds.has(id));
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allSelected) pageIds.forEach((id) => next.delete(id));
      else pageIds.forEach((id) => next.add(id));
      return next;
    });
  }

  async function handleBulkThresholdUpdate() {
    if (selectedIds.size === 0) return;
    setBulkBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/inventory", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          itemIds: Array.from(selectedIds),
          reorderThreshold: Math.max(0, Number(bulkThreshold) || 0),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.ok) {
        setError(json?.error || "Bulk update failed.");
      } else {
        setSelectedIds(new Set());
        flashSuccess(`Updated reorder threshold for ${json.data.updatedCount} items.`);
      }
    } catch {
      setError("Network error during bulk update.");
    } finally {
      setBulkBusy(false);
    }
  }

  async function handleLoadTemplates() {
    setError(null);
    try {
      const res = await fetch("/api/admin/inventory", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "loadTemplates" }),
      });
      const json = await res.json();
      if (!res.ok || !json?.ok) {
        setError(json?.error || "Could not load studio templates.");
      } else {
        flashSuccess(
          `Loaded ${json.data.added} studio material template(s) at 0 qty (${json.data.skipped} already existed).`
        );
      }
    } catch {
      setError("Network error while loading templates.");
    }
  }

  async function handleCsvDownload(url: string, filename: string) {
    setError(null);
    try {
      const res = await fetch(url, { cache: "no-store" });
      if (!res.ok) {
        setError("Could not export CSV. Please verify your session and try again.");
        return;
      }
      const blob = await res.blob();
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = objectUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(objectUrl);
    } catch {
      setError("Network error while exporting CSV.");
    }
  }

  const tabs: Array<{ id: TabId; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: "overview", label: "Overview", icon: LayoutDashboard },
    { id: "catalogue", label: "Catalogue", icon: Boxes },
    { id: "movements", label: "Movements", icon: History },
    { id: "receiving", label: "Receiving & Suppliers", icon: Truck },
    { id: "reports", label: "Alerts & Reports", icon: AlertTriangle },
  ];

  const attentionCount = (overview?.lowStockCount ?? 0) + (overview?.outOfStockCount ?? 0);

  return (
    <div className="p-5 sm:p-6 lg:p-8 space-y-6 text-vx-text max-w-[1600px] mx-auto">
      {/* Header */}
      <header className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4 border-b border-vx-divider pb-5">
        <div>
          <div className="inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.22em] text-vx-muted">
            <Boxes className="w-3.5 h-3.5" /> Phase 07 · Stock Lifecycle &amp; Receiving
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-vx-heading mt-1">
            Inventory &amp; Stock Centre
          </h1>
          <p className="text-sm text-vx-muted mt-1 max-w-2xl">
            Live variant stock, blank garments, DTF consumables, purchase receiving, and traceable audit movements synced with orders and production.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleLoadTemplates}
            className="inline-flex items-center gap-1.5 px-3 py-2 border border-vx-input-border bg-vx-surface-elevated text-vx-heading font-mono text-[11px] uppercase tracking-wider hover:bg-vx-surface transition-colors"
          >
            <Sparkles className="w-3.5 h-3.5" /> Material Templates
          </button>
          <button
            type="button"
            onClick={() => setShowCreateItem(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-vx-accent text-vx-accent-ink font-mono text-[11px] uppercase tracking-wider font-bold hover:opacity-90 transition-opacity"
          >
            <Plus className="w-3.5 h-3.5" /> Add Item
          </button>
          <button
            type="button"
            onClick={() => loadInventory()}
            aria-label="Refresh inventory"
            className="inline-flex items-center gap-1.5 px-3 py-2 border border-vx-input-border bg-vx-surface-elevated text-vx-heading font-mono text-[11px] uppercase tracking-wider hover:bg-vx-surface transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </header>

      {/* Tabs */}
      <div
        role="tablist"
        aria-label="Inventory workspace sections"
        className="flex gap-1 border-b border-vx-divider overflow-x-auto"
      >
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              role="tab"
              type="button"
              aria-selected={active}
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-2 px-4 py-3 font-mono text-[11px] uppercase tracking-wider whitespace-nowrap border-b-2 transition-colors ${
                active
                  ? "border-vx-accent text-vx-heading font-bold bg-vx-surface-elevated"
                  : "border-transparent text-vx-muted hover:text-vx-text hover:bg-vx-surface-elevated/60"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
              {t.id === "reports" && attentionCount > 0 && (
                <span className="ml-1 px-1.5 py-0.5 text-[9px] font-bold bg-red-600 text-white">
                  {attentionCount}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Feedback Banners */}
      {error && (
        <div
          role="alert"
          className="border border-red-500/60 bg-vx-surface-elevated px-4 py-3 text-sm text-red-700 dark:text-red-300"
        >
          {error}
        </div>
      )}
      {notice && (
        <div
          role="status"
          className="border border-vx-accent bg-vx-surface-elevated px-4 py-3 text-sm font-mono text-vx-heading"
        >
          {notice}
        </div>
      )}

      {/* TAB 1: OVERVIEW */}
      {tab === "overview" && overview && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
            {[
              { label: "Total SKUs", value: overview.totalItems },
              { label: "Physical Units", value: overview.totalPhysicalUnits },
              { label: "Available", value: overview.totalAvailableUnits },
              { label: "Reserved", value: overview.totalReservedUnits },
              {
                label: "Low Stock",
                value: overview.lowStockCount,
                highlight: overview.lowStockCount > 0 ? "text-amber-700 dark:text-amber-300" : "",
              },
              {
                label: "Out of Stock",
                value: overview.outOfStockCount,
                highlight: overview.outOfStockCount > 0 ? "text-red-700 dark:text-red-300" : "",
              },
            ].map((card) => (
              <div
                key={card.label}
                className="border border-vx-divider bg-vx-surface p-4 flex flex-col justify-between"
              >
                <div className="font-mono text-[10px] uppercase tracking-wider text-vx-muted">
                  {card.label}
                </div>
                <div
                  className={`font-display text-3xl font-bold mt-2 ${
                    card.highlight || "text-vx-heading"
                  }`}
                >
                  {card.value}
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Category Breakdown */}
            <section className="lg:col-span-5 border border-vx-divider bg-vx-surface p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-vx-divider pb-2.5">
                <h2 className="font-display text-lg font-bold text-vx-heading">
                  Inventory Mix
                </h2>
                <span className="font-mono text-[10px] uppercase text-vx-muted">
                  {overview.totalDamagedUnits} damaged units tracked
                </span>
              </div>
              <div className="space-y-3">
                {INVENTORY_CATEGORIES.map((cat) => {
                  const count = overview.categoryCounts[cat] ?? 0;
                  const pct =
                    overview.totalItems > 0
                      ? Math.round((count / overview.totalItems) * 100)
                      : 0;
                  return (
                    <div key={cat} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="font-medium text-vx-text">
                          {INVENTORY_CATEGORY_LABELS[cat]}
                        </span>
                        <span className="font-mono text-vx-muted">
                          {count} SKUs ({pct}%)
                        </span>
                      </div>
                      <div className="h-2 bg-vx-surface-elevated border border-vx-divider overflow-hidden">
                        <div
                          className="h-full bg-vx-accent transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="pt-3 border-t border-vx-divider flex flex-wrap justify-between gap-2 text-xs font-mono">
                <span className="text-vx-muted">
                  Valued SKUs: {overview.valuedItemsCount} / {overview.totalItems}
                </span>
                <span className="text-vx-heading font-bold">
                  {overview.valuedItemsCount > 0
                    ? formatMoney(overview.valuationMinor, currencySymbol, currencyCode)
                    : "Add unit costs for valuation"}
                </span>
              </div>
            </section>

            {/* Attention Queue */}
            <section className="lg:col-span-7 border border-vx-divider bg-vx-surface p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-vx-divider pb-2.5">
                <h2 className="font-display text-lg font-bold text-vx-heading">
                  Items Requiring Attention
                </h2>
                <button
                  type="button"
                  onClick={() => setTab("reports")}
                  className="font-mono text-[10px] uppercase tracking-wider text-vx-heading underline"
                >
                  Open Reorder Report
                </button>
              </div>
              {reorderSuggestions.length === 0 ? (
                <div className="py-10 text-center text-sm text-vx-muted border border-dashed border-vx-divider">
                  All active items are above their configured reorder thresholds.
                </div>
              ) : (
                <ul className="divide-y divide-vx-divider">
                  {reorderSuggestions.slice(0, 6).map((s) => (
                    <li
                      key={s.itemId}
                      className="py-2.5 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-mono font-bold text-vx-heading truncate">
                          {s.sku}
                        </div>
                        <div className="text-vx-muted truncate">{s.name}</div>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <span
                          className={`px-2 py-0.5 border font-mono text-[10px] uppercase ${statusBadgeClass(
                            s.status
                          )}`}
                        >
                          {s.availableQty} / {s.reorderThreshold} {s.unit}
                        </span>
                        <button
                          type="button"
                          onClick={() => setDetailItemId(s.itemId)}
                          className="px-2.5 py-1 border border-vx-input-border bg-vx-surface-elevated font-mono text-[10px] uppercase text-vx-heading"
                        >
                          Inspect
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          {/* Recent Movements */}
          <section className="border border-vx-divider bg-vx-surface p-5 space-y-3">
            <div className="flex items-center justify-between border-b border-vx-divider pb-2.5">
              <h2 className="font-display text-lg font-bold text-vx-heading">
                Recent Stock Movements
              </h2>
              <button
                type="button"
                onClick={() => setTab("movements")}
                className="font-mono text-[10px] uppercase tracking-wider text-vx-heading underline"
              >
                Full Audit Ledger
              </button>
            </div>
            {movements.length === 0 ? (
              <div className="py-8 text-center text-sm text-vx-muted border border-dashed border-vx-divider">
                No stock movements logged yet. Record a receipt, adjustment, or order to build the audit trail.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="font-mono text-[10px] uppercase text-vx-muted border-b border-vx-divider">
                    <tr>
                      <th className="py-2 pr-3">Time</th>
                      <th className="py-2 pr-3">SKU</th>
                      <th className="py-2 pr-3">Operation</th>
                      <th className="py-2 pr-3">Change</th>
                      <th className="py-2 pr-3">Reason</th>
                      <th className="py-2">Actor</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-vx-divider">
                    {movements.slice(0, 8).map((m) => (
                      <tr key={m.id}>
                        <td className="py-2.5 pr-3 font-mono text-[11px] text-vx-muted whitespace-nowrap">
                          {new Date(m.createdAt).toLocaleString()}
                        </td>
                        <td className="py-2.5 pr-3 font-mono font-semibold text-vx-heading whitespace-nowrap">
                          {m.sku}
                        </td>
                        <td className="py-2.5 pr-3 whitespace-nowrap">
                          {STOCK_MOVEMENT_LABELS[m.type]}
                        </td>
                        <td className="py-2.5 pr-3 font-mono whitespace-nowrap">
                          {m.beforePhysical} → {m.afterPhysical}
                        </td>
                        <td className="py-2.5 pr-3 text-vx-muted max-w-xs truncate">
                          {m.reason}
                        </td>
                        <td className="py-2.5 font-mono text-[11px] text-vx-muted whitespace-nowrap">
                          {m.actorEmail}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 2: CATALOGUE */}
      {tab === "catalogue" && (
        <div className="space-y-4">
          {/* Toolbar */}
          <div className="border border-vx-divider bg-vx-surface p-4 space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
              <div className="md:col-span-4 relative">
                <Search className="w-4 h-4 text-vx-muted absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Search SKU, name, location, supplier..."
                  aria-label="Search inventory catalogue"
                  className="w-full border border-vx-input-border bg-vx-surface-elevated pl-9 pr-3 py-2 text-xs text-vx-text"
                />
              </div>
              <select
                value={category}
                onChange={(e) => {
                  setCategory(e.target.value);
                  setPage(1);
                }}
                aria-label="Filter by category"
                className="md:col-span-2 border border-vx-input-border bg-vx-surface-elevated px-2.5 py-2 text-xs text-vx-text"
              >
                <option value="ALL">All Categories</option>
                {INVENTORY_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {INVENTORY_CATEGORY_LABELS[c]}
                  </option>
                ))}
              </select>
              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
                aria-label="Filter by stock status"
                className="md:col-span-2 border border-vx-input-border bg-vx-surface-elevated px-2.5 py-2 text-xs text-vx-text"
              >
                <option value="ALL">All Statuses</option>
                {STOCK_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s.replace(/_/g, " ")}
                  </option>
                ))}
              </select>
              <select
                value={colorFilter}
                onChange={(e) => {
                  setColorFilter(e.target.value);
                  setPage(1);
                }}
                aria-label="Filter by colour"
                className="md:col-span-1 border border-vx-input-border bg-vx-surface-elevated px-2 py-2 text-xs text-vx-text"
              >
                <option value="ALL">Colour</option>
                <option value="black">Black</option>
                <option value="white">White</option>
              </select>
              <select
                value={sizeFilter}
                onChange={(e) => {
                  setSizeFilter(e.target.value);
                  setPage(1);
                }}
                aria-label="Filter by size"
                className="md:col-span-1 border border-vx-input-border bg-vx-surface-elevated px-2 py-2 text-xs text-vx-text"
              >
                <option value="ALL">Size</option>
                {["S", "M", "L", "XL", "XXL"].map((sz) => (
                  <option key={sz} value={sz}>
                    {sz}
                  </option>
                ))}
              </select>
              <a
                href={`/api/admin/inventory?format=csv&category=${encodeURIComponent(
                  category
                )}&status=${encodeURIComponent(statusFilter)}`}
                className="md:col-span-2 inline-flex items-center justify-center gap-1.5 border border-vx-input-border bg-vx-surface-elevated px-3 py-2 font-mono text-[10px] uppercase tracking-wider text-vx-heading hover:bg-vx-surface"
              >
                <Download className="w-3.5 h-3.5" /> Export CSV
              </a>
            </div>

            {selectedIds.size > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-3 border border-vx-accent bg-vx-surface-elevated px-3.5 py-2.5 text-xs">
                <span className="inline-flex items-center gap-2 font-mono text-vx-heading font-semibold">
                  <CheckSquare className="w-3.5 h-3.5" /> {selectedIds.size} selected
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex items-center gap-2 font-mono text-[11px] text-vx-muted">
                    Set reorder min:
                    <input
                      type="number"
                      min={0}
                      value={bulkThreshold}
                      onChange={(e) => setBulkThreshold(e.target.value)}
                      className="w-20 border border-vx-input-border bg-vx-surface px-2 py-1 text-vx-text"
                    />
                  </label>
                  <button
                    type="button"
                    disabled={bulkBusy}
                    onClick={handleBulkThresholdUpdate}
                    className="px-3 py-1.5 bg-vx-accent text-vx-accent-ink font-mono text-[10px] uppercase font-bold disabled:opacity-50"
                  >
                    {bulkBusy ? "Applying…" : "Apply Bulk"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedIds(new Set())}
                    className="px-2.5 py-1.5 border border-vx-input-border font-mono text-[10px] uppercase text-vx-muted"
                  >
                    Clear
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Data Table */}
          <div className="border border-vx-divider bg-vx-surface overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-vx-surface-elevated border-b border-vx-divider font-mono text-[10px] uppercase tracking-wider text-vx-muted">
                <tr>
                  <th className="px-3 py-3 w-8">
                    <input
                      type="checkbox"
                      aria-label="Select page items"
                      checked={
                        items.length > 0 && items.every((i) => selectedIds.has(i.id))
                      }
                      onChange={toggleSelectPage}
                    />
                  </th>
                  <th className="px-3 py-3">
                    <button
                      type="button"
                      onClick={() => toggleSort("sku")}
                      className="inline-flex items-center gap-1 hover:text-vx-heading"
                    >
                      SKU <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="px-3 py-3">Item / Variant</th>
                  <th className="px-3 py-3">Category</th>
                  <th className="px-3 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => toggleSort("physicalQty")}
                      className="inline-flex items-center gap-1 hover:text-vx-heading"
                    >
                      Physical <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="px-3 py-3 text-right">Reserved</th>
                  <th className="px-3 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => toggleSort("availableQty")}
                      className="inline-flex items-center gap-1 hover:text-vx-heading"
                    >
                      Available <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-3 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-vx-divider">
                {loading ? (
                  <tr>
                    <td
                      colSpan={9}
                      className="py-10 text-center font-mono text-xs uppercase text-vx-muted"
                    >
                      Loading inventory catalogue…
                    </td>
                  </tr>
                ) : items.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-10 text-center text-sm text-vx-muted">
                      No inventory items match your filters.
                    </td>
                  </tr>
                ) : (
                  items.map((item) => (
                    <tr key={item.id} className="hover:bg-vx-surface-elevated/50">
                      <td className="px-3 py-2.5">
                        <input
                          type="checkbox"
                          aria-label={`Select ${item.sku}`}
                          checked={selectedIds.has(item.id)}
                          onChange={() => toggleRowSelect(item.id)}
                        />
                      </td>
                      <td className="px-3 py-2.5 font-mono font-semibold text-vx-heading whitespace-nowrap">
                        {item.sku}
                      </td>
                      <td className="px-3 py-2.5 max-w-xs">
                        <div className="font-medium text-vx-text truncate">{item.name}</div>
                        <div className="font-mono text-[10px] text-vx-muted truncate">
                          {item.location}
                          {item.supplierName ? ` · ${item.supplierName}` : ""}
                        </div>
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap font-mono text-[11px] text-vx-muted">
                        {INVENTORY_CATEGORY_LABELS[item.category]}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono text-vx-text whitespace-nowrap">
                        {item.physicalQty} <span className="text-vx-muted">{item.unit}</span>
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono text-vx-muted whitespace-nowrap">
                        {item.reservedQty}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono font-bold text-vx-heading whitespace-nowrap">
                        {item.availableQty}
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        <span
                          className={`px-2 py-0.5 border font-mono text-[10px] uppercase ${statusBadgeClass(
                            item.status
                          )}`}
                        >
                          {item.status.replace(/_/g, " ")}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-right whitespace-nowrap space-x-1.5">
                        <button
                          type="button"
                          onClick={() => setActiveMovementItem(item)}
                          className="px-2.5 py-1 bg-vx-accent text-vx-accent-ink font-mono text-[10px] uppercase font-bold"
                        >
                          Move
                        </button>
                        <button
                          type="button"
                          onClick={() => setDetailItemId(item.id)}
                          className="px-2.5 py-1 border border-vx-input-border bg-vx-surface-elevated font-mono text-[10px] uppercase text-vx-heading"
                        >
                          Details
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-vx-muted">
            <span>
              Showing {items.length} of {allCatalogCount} matching items
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-3 py-1.5 border border-vx-input-border bg-vx-surface-elevated disabled:opacity-40"
              >
                Prev
              </button>
              <span className="text-vx-heading">
                Page {page} / {totalPages}
              </span>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="px-3 py-1.5 border border-vx-input-border bg-vx-surface-elevated disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: MOVEMENTS LEDGER */}
      {tab === "movements" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border border-vx-divider bg-vx-surface p-4">
            <div className="flex items-center gap-2">
              <label
                htmlFor="movement-filter"
                className="font-mono text-[10px] uppercase text-vx-muted"
              >
                Filter Type
              </label>
              <select
                id="movement-filter"
                value={movementTypeFilter}
                onChange={(e) => setMovementTypeFilter(e.target.value)}
                className="border border-vx-input-border bg-vx-surface-elevated px-3 py-1.5 text-xs text-vx-text"
              >
                <option value="ALL">All Movements</option>
                {STOCK_MOVEMENT_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {STOCK_MOVEMENT_LABELS[t]}
                  </option>
                ))}
              </select>
            </div>
            <a
              href={`/api/admin/inventory/movements?format=csv&type=${encodeURIComponent(
                movementTypeFilter
              )}`}
              className="inline-flex items-center gap-1.5 border border-vx-input-border bg-vx-surface-elevated px-3 py-1.5 font-mono text-[10px] uppercase tracking-wider text-vx-heading"
            >
              <Download className="w-3.5 h-3.5" /> Export Movements CSV
            </a>
          </div>

          <div className="border border-vx-divider bg-vx-surface overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-vx-surface-elevated border-b border-vx-divider font-mono text-[10px] uppercase text-vx-muted">
                <tr>
                  <th className="px-3 py-2.5">Timestamp</th>
                  <th className="px-3 py-2.5">SKU</th>
                  <th className="px-3 py-2.5">Type</th>
                  <th className="px-3 py-2.5 text-right">Qty</th>
                  <th className="px-3 py-2.5">Physical</th>
                  <th className="px-3 py-2.5">Reserved</th>
                  <th className="px-3 py-2.5">Ref / Reason</th>
                  <th className="px-3 py-2.5">Actor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-vx-divider">
                {movements.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-10 text-center text-sm text-vx-muted">
                      No movement records match this filter.
                    </td>
                  </tr>
                ) : (
                  movements.map((m) => (
                    <tr key={m.id}>
                      <td className="px-3 py-2.5 font-mono text-[11px] text-vx-muted whitespace-nowrap">
                        {new Date(m.createdAt).toLocaleString()}
                      </td>
                      <td className="px-3 py-2.5 font-mono font-semibold text-vx-heading whitespace-nowrap">
                        {m.sku}
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        {STOCK_MOVEMENT_LABELS[m.type]}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono font-bold text-vx-heading">
                        {m.quantity}
                      </td>
                      <td className="px-3 py-2.5 font-mono whitespace-nowrap">
                        {m.beforePhysical} → {m.afterPhysical}
                      </td>
                      <td className="px-3 py-2.5 font-mono text-vx-muted whitespace-nowrap">
                        {m.beforeReserved} → {m.afterReserved}
                      </td>
                      <td className="px-3 py-2.5 text-vx-muted max-w-xs truncate">
                        {m.referenceId ? (
                          <span className="font-mono text-vx-heading mr-1.5">
                            [{m.referenceId}]
                          </span>
                        ) : null}
                        {m.reason}
                      </td>
                      <td className="px-3 py-2.5 font-mono text-[11px] text-vx-muted whitespace-nowrap">
                        {m.actorEmail}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: RECEIVING & SUPPLIERS */}
      {tab === "receiving" && (
        <div className="space-y-6">
          <section className="border border-vx-divider bg-vx-surface p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-xl font-bold text-vx-heading">
                  Purchase Orders &amp; Receiving
                </h2>
                <p className="text-xs text-vx-muted">
                  Record expected deliveries, partial arrivals, and damaged-on-arrival quantities.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowCreatePo(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-vx-accent text-vx-accent-ink font-mono text-xs uppercase font-bold"
              >
                <PackagePlus className="w-3.5 h-3.5" /> New Purchase Order
              </button>
            </div>

            {purchaseOrders.length === 0 ? (
              <div className="py-10 text-center text-sm text-vx-muted border border-dashed border-vx-divider">
                No purchase orders created yet.
              </div>
            ) : (
              <div className="overflow-x-auto border border-vx-divider">
                <table className="w-full text-left text-xs">
                  <thead className="bg-vx-surface-elevated border-b border-vx-divider font-mono text-[10px] uppercase text-vx-muted">
                    <tr>
                      <th className="px-3 py-2.5">PO Reference</th>
                      <th className="px-3 py-2.5">Supplier</th>
                      <th className="px-3 py-2.5">Lines</th>
                      <th className="px-3 py-2.5">Status</th>
                      <th className="px-3 py-2.5">Expected</th>
                      <th className="px-3 py-2.5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-vx-divider">
                    {purchaseOrders.map((po) => (
                      <tr key={po.id}>
                        <td className="px-3 py-2.5 font-mono font-bold text-vx-heading">
                          {po.reference}
                        </td>
                        <td className="px-3 py-2.5">{po.supplierName}</td>
                        <td className="px-3 py-2.5 font-mono text-vx-muted">
                          {po.lines.length} SKU(s) ·{" "}
                          {po.lines.reduce((s, l) => s + l.receivedQty, 0)} /{" "}
                          {po.lines.reduce((s, l) => s + l.expectedQty, 0)} rcvd
                        </td>
                        <td className="px-3 py-2.5">
                          <span className="px-2 py-0.5 border border-vx-input-border bg-vx-surface-elevated font-mono text-[10px] uppercase text-vx-heading">
                            {po.status}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 font-mono text-vx-muted">
                          {po.expectedDate || "—"}
                        </td>
                        <td className="px-3 py-2.5 text-right">
                          {po.status === "ORDERED" || po.status === "PARTIAL" ? (
                            <button
                              type="button"
                              onClick={() => setReceivingPo(po)}
                              className="px-3 py-1 bg-vx-accent text-vx-accent-ink font-mono text-[10px] uppercase font-bold"
                            >
                              Receive
                            </button>
                          ) : (
                            <span className="font-mono text-[10px] text-vx-muted">Complete</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="border border-vx-divider bg-vx-surface p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-xl font-bold text-vx-heading">
                Supplier Directory
              </h2>
              <button
                type="button"
                onClick={() => setShowSupplierModal(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 border border-vx-input-border bg-vx-surface-elevated text-vx-heading font-mono text-xs uppercase"
              >
                <Plus className="w-3.5 h-3.5" /> Add Supplier
              </button>
            </div>
            {suppliers.length === 0 ? (
              <div className="py-8 text-center text-sm text-vx-muted border border-dashed border-vx-divider">
                No suppliers registered yet.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {suppliers.map((s) => (
                  <div
                    key={s.id}
                    className="border border-vx-divider bg-vx-surface-elevated p-4 space-y-1 text-xs"
                  >
                    <div className="font-display text-base font-bold text-vx-heading">
                      {s.name}
                    </div>
                    {s.contactPerson && <div className="text-vx-text">{s.contactPerson}</div>}
                    <div className="font-mono text-vx-muted">
                      {s.phone || s.email || "No contact details"}
                    </div>
                    {s.leadTimeDays !== null && (
                      <div className="font-mono text-[10px] uppercase text-vx-muted pt-1">
                        Lead time: {s.leadTimeDays} day(s)
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 5: ALERTS & REPORTS */}
      {tab === "reports" && overview && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="border border-vx-divider bg-vx-surface p-5 space-y-1">
              <div className="font-mono text-[10px] uppercase text-vx-muted">
                Verified Stock Valuation
              </div>
              <div className="font-display text-3xl font-bold text-vx-heading">
                {overview.valuedItemsCount > 0
                  ? formatMoney(overview.valuationMinor, currencySymbol, currencyCode)
                  : "Unconfigured"}
              </div>
              <p className="text-xs text-vx-muted">
                Computed only from {overview.valuedItemsCount} SKU(s) with recorded unit cost ({overview.unvaluedItemsCount} excluded).
              </p>
            </div>
            <div className="border border-vx-divider bg-vx-surface p-5 space-y-1">
              <div className="font-mono text-[10px] uppercase text-vx-muted">
                Total Damaged Units
              </div>
              <div className="font-display text-3xl font-bold text-vx-heading">
                {overview.totalDamagedUnits}
              </div>
              <p className="text-xs text-vx-muted">
                Segregated from sellable and available stock.
              </p>
            </div>
            <div className="border border-vx-divider bg-vx-surface p-5 space-y-2">
              <div className="font-mono text-[10px] uppercase text-vx-muted">
                CSV Exports (Phase 08 BI-Ready)
              </div>
              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={() =>
                    handleCsvDownload("/api/admin/inventory?format=csv", "vybex-inventory.csv")
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-vx-input-border bg-vx-surface-elevated font-mono text-[10px] uppercase text-vx-heading hover:bg-vx-surface transition-colors"
                >
                  <Download className="w-3 h-3" /> Stock Summary
                </button>
                <button
                  type="button"
                  onClick={() =>
                    handleCsvDownload(
                      "/api/admin/inventory?format=csv&status=LOW_STOCK",
                      "vybex-low-stock.csv"
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-vx-input-border bg-vx-surface-elevated font-mono text-[10px] uppercase text-vx-heading hover:bg-vx-surface transition-colors"
                >
                  <Download className="w-3 h-3" /> Low Stock
                </button>
                <button
                  type="button"
                  onClick={() =>
                    handleCsvDownload(
                      "/api/admin/inventory/movements?format=csv",
                      "vybex-stock-movements.csv"
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-vx-input-border bg-vx-surface-elevated font-mono text-[10px] uppercase text-vx-heading hover:bg-vx-surface transition-colors"
                >
                  <Download className="w-3 h-3" /> Movements
                </button>
              </div>
            </div>
          </div>

          <section className="border border-vx-divider bg-vx-surface p-5 space-y-3">
            <div>
              <h2 className="font-display text-xl font-bold text-vx-heading">
                Reorder Suggestions (Threshold-Based)
              </h2>
              <p className="text-xs text-vx-muted">
                Suggestions compare actual available stock against your configured minimums — not automated demand forecasting.
              </p>
            </div>

            {reorderSuggestions.length === 0 ? (
              <div className="py-10 text-center text-sm text-vx-muted border border-dashed border-vx-divider">
                No SKUs currently below reorder threshold.
              </div>
            ) : (
              <div className="overflow-x-auto border border-vx-divider">
                <table className="w-full text-left text-xs">
                  <thead className="bg-vx-surface-elevated border-b border-vx-divider font-mono text-[10px] uppercase text-vx-muted">
                    <tr>
                      <th className="px-3 py-2.5">SKU</th>
                      <th className="px-3 py-2.5">Item</th>
                      <th className="px-3 py-2.5 text-right">Available</th>
                      <th className="px-3 py-2.5 text-right">Threshold</th>
                      <th className="px-3 py-2.5 text-right">Suggested Order</th>
                      <th className="px-3 py-2.5">Est. Cost</th>
                      <th className="px-3 py-2.5">Supplier</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-vx-divider">
                    {reorderSuggestions.map((s) => (
                      <tr key={s.itemId}>
                        <td className="px-3 py-2.5 font-mono font-bold text-vx-heading">
                          {s.sku}
                        </td>
                        <td className="px-3 py-2.5">{s.name}</td>
                        <td className="px-3 py-2.5 text-right font-mono">
                          {s.availableQty} {s.unit}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono text-vx-muted">
                          {s.reorderThreshold}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono font-bold text-vx-heading">
                          {s.suggestedOrderQty} {s.unit}
                        </td>
                        <td className="px-3 py-2.5 font-mono text-vx-muted">
                          {s.estimatedCostMinor !== null
                            ? formatMoney(s.estimatedCostMinor, currencySymbol, currencyCode)
                            : "—"}
                        </td>
                        <td className="px-3 py-2.5 text-vx-muted">
                          {s.supplierName || "Unassigned"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}

      {/* Modals & Drawers */}
      {activeMovementItem && (
        <StockOperationModal
          item={activeMovementItem}
          onClose={() => setActiveMovementItem(null)}
          onSuccess={(msg) => {
            setActiveMovementItem(null);
            flashSuccess(msg);
          }}
        />
      )}

      {detailItemId && (
        <ItemDetailDrawer
          itemId={detailItemId}
          suppliers={suppliers}
          currencySymbol={currencySymbol}
          currencyCode={currencyCode}
          onClose={() => setDetailItemId(null)}
          onSaved={(msg) => {
            setDetailItemId(null);
            flashSuccess(msg);
          }}
          onOpenMovement={(it) => {
            setDetailItemId(null);
            setActiveMovementItem(it);
          }}
        />
      )}

      {showCreateItem && (
        <CreateItemModal
          suppliers={suppliers}
          currencySymbol={currencySymbol}
          onClose={() => setShowCreateItem(false)}
          onCreated={(msg) => {
            setShowCreateItem(false);
            flashSuccess(msg);
          }}
        />
      )}

      {showSupplierModal && (
        <SupplierModal
          onClose={() => setShowSupplierModal(false)}
          onSaved={(msg) => {
            setShowSupplierModal(false);
            flashSuccess(msg);
          }}
        />
      )}

      {showCreatePo && (
        <CreatePurchaseOrderModal
          items={items}
          suppliers={suppliers}
          currencySymbol={currencySymbol}
          onClose={() => setShowCreatePo(false)}
          onCreated={(msg) => {
            setShowCreatePo(false);
            flashSuccess(msg);
          }}
        />
      )}

      {receivingPo && (
        <ReceiveDeliveryModal
          po={receivingPo}
          onClose={() => setReceivingPo(null)}
          onReceived={(msg) => {
            setReceivingPo(null);
            flashSuccess(msg);
          }}
        />
      )}
    </div>
  );
}
