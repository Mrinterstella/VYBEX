"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import {
  ORDER_STATUSES,
  ORDER_STATUS_META,
  PAYMENT_STATUSES,
  type OrderStatus,
} from "@/lib/constants";
import { formatMoney } from "@/lib/pricing";

interface ProductionJobRow {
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
  rightsVerified: boolean;
  productionFilePath: string | null;
  artworkUploadId: string | null;
}

interface OrderItemRow {
  id: string;
  productName: string;
  sku: string;
  colorName: string;
  fitName: string;
  sizeCode: string;
  quantity: number;
  unitPriceMinor: number;
  lineTotalMinor: number;
  hasCustomFront: boolean;
  hasCustomBack: boolean;
  rightsDeclared: boolean;
  frontPreviewPath: string | null;
  backPreviewPath: string | null;
  productionJobs: ProductionJobRow[];
}

interface OrderDetail {
  id: string;
  reference: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  shippingAddress: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  customerNotes: string;
  subtotalMinor: number;
  shippingMinor: number;
  totalMinor: number;
  currencyCode: string;
  status: string;
  paymentStatus: string;
  whatsappUrl: string;
  adminNotes: string;
  createdAt: string;
  items: OrderItemRow[];
  statusHistory: Array<{
    id: string;
    status: string;
    note: string;
    changedBy: string;
    createdAt: string;
  }>;
}

