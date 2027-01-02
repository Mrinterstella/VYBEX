"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ORDER_STATUSES, ORDER_STATUS_META, type OrderStatus } from "@/lib/constants";
import { formatMoney } from "@/lib/pricing";

interface OrderItemSummary {
  id: string;
  quantity: number;
  hasCustomFront: boolean;
  hasCustomBack: boolean;
}

interface OrderRow {
  id: string;
  reference: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  city: string;
  status: string;
  paymentStatus: string;
  totalMinor: number;
  currencyCode: string;
  createdAt: string;
  items: OrderItemSummary[];
}

export default function AdminOrdersPage() {
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [currencySymbol, setCurrencySymbol] = useState("₹");
  const [currencyCode, setCurrencyCode] = useState("INR");
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [customOnly, setCustomOnly] = useState(false);

  const fetchOrders = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set("q", search.trim());
      if (statusFilter !== "ALL") params.set("status", statusFilter);
      if (customOnly) params.set("customOnly", "1");

      const res = await fetch(`/api/admin/orders?${params.toString()}`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (res.ok && json.ok && json.data) {
        setOrders(json.data.orders ?? []);
        setCurrencySymbol(json.data.currencySymbol ?? "₹");
        setCurrencyCode(json.data.currencyCode ?? "INR");
      }
    } catch {
      // ignore transient errors
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, customOnly]);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  return (
    <div className="p-6 sm:p-8 space-y-6 text-vx-text">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-vx-divider pb-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-vx-heading">
            Orders
          </h1>
          <p className="font-mono text-xs text-vx-muted mt-1">
            {loading ? "Loading…" : `${orders.length} order(s) matching filters`}
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <input
          type="search"
          placeholder="Search ref, customer, phone, email, city…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="bg-vx-surface border border-vx-input-border text-vx-text px-3 py-2 text-sm placeholder:text-vx-muted/60 focus:outline-none focus:border-vx-accent w-72"
        />
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="bg-vx-surface border border-vx-input-border text-vx-text px-3 py-2 text-sm focus:outline-none focus:border-vx-accent"
        >
          <option value="ALL">All Statuses</option>
          {ORDER_STATUSES.map((s) => (
            <option key={s} value={s}>
              {ORDER_STATUS_META[s].label}
            </option>
          ))}
        </select>
        <label className="flex items-center gap-2 text-xs font-mono text-vx-text cursor-pointer">
          <input
            type="checkbox"
            checked={customOnly}
            onChange={(e) => setCustomOnly(e.target.checked)}
            className="accent-vx-accent"
          />
          Custom print items only
        </label>
      </div>

      {/* Orders Table */}
      <div className="bg-vx-surface border border-vx-divider overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-vx-surface-elevated">
            <tr className="border-b border-vx-divider text-vx-muted font-mono text-[11px] uppercase tracking-wider">
              <th className="text-left px-4 py-3">Reference</th>
              <th className="text-left px-4 py-3">Customer</th>
              <th className="text-left px-4 py-3">Status</th>
              <th className="text-left px-4 py-3">Payment</th>
              <th className="text-left px-4 py-3">Units</th>
              <th className="text-left px-4 py-3">Total</th>
              <th className="text-left px-4 py-3">Date</th>
              <th className="px-4 py-3"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-vx-divider">
            {loading ? (
              <tr>
                <td colSpan={8} className="text-center py-12 text-vx-muted font-mono text-xs">
                  Loading orders…
                </td>
              </tr>
            ) : orders.length === 0 ? (
              <tr>
                <td colSpan={8} className="text-center py-12 text-vx-muted font-mono text-xs">
                  No orders found.
                </td>
              </tr>
            ) : (
              orders.map((order) => {
                const units = order.items.reduce((sum, i) => sum + i.quantity, 0);
                const meta = ORDER_STATUS_META[order.status as OrderStatus];
                return (
                  <tr
                    key={order.id}
                    className="hover:bg-vx-surface-elevated/60 transition-colors"
                  >
                    <td className="px-4 py-3.5 font-mono text-vx-heading font-bold">
                      {order.reference}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="font-medium text-vx-text">{order.customerName}</div>
                      <div className="text-xs text-vx-muted font-mono">
                        {order.customerPhone} · {order.city}
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`inline-block px-2 py-0.5 border font-mono text-[11px] uppercase ${
                          meta?.badgeClass ?? "bg-vx-surface-elevated text-vx-text border-vx-divider"
                        }`}
                      >
                        {meta?.label ?? order.status}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs text-vx-muted">
                      {order.paymentStatus}
                    </td>
                    <td className="px-4 py-3.5 font-mono text-vx-text tabular-nums">{units}</td>
                    <td className="px-4 py-3.5 font-mono text-vx-heading tabular-nums">
                      {formatMoney(order.totalMinor, currencySymbol, currencyCode)}
                    </td>
                    <td className="px-4 py-3.5 text-vx-muted font-mono text-xs tabular-nums">
                      {new Date(order.createdAt).toLocaleDateString("en-IN")}
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <Link
                        href={`/admin/orders/${order.id}`}
                        className="font-mono text-xs text-vx-accent font-bold hover:underline"
                      >
                        Manage →
                      </Link>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
