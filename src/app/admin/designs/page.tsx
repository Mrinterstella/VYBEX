"use client";

import { useCallback, useEffect, useRef, useState } from "react";

interface DesignAsset {
  id: string;
  slug: string;
  title: string;
  category: string;
  description: string;
  filePath: string;
  defaultWidthCm: number;
  defaultHeightCm: number;
  recommendedOn: string;
  tags: string;
  active: boolean;
  featured: boolean;
}

interface AdminSavedDesignRow {
  id: string;
  name: string;
  category: string;
  colorCode: string;
  fitCode: string;
  sizeCode: string;
  shareToken: string;
  shareEnabled: boolean;
  activeVersionNum: number;
  lastEditedAt: string;
  customer: { id: string; name: string; email: string } | null;
  _count: { versions: number };
}

export default function AdminDesignsPage() {
  const [viewTab, setViewTab] = useState<"library" | "customerSaved">("library");
  const [designs, setDesigns] = useState<DesignAsset[]>([]);
  const [savedDesigns, setSavedDesigns] = useState<AdminSavedDesignRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("Typography");
  const [tags, setTags] = useState("");
  const [defaultWidthCm, setDefaultWidthCm] = useState("24");
  const [defaultHeightCm, setDefaultHeightCm] = useState("24");
  const [recommendedOn, setRecommendedOn] = useState<"both" | "black" | "white">("both");
  const [message, setMessage] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const fetchDesigns = useCallback(async () => {
    setLoading(true);
    try {
      const [libRes, savedRes] = await Promise.all([
        fetch("/api/admin/designs", { cache: "no-store" }),
        fetch("/api/admin/designs/saved", { cache: "no-store" }),
      ]);
      const libJson = await libRes.json();
      if (libRes.ok && libJson.ok && libJson.data) {
        setDesigns(libJson.data.designs ?? []);
      }
      const savedJson = await savedRes.json();
      if (savedRes.ok && savedJson.ok && savedJson.data) {
        setSavedDesigns(savedJson.data.savedDesigns ?? []);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  async function toggleSavedShare(row: AdminSavedDesignRow) {
    const res = await fetch("/api/admin/designs/saved", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: row.id, shareEnabled: !row.shareEnabled }),
    });
    if (res.ok) await fetchDesigns();
  }

  async function deleteSavedDesign(id: string) {
    if (!window.confirm("Remove this customer saved design record?")) return;
    const res = await fetch(`/api/admin/designs/saved?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (res.ok) await fetchDesigns();
  }

  useEffect(() => {
    fetchDesigns();
  }, [fetchDesigns]);

  async function handleUpload(e: React.FormEvent) {
    e.preventDefault();
    const file = fileRef.current?.files?.[0];
    if (!file || title.trim().length < 2) {
      setUploadError("Design title (min 2 chars) and artwork file are required.");
      return;
    }
    setUploadError("");
    setUploading(true);
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("title", title.trim());
      form.append("category", category.trim() || "Typography");
      form.append("tags", tags.trim());
      form.append("defaultWidthCm", defaultWidthCm);
      form.append("defaultHeightCm", defaultHeightCm);
      form.append("recommendedOn", recommendedOn);

      const res = await fetch("/api/admin/designs", { method: "POST", body: form });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json.error || "Upload failed");
      }
      setMessage("Design added to library ✓");
      setTitle("");
      setTags("");
      if (fileRef.current) fileRef.current.value = "";
      await fetchDesigns();
      setTimeout(() => setMessage(""), 3000);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  }

  async function toggleActive(design: DesignAsset) {
    try {
      await fetch("/api/admin/designs", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: design.id, active: !design.active }),
      });
      await fetchDesigns();
    } catch {
      // ignore
    }
  }

  return (
    <div className="p-6 sm:p-8 space-y-6 text-vx-text">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-vx-divider pb-4">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-vx-heading">
            Designs &amp; Customer Closets
          </h1>
          <div className="flex border border-vx-divider font-mono text-xs uppercase">
            <button
              type="button"
              onClick={() => setViewTab("library")}
              className={`px-3 py-1.5 transition-colors ${
                viewTab === "library"
                  ? "bg-vx-accent text-vx-accent-ink font-bold"
                  : "bg-vx-surface text-vx-muted hover:text-vx-text"
              }`}
            >
              Studio Library ({designs.length})
            </button>
            <button
              type="button"
              onClick={() => setViewTab("customerSaved")}
              className={`px-3 py-1.5 transition-colors ${
                viewTab === "customerSaved"
                  ? "bg-vx-accent text-vx-accent-ink font-bold"
                  : "bg-vx-surface text-vx-muted hover:text-vx-text"
              }`}
            >
              Customer Saved ({savedDesigns.length})
            </button>
          </div>
        </div>
        {message && (
          <span className="font-mono text-xs text-vx-accent font-bold">{message}</span>
        )}
      </div>

      {viewTab === "customerSaved" ? (
        <div className="bg-vx-surface border border-vx-divider overflow-x-auto">
          <table className="w-full text-left font-mono text-xs">
            <thead className="bg-vx-surface-elevated border-b border-vx-divider text-vx-muted uppercase text-[10px]">
              <tr>
                <th className="p-3">Design Name</th>
                <th className="p-3">Owner</th>
                <th className="p-3">Spec</th>
                <th className="p-3">Status</th>
                <th className="p-3">Versions</th>
                <th className="p-3">Share Link</th>
                <th className="p-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-vx-divider">
              {savedDesigns.map((row) => (
                <tr key={row.id} className="hover:bg-vx-surface-elevated/50">
                  <td className="p-3 font-bold text-vx-heading">{row.name}</td>
                  <td className="p-3 text-vx-text">
                    {row.customer ? `${row.customer.name} (${row.customer.email})` : "Guest Session"}
                  </td>
                  <td className="p-3 text-vx-muted">
                    {row.colorCode} · {row.fitCode} · {row.sizeCode}
                  </td>
                  <td className="p-3 text-vx-accent font-bold">{row.category}</td>
                  <td className="p-3 tabular-nums">
                    v{row.activeVersionNum} ({row._count.versions} total)
                  </td>
                  <td className="p-3">
                    {row.shareEnabled ? (
                      <a
                        href={`/share/${row.shareToken}`}
                        target="_blank"
                        rel="noreferrer"
                        className="underline text-emerald-700 dark:text-emerald-400"
                      >
                        Public (/share/{row.shareToken.slice(0, 6)}…)
                      </a>
                    ) : (
                      <span className="text-vx-muted">Private</span>
                    )}
                  </td>
                  <td className="p-3 text-right space-x-3">
                    <button
                      type="button"
                      onClick={() => toggleSavedShare(row)}
                      className="underline text-vx-text hover:text-vx-accent"
                    >
                      {row.shareEnabled ? "Revoke Share" : "Allow Share"}
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteSavedDesign(row.id)}
                      className="underline text-red-700 dark:text-red-400 hover:opacity-80"
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
              {savedDesigns.length === 0 && (
                <tr>
                  <td colSpan={7} className="p-6 text-center text-vx-muted">
                    No customer designs saved yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      ) : (
      <>

      {/* Upload Form */}
      <form
        onSubmit={handleUpload}
        className="bg-vx-surface border border-vx-divider p-5 space-y-4"
      >
        <h2 className="font-mono text-xs uppercase tracking-wider text-vx-muted">
          Upload New Studio Graphic
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div>
            <label className="block font-mono text-vx-muted mb-1">Design Title *</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. VYBEX Cyber Seal"
              className="w-full bg-vx-surface-elevated border border-vx-input-border text-vx-text px-3 py-2 focus:outline-none focus:border-vx-accent"
            />
          </div>
          <div>
            <label className="block font-mono text-vx-muted mb-1">Category</label>
            <input
              type="text"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="Typography, Geometric, Emblem"
              className="w-full bg-vx-surface-elevated border border-vx-input-border text-vx-text px-3 py-2 focus:outline-none focus:border-vx-accent"
            />
          </div>
          <div>
            <label className="block font-mono text-vx-muted mb-1">
              Tags (comma-separated)
            </label>
            <input
              type="text"
              value={tags}
              onChange={(e) => setTags(e.target.value)}
              placeholder="streetwear, back-print"
              className="w-full bg-vx-surface-elevated border border-vx-input-border text-vx-text px-3 py-2 focus:outline-none focus:border-vx-accent"
            />
          </div>
          <div>
            <label className="block font-mono text-vx-muted mb-1">Default Width (cm)</label>
            <input
              type="number"
              step="0.5"
              value={defaultWidthCm}
              onChange={(e) => setDefaultWidthCm(e.target.value)}
              className="w-full bg-vx-surface-elevated border border-vx-input-border text-vx-text px-3 py-2 font-mono tabular-nums focus:outline-none focus:border-vx-accent"
            />
          </div>
          <div>
            <label className="block font-mono text-vx-muted mb-1">Default Height (cm)</label>
            <input
              type="number"
              step="0.5"
              value={defaultHeightCm}
              onChange={(e) => setDefaultHeightCm(e.target.value)}
              className="w-full bg-vx-surface-elevated border border-vx-input-border text-vx-text px-3 py-2 font-mono tabular-nums focus:outline-none focus:border-vx-accent"
            />
          </div>
          <div>
            <label className="block font-mono text-vx-muted mb-1">Best Garment Contrast</label>
            <select
              value={recommendedOn}
              onChange={(e) =>
                setRecommendedOn(e.target.value as "both" | "black" | "white")
              }
              className="w-full bg-vx-surface-elevated border border-vx-input-border text-vx-text px-3 py-2 focus:outline-none focus:border-vx-accent"
            >
              <option value="both">Both Black &amp; White</option>
              <option value="black">Black Tee</option>
              <option value="white">White Tee</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block font-mono text-xs text-vx-muted mb-1">
            Artwork File (SVG, PNG, WebP, or JPEG) *
          </label>
          <input
            ref={fileRef}
            type="file"
            accept=".svg,.png,.webp,.jpg,.jpeg"
            className="text-xs text-vx-text file:mr-3 file:py-1.5 file:px-3 file:border file:border-vx-input-border file:bg-vx-surface-elevated file:text-vx-heading"
          />
        </div>

        {uploadError && <p className="text-xs text-red-700 dark:text-red-400">{uploadError}</p>}

        <button
          type="submit"
          disabled={uploading}
          className="bg-vx-accent text-vx-accent-ink font-mono font-bold px-5 py-2 text-xs uppercase tracking-wider hover:opacity-95 disabled:opacity-50"
        >
          {uploading ? "Uploading…" : "Upload Design"}
        </button>
      </form>

      {/* Grid */}
      {loading ? (
        <div className="font-mono text-xs text-vx-muted">Loading designs…</div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-4">
          {designs.map((design) => (
            <div
              key={design.id}
              className={`bg-vx-surface border p-3 flex flex-col justify-between gap-2 ${
                design.active ? "border-vx-divider" : "border-red-600/50 opacity-60"
              }`}
            >
              <div>
                <div className="aspect-square bg-[#181512] flex items-center justify-center p-3 mb-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={design.filePath}
                    alt={design.title}
                    className="w-full h-full object-contain"
                  />
                </div>
                <p className="font-display font-bold text-sm text-vx-heading truncate">
                  {design.title}
                </p>
                <p className="font-mono text-[10px] text-vx-muted truncate tabular-nums">
                  {design.category} · {design.defaultWidthCm}×{design.defaultHeightCm} cm
                </p>
              </div>
              <button
                type="button"
                onClick={() => toggleActive(design)}
                className="font-mono text-[11px] text-left text-vx-text hover:text-vx-accent underline"
              >
                {design.active ? "Archive" : "Restore"}
              </button>
            </div>
          ))}
        </div>
      )}
      </>
      )}
    </div>
  );
}