export default function AdminOrderDetailPage() {
  const params = useParams();
  const orderId = params.id as string;

  const [order, setOrder] = useState<OrderDetail | null>(null);
  const [currencySymbol, setCurrencySymbol] = useState("₹");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [status, setStatus] = useState("");
  const [paymentStatus, setPaymentStatus] = useState("");
  const [subtotalMajor, setSubtotalMajor] = useState("");
  const [shippingMajor, setShippingMajor] = useState("");
  const [adminNotes, setAdminNotes] = useState("");
  const [statusNote, setStatusNote] = useState("");

  const fetchOrder = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/orders/${orderId}`, { cache: "no-store" });
      const json = await res.json();
      if (res.ok && json.ok && json.data?.order) {
        const o: OrderDetail = json.data.order;
        setOrder(o);
        setCurrencySymbol(json.data.currencySymbol ?? "₹");
        setStatus(o.status);
        setPaymentStatus(o.paymentStatus);
        setSubtotalMajor((o.subtotalMinor / 100).toFixed(2));
        setShippingMajor((o.shippingMinor / 100).toFixed(2));
        setAdminNotes(o.adminNotes ?? "");
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [orderId]);

  useEffect(() => {
    if (orderId) fetchOrder();
  }, [orderId, fetchOrder]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!order) return;
    setSaving(true);
    setFeedback(null);
    try {
      const subMinor = Math.round(parseFloat(subtotalMajor || "0") * 100);
      const shipMinor = Math.round(parseFloat(shippingMajor || "0") * 100);
      const res = await fetch(`/api/admin/orders/${orderId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status,
          paymentStatus,
          subtotalMinor: Number.isFinite(subMinor) ? subMinor : order.subtotalMinor,
          shippingMinor: Number.isFinite(shipMinor) ? shipMinor : order.shippingMinor,
          adminNotes,
          statusNote: statusNote.trim() || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json.error || "Update failed");
      }
      setStatusNote("");
      setFeedback("Order updated.");
      await fetchOrder();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : "Failed to save changes.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="p-8 font-mono text-xs text-vx-muted">Loading order details…</div>
    );
  }

  if (!order) {
    return (
      <div className="p-8 space-y-3 text-vx-text">
        <p className="text-red-700 dark:text-red-400 text-sm">Order not found.</p>
        <Link href="/admin/orders" className="font-mono text-xs text-vx-accent underline">
          ← Back to Orders
        </Link>
      </div>
    );
  }

  const meta = ORDER_STATUS_META[order.status as OrderStatus];

  return (
    <div className="p-6 sm:p-8 space-y-6 max-w-6xl text-vx-text">
      <div>
        <Link href="/admin/orders" className="font-mono text-xs text-vx-muted hover:text-vx-heading">
          ← Orders
        </Link>
        <div className="flex flex-wrap items-center gap-3 mt-2">
          <h1 className="font-mono text-2xl font-bold text-vx-heading">{order.reference}</h1>
          <span
            className={`px-2.5 py-0.5 border font-mono text-xs uppercase ${
              meta?.badgeClass ?? "bg-vx-surface-elevated text-vx-text border-vx-divider"
            }`}
          >
            {meta?.label ?? order.status}
          </span>
          <span className="px-2 py-0.5 border border-vx-divider font-mono text-xs text-vx-muted">
            {order.paymentStatus}
          </span>
          <Link
            href={`/admin/production/${order.id}`}
            className="px-2.5 py-0.5 border border-vx-accent font-mono text-xs text-vx-accent font-bold hover:bg-vx-accent hover:text-vx-accent-ink transition-colors"
          >
            Production Workflow →
          </Link>
        </div>
        <p className="font-mono text-xs text-vx-muted mt-1">
          Submitted {new Date(order.createdAt).toLocaleString("en-IN")}
        </p>
      </div>

      {/* Customer + Order Summary */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-vx-surface border border-vx-divider p-5 space-y-3">
          <h2 className="font-mono text-xs uppercase tracking-wider text-vx-muted">
            Customer &amp; Delivery
          </h2>
          <div className="text-sm space-y-1">
            <p className="font-semibold text-vx-heading">{order.customerName}</p>
            <p className="font-mono text-xs text-vx-text">{order.customerPhone}</p>
            {order.customerEmail && (
              <p className="font-mono text-xs text-vx-muted">{order.customerEmail}</p>
            )}
            <p className="text-xs text-vx-text pt-2">
              {order.shippingAddress}, {order.city}, {order.state} {order.postalCode},{" "}
              {order.country}
            </p>
          </div>
          {order.customerNotes && (
            <div className="pt-2 border-t border-vx-divider">
              <p className="font-mono text-[10px] uppercase text-vx-muted">Customer Notes</p>
              <p className="text-xs text-vx-text mt-1">{order.customerNotes}</p>
            </div>
          )}
          {order.whatsappUrl && (
            <div className="pt-2">
              <a
                href={order.whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-block px-3 py-1.5 bg-emerald-700 text-white font-mono text-xs uppercase tracking-wider hover:bg-emerald-800"
              >
                Open WhatsApp Enquiry Thread →
              </a>
            </div>
          )}
        </div>

        <div className="bg-vx-surface border border-vx-divider p-5 space-y-3">
          <h2 className="font-mono text-xs uppercase tracking-wider text-vx-muted">
            Line Items ({order.items.length})
          </h2>
          <div className="space-y-3">
            {order.items.map((item) => (
              <div
                key={item.id}
                className="border border-vx-divider bg-vx-surface-elevated p-3 text-xs space-y-1.5"
              >
                <div className="flex justify-between font-semibold text-vx-heading">
                  <span>
                    {item.quantity}× {item.productName} ({item.colorName} · {item.fitName} ·{" "}
                    {item.sizeCode})
                  </span>
                  <span className="font-mono tabular-nums">
                    {formatMoney(item.lineTotalMinor, currencySymbol, order.currencyCode)}
                  </span>
                </div>
                <div className="font-mono text-[11px] text-vx-muted">
                  SKU: {item.sku} · Rights: {item.rightsDeclared ? "Confirmed" : "N/A"}
                </div>
                {item.productionJobs.length > 0 && (
                  <div className="pt-2 space-y-1.5 border-t border-vx-divider">
                    {item.productionJobs.map((job) => (
                      <div
                        key={job.id}
                        className="flex flex-wrap items-center justify-between gap-2 bg-vx-surface px-2.5 py-2 border border-vx-divider"
                      >
                        <div className="font-mono text-[11px] tabular-nums">
                          <span className="text-vx-accent font-bold">{job.side}</span> ·{" "}
                          {job.physicalWidthCm.toFixed(1)}×{job.physicalHeightCm.toFixed(1)} cm ·{" "}
                          {Math.round(job.effectiveDpi)} DPI ({job.qcStatus})
                        </div>
                        <div className="flex items-center gap-3 font-mono text-[11px]">
                          {job.artworkUploadId && (
                            <a
                              href={`/api/admin/files/upload/${job.artworkUploadId}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-vx-text hover:text-vx-accent underline"
                            >
                              Original
                            </a>
                          )}
                          {job.productionFilePath && (
                            <a
                              href={`/api/admin/files/production/${job.id}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-vx-accent font-bold hover:underline"
                            >
                              Download DTF PNG
                            </a>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
          <div className="border-t border-vx-divider pt-3 flex justify-between font-mono text-sm font-bold text-vx-heading tabular-nums">
            <span>Total</span>
            <span className="text-vx-accent">
              {formatMoney(order.totalMinor, currencySymbol, order.currencyCode)}
            </span>
          </div>
        </div>
      </div>

      {/* Update Form */}
      <form
        onSubmit={handleSave}
        className="bg-vx-surface border border-vx-divider p-5 space-y-4"
      >
        <h2 className="font-mono text-xs uppercase tracking-wider text-vx-muted">
          Update Order Status &amp; Confirmed Pricing
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block font-mono text-[11px] uppercase text-vx-muted mb-1">
              Order Status
            </label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="w-full bg-vx-surface-elevated border border-vx-input-border text-vx-text px-3 py-2 text-sm"
            >
              {ORDER_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {ORDER_STATUS_META[s].label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-mono text-[11px] uppercase text-vx-muted mb-1">
              Payment Status
            </label>
            <select
              value={paymentStatus}
              onChange={(e) => setPaymentStatus(e.target.value)}
              className="w-full bg-vx-surface-elevated border border-vx-input-border text-vx-text px-3 py-2 text-sm"
            >
              {PAYMENT_STATUSES.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-mono text-[11px] uppercase text-vx-muted mb-1">
              Confirmed Subtotal ({currencySymbol})
            </label>
            <input
              type="number"
              step="0.01"
              min="0"
              value={subtotalMajor}
              onChange={(e) => setSubtotalMajor(e.target.value)}
              className="w-full bg-vx-surface-elevated border border-vx-input-border text-vx-text px-3 py-2 text-sm font-mono tabular-nums"
            />
          </div>
          <div>
            <label className="block font-mono text-[11px] uppercase text-vx-muted mb-1">
              Shipping ({currencySymbol})
            </label>
            <input
              type="number"
              step="0.01"
              min="0"
              value={shippingMajor}
              onChange={(e) => setShippingMajor(e.target.value)}
              className="w-full bg-vx-surface-elevated border border-vx-input-border text-vx-text px-3 py-2 text-sm font-mono tabular-nums"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block font-mono text-[11px] uppercase text-vx-muted mb-1">
              Status Transition Note (Visible on Order Timeline)
            </label>
            <input
              type="text"
              value={statusNote}
              onChange={(e) => setStatusNote(e.target.value)}
              placeholder="e.g. Artwork confirmed via WhatsApp, queued on roll #4"
              className="w-full bg-vx-surface-elevated border border-vx-input-border text-vx-text px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block font-mono text-[11px] uppercase text-vx-muted mb-1">
              Internal Admin Notes
            </label>
            <input
              type="text"
              value={adminNotes}
              onChange={(e) => setAdminNotes(e.target.value)}
              placeholder="Internal notes"
              className="w-full bg-vx-surface-elevated border border-vx-input-border text-vx-text px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="flex items-center gap-4">
          <button
            type="submit"
            disabled={saving}
            className="bg-vx-accent text-vx-accent-ink font-mono font-bold px-6 py-2.5 text-xs uppercase tracking-wider hover:opacity-95 disabled:opacity-50"
          >
            {saving ? "Saving…" : "Save Order Changes"}
          </button>
          {feedback && (
            <span className="font-mono text-xs text-vx-accent font-bold">{feedback}</span>
          )}
        </div>
      </form>

      {/* Status History */}
      <div className="bg-vx-surface border border-vx-divider p-5 space-y-3">
        <h2 className="font-mono text-xs uppercase tracking-wider text-vx-muted">
          Status Timeline
        </h2>
        <div className="space-y-2">
          {order.statusHistory.map((h) => (
            <div key={h.id} className="flex items-start gap-3 text-xs border-b border-vx-divider pb-2 last:border-0">
              <span className="font-mono font-bold text-vx-accent w-28 shrink-0">
                {h.status}
              </span>
              <div className="flex-1">
                <p className="text-vx-text">{h.note}</p>
                <p className="font-mono text-[11px] text-vx-muted">
                  {h.changedBy} · {new Date(h.createdAt).toLocaleString("en-IN")}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
