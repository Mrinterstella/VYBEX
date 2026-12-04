"use client";

import { useCallback, useEffect, useState } from "react";
import { ENQUIRY_STATUSES } from "@/lib/constants";

interface Enquiry {
  id: string;
  type: string;
  name: string;
  email: string;
  phone: string;
  companyName: string;
  estimatedQty: number | null;
  message: string;
  status: string;
  adminNotes: string;
  createdAt: string;
}

export default function AdminEnquiriesPage() {
  const [enquiries, setEnquiries] = useState<Enquiry[]>([]);
  const [loading, setLoading] = useState(true);
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [selected, setSelected] = useState<Enquiry | null>(null);
  const [adminNotes, setAdminNotes] = useState("");
  const [newStatus, setNewStatus] = useState<string>("NEW");
  const [saving, setSaving] = useState(false);

  const fetchEnquiries = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (typeFilter !== "ALL") params.set("type", typeFilter);
      if (statusFilter !== "ALL") params.set("status", statusFilter);
      const res = await fetch(`/api/admin/enquiries?${params.toString()}`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (res.ok && json.ok && json.data) {
        setEnquiries(json.data.enquiries ?? []);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [typeFilter, statusFilter]);

  useEffect(() => {
    fetchEnquiries();
  }, [fetchEnquiries]);

  function openEnquiry(e: Enquiry) {
    setSelected(e);
    setAdminNotes(e.adminNotes ?? "");
    setNewStatus(e.status);
  }

  async function handleSave() {
    if (!selected) return;
    setSaving(true);
    try {
      const res = await fetch("/api/admin/enquiries", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          enquiryId: selected.id,
          status: newStatus,
          adminNotes,
        }),
      });
      const json = await res.json();
      if (res.ok && json.ok) {
        setSelected(null);
        await fetchEnquiries();
      }
    } catch {
      // ignore
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="p-6 sm:p-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold">Customer &amp; Bulk Enquiries</h1>
          <p className="font-mono text-xs text-zinc-400 mt-1">
            {enquiries.length} enquiry record(s)
          </p>
        </div>
        <div className="flex gap-2">
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="bg-obsidian border border-border-dark text-off-white px-3 py-2 text-xs font-mono"
          >
            <option value="ALL">All Types</option>
            <option value="CONTACT">Contact</option>
            <option value="BULK">Bulk</option>
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="bg-obsidian border border-border-dark text-off-white px-3 py-2 text-xs font-mono"
          >
            <option value="ALL">All Statuses</option>
            {ENQUIRY_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
      </div>

      {selected && (
        <div
          className="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-4"
          onClick={() => setSelected(null)}
        >
          <div
            className="bg-obsidian border border-border-dark p-6 max-w-lg w-full max-h-[85vh] overflow-y-auto space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between">
              <div>
                <span className="font-mono text-[10px] px-2 py-0.5 bg-acid-lime text-obsidian uppercase font-bold">
                  {selected.type}
                </span>
                <p className="font-display font-bold text-lg mt-1">{selected.name}</p>
                <p className="font-mono text-xs text-zinc-400">
                  {selected.email} · {selected.phone}
                </p>
                {selected.companyName && (
                  <p className="font-mono text-xs text-zinc-300 mt-0.5">
                    Company: {selected.companyName}
                    {selected.estimatedQty ? ` · Est. Qty: ${selected.estimatedQty}` : ""}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="text-zinc-400 hover:text-off-white text-xl"
              >
                ×
              </button>
            </div>

            <div className="bg-charcoal border border-border-dark p-3 text-xs text-zinc-200 whitespace-pre-line">
              {selected.message}
            </div>

            <div>
              <label className="block font-mono text-[11px] uppercase text-zinc-400 mb-1">
                Status
              </label>
              <select
                value={newStatus}
                onChange={(e) => setNewStatus(e.target.value)}
                className="w-full bg-charcoal border border-border-dark text-off-white px-3 py-2 text-sm"
              >
                {ENQUIRY_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-mono text-[11px] uppercase text-zinc-400 mb-1">
                Admin Notes / Quote Reference
              </label>
              <textarea
                rows={3}
                value={adminNotes}
                onChange={(e) => setAdminNotes(e.target.value)}
                className="w-full bg-charcoal border border-border-dark text-off-white px-3 py-2 text-sm resize-none"
              />
            </div>

            <button
              type="button"
              disabled={saving}
              onClick={handleSave}
              className="bg-acid-lime text-obsidian font-mono font-bold px-5 py-2.5 text-xs uppercase tracking-wider hover:bg-acid-lime-dark disabled:opacity-50"
            >
              {saving ? "Saving…" : "Save Enquiry"}
            </button>
          </div>
        </div>
      )}

      <div className="bg-obsidian border border-border-dark overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border-dark text-zinc-400 font-mono text-[11px] uppercase tracking-wider">
              <th className="text-left px-4 py-3">Contact</th>
              <th className="text-left px-4 py-3">Type / Qty</th>
              <th className="text-left px-4 py-3">Message</th>
              <th className="text-left px-4 py-3">Status</th>
              <th className="text-left px-4 py-3">Date</th>
              <th className="px-4 py-3"></th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={6} className="text-center py-12 text-zinc-500 font-mono text-xs">
                  Loading enquiries…
                </td>
              </tr>
            ) : enquiries.length === 0 ? (
              <tr>
                <td colSpan={6} className="text-center py-12 text-zinc-500 font-mono text-xs">
                  No enquiries found.
                </td>
              </tr>
            ) : (
              enquiries.map((e) => (
                <tr
                  key={e.id}
                  className="border-b border-border-dark/60 hover:bg-charcoal transition-colors"
                >
                  <td className="px-4 py-3">
                    <div className="font-medium">{e.name}</div>
                    <div className="font-mono text-xs text-zinc-400">
                      {e.email} · {e.phone}
                    </div>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs">
                    <span className="px-2 py-0.5 bg-charcoal border border-border-dark">
                      {e.type}
                    </span>
                    {e.estimatedQty && (
                      <span className="ml-2 text-zinc-400">{e.estimatedQty} pcs</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs text-zinc-300 max-w-xs truncate">
                    {e.message}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-acid-lime">{e.status}</td>
                  <td className="px-4 py-3 font-mono text-xs text-zinc-400">
                    {new Date(e.createdAt).toLocaleDateString("en-IN")}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => openEnquiry(e)}
                      className="font-mono text-xs text-acid-lime hover:underline"
                    >
                      Open →
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
