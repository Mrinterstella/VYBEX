"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Check,
  Copy,
  Edit3,
  Eye,
  FolderHeart,
  GitCompare,
  Heart,
  History,
  LogIn,
  LogOut,
  Plus,
  RotateCcw,
  Search,
  Share2,
  ShoppingBag,
  Trash2,
  UserPlus,
  X,
} from "lucide-react";
import { useCart } from "@/components/CartProvider";
import { usePutInBag } from "@/components/cart/PutInBagProvider";
import { RealisticTeeStudio } from "@/components/garment/RealisticTeeStudio";
import { Continuous3DStudioStage } from "@/components/three/Continuous3DStudioStage";
import type { GarmentAnglePreset } from "@/components/three/Continuous3DStudioGarment";
import { extractLayersFromConfig } from "@/lib/studio-layers";
import {
  getLikedPresets,
  getSavedPresets,
  removeLikedPreset,
  removeSavedPreset,
  subscribeClosetStore,
  type LikedClosetPreset,
  type SavedClosetPreset,
} from "@/lib/closetStore";
import type { TShirtCustomConfig } from "@/lib/types";

interface SavedVersionRow {
  id: string;
  versionNumber: number;
  label: string;
  colorCode: string;
  fitCode: string;
  sizeCode: string;
  customConfigJson: string;
  createdAt: string;
}

interface SavedDesignItem {
  id: string;
  shareToken: string;
  shareEnabled: boolean;
  name: string;
  category: "DRAFT" | "COMPLETED" | string;
  isFavorite: boolean;
  productId: string | null;
  productSlug: string;
  colorCode: string;
  fitCode: string;
  sizeCode: string;
  customConfig: TShirtCustomConfig;
  activeVersionNum: number;
  lastEditedAt: string;
  versions: SavedVersionRow[];
}

interface CustomerProfile {
  id: string;
  email: string;
  name: string;
}

type CategoryFilter = "ALL" | "RECENT" | "FAVORITES" | "DRAFT" | "COMPLETED";

export function PersonalClosetWorkbench({
  modeTitle,
  initialCategory = "ALL",
  minimalHeader = false,
}: {
  modeTitle: "MY CLOSET" | "MY DESIGNS" | "My Wardrobe";
  initialCategory?: CategoryFilter;
  minimalHeader?: boolean;
}) {
  const { addToBag } = useCart();
  const { triggerPutInBag, isAnimating } = usePutInBag();

  const [items, setItems] = useState<SavedDesignItem[]>([]);
  const [savedPresets, setSavedPresets] = useState<SavedClosetPreset[]>([]);
  const [likedPresets, setLikedPresets] = useState<LikedClosetPreset[]>([]);
  const [customer, setCustomer] = useState<CustomerProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState<CategoryFilter>(initialCategory);
  const [searchText, setSearchText] = useState("");
  const [sortBy, setSortBy] = useState<"recent" | "name">("recent");
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Auth form
  const [showAuthCard, setShowAuthCard] = useState(false);
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [authName, setAuthName] = useState("");
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authBusy, setAuthBusy] = useState(false);

  // Inspection & history modals
  const [inspectItem, setInspectItem] = useState<SavedDesignItem | null>(null);
  const [inspectAngle, setInspectAngle] = useState<GarmentAnglePreset>("front");
  const [expandedHistoryId, setExpandedHistoryId] = useState<string | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState("");
  const [compareIds, setCompareIds] = useState<string[]>([]);

  const loadCloset = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        category,
        q: searchText,
        sort: sortBy,
      });
      const res = await fetch(`/api/designs/saved?${qs.toString()}`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (res.ok && json.ok && json.data) {
        setItems(json.data.items ?? []);
        setCustomer(json.data.customer ?? null);
      }
    } catch {
      setErrorMsg("Unable to refresh saved closet.");
    } finally {
      setLoading(false);
    }
  }, [category, searchText, sortBy]);

  useEffect(() => {
    setCategory(initialCategory);
  }, [initialCategory]);

  useEffect(() => {
    void loadCloset();
  }, [loadCloset]);

  useEffect(() => {
    const syncLocal = () => {
      setSavedPresets(getSavedPresets());
      setLikedPresets(getLikedPresets());
    };
    syncLocal();
    return subscribeClosetStore(syncLocal);
  }, []);

  function flashNotice(msg: string) {
    setNotice(msg);
    setTimeout(() => setNotice(null), 3500);
  }

  async function handleAuthSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setAuthBusy(true);
    try {
      const endpoint =
        authMode === "register"
          ? "/api/customer/auth/register"
          : "/api/customer/auth/login";
      const payload =
        authMode === "register"
          ? { name: authName, email: authEmail, password: authPassword }
          : { email: authEmail, password: authPassword };
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setErrorMsg(json.error || "Authentication failed.");
        return;
      }
      setShowAuthCard(false);
      setAuthPassword("");
      const migrated = json.data?.migratedDesigns || 0;
      flashNotice(
        migrated > 0
          ? `Signed in cleanly & merged ${migrated} session design(s) into your closet.`
          : "Signed in cleanly."
      );
      await loadCloset();
    } catch {
      setErrorMsg("Network error during authentication.");
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleLogout() {
    await fetch("/api/customer/auth/logout", { method: "POST" });
    setCustomer(null);
    flashNotice("Signed out.");
    await loadCloset();
  }

  async function toggleFavorite(item: SavedDesignItem) {
    const res = await fetch(`/api/designs/saved/${encodeURIComponent(item.id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isFavorite: !item.isFavorite }),
    });
    if (res.ok) {
      setItems((prev) =>
        prev.map((x) =>
          x.id === item.id ? { ...x, isFavorite: !item.isFavorite } : x
        )
      );
    }
  }

  async function handleRenameSubmit(itemId: string) {
    if (!renameDraft.trim()) {
      setRenamingId(null);
      return;
    }
    const res = await fetch(`/api/designs/saved/${encodeURIComponent(itemId)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: renameDraft.trim() }),
    });
    if (res.ok) {
      setItems((prev) =>
        prev.map((x) =>
          x.id === itemId ? { ...x, name: renameDraft.trim() } : x
        )
      );
      flashNotice("Design renamed.");
    }
    setRenamingId(null);
  }

  async function handleDuplicate(itemId: string) {
    const res = await fetch(`/api/designs/saved/${encodeURIComponent(itemId)}`, {
      method: "POST",
    });
    if (res.ok) {
      flashNotice("Design duplicated inside your closet.");
      await loadCloset();
    }
  }

  async function handleDelete(itemId: string) {
    if (!window.confirm("Remove this design permanently from My Closet?")) return;
    const res = await fetch(`/api/designs/saved/${encodeURIComponent(itemId)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setItems((prev) => prev.filter((x) => x.id !== itemId));
      setCompareIds((prev) => prev.filter((x) => x !== itemId));
      flashNotice("Design deleted.");
    }
  }

  async function handleShare(item: SavedDesignItem) {
    const res = await fetch(`/api/designs/saved/${encodeURIComponent(item.id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ shareEnabled: !item.shareEnabled }),
    });
    const json = await res.json();
    if (res.ok && json.ok && json.data?.item) {
      const updated = json.data.item as SavedDesignItem;
      setItems((prev) => prev.map((x) => (x.id === item.id ? updated : x)));
      if (updated.shareEnabled) {
        const url = `${window.location.origin}/share/${updated.shareToken}`;
        if (navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(url).catch(() => {});
        }
        flashNotice(`Public share link enabled & copied: /share/${updated.shareToken}`);
      } else {
        flashNotice("Share link set back to private.");
      }
    }
  }

  async function handleRestoreVersion(itemId: string, versionId: string) {
    const res = await fetch(`/api/designs/saved/${encodeURIComponent(itemId)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ restoreVersionId: versionId }),
    });
    if (res.ok) {
      flashNotice("Restored version snapshot cleanly.");
      await loadCloset();
    }
  }

  async function handleDeleteVersion(itemId: string, versionId: string) {
    const res = await fetch(`/api/designs/saved/${encodeURIComponent(itemId)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ deleteVersionId: versionId }),
    });
    if (res.ok) {
      flashNotice("Version snapshot removed.");
      await loadCloset();
    }
  }

  async function handleRenameVersion(itemId: string, versionId: string, currentLabel: string) {
    const nextLabel = window.prompt("Rename snapshot version:", currentLabel);
    if (!nextLabel || !nextLabel.trim()) return;
    const res = await fetch(`/api/designs/saved/${encodeURIComponent(itemId)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        renameVersionId: versionId,
        renameVersionLabel: nextLabel.trim(),
      }),
    });
    if (res.ok) {
      flashNotice("Version renamed.");
      await loadCloset();
    }
  }

  async function handleAddSavedToBag(item: SavedDesignItem) {
    setErrorMsg(null);
    try {
      const catRes = await fetch("/api/catalog", { cache: "no-store" });
      const catJson = await catRes.json();
      const prods = catJson?.data?.products || [];
      const targetProd =
        prods.find(
          (p: { id: string; slug: string }) =>
            p.id === item.productId || p.slug === item.productSlug
        ) || prods[0];
      if (!targetProd) {
        setErrorMsg("No matching catalog garment found.");
        return;
      }
      const wantDark = String(item.colorCode).toLowerCase().includes("b");
      const wantFit = String(item.fitCode).toLowerCase().includes("over")
        ? "oversized"
        : "regular";
      const variant =
        targetProd.variants.find(
          (v: {
            color: { isDark: boolean };
            fit: { code: string };
            size: { code: string };
          }) =>
            v.color.isDark === wantDark &&
            v.fit.code.toLowerCase().includes(wantFit) &&
            v.size.code.toUpperCase() === item.sizeCode.toUpperCase()
        ) || targetProd.variants[0];

      await triggerPutInBag(
        {
          productName: item.name,
          isDark: wantDark,
          fitCode: wantFit as "regular" | "oversized",
          customConfig: item.customConfig,
        },
        async () => {
          const res = await addToBag({
            productId: targetProd.id,
            productSlug: item.productSlug,
            productName: item.name,
            variantId: variant.id,
            colorCode: wantDark ? "black" : "white",
            colorName: wantDark ? "BLACK" : "WHITE",
            fitCode: wantFit,
            fitName: wantFit === "oversized" ? "Oversized" : "Regular",
            sizeCode: item.sizeCode || "M",
            quantity: 1,
            customConfig: item.customConfig,
          });
          if (!res.ok) {
            setErrorMsg(res.error || "Could not add to bag.");
            return false;
          }
          return true;
        }
      );
    } catch {
      setErrorMsg("Failed to add saved design to bag.");
    }
  }

  function toggleComparePick(id: string) {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 2) return [prev[1], id];
      return [...prev, id];
    });
  }

  const filterTabs: Array<{ id: CategoryFilter; label: string }> = [
    { id: "ALL", label: "All Designs" },
    { id: "RECENT", label: "Recently Edited" },
    { id: "FAVORITES", label: "Favourites" },
    { id: "DRAFT", label: "Drafts" },
    { id: "COMPLETED", label: "Completed Designs" },
  ];

  const inspectLayers = useMemo(
    () => (inspectItem ? extractLayersFromConfig(inspectItem.customConfig) : []),
    [inspectItem]
  );

  return (
    <div className="min-h-screen vx-bg-archive text-vx-text">
      {/* Architectural Archive Header */}
      <div className="bg-vx-surface-elevated text-vx-heading border-b border-vx-divider">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div>
            {!minimalHeader && (
              <div className="inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.22em] text-vx-muted mb-1">
                <FolderHeart className="w-3.5 h-3.5" />
                Personal Boutique Archive
              </div>
            )}
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-vx-heading">
              {modeTitle}
            </h1>
            {!minimalHeader && (
              <p className="text-xs sm:text-sm text-vx-muted mt-1 max-w-xl">
                Manage every customized garment, restore prior snapshots, compare builds in 360° 3D, or fold directly into your shopping bag.
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {customer ? (
              <div className="flex items-center gap-3 px-4 py-2.5 rounded-xl bg-vx-surface border border-vx-divider">
                <div className="text-right">
                  <div className="text-xs font-bold text-vx-heading">{customer.name}</div>
                  <div className="text-[10px] font-mono text-vx-muted">{customer.email}</div>
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-vx-divider bg-vx-surface-elevated hover:border-vx-accent text-vx-heading text-[10px] font-mono uppercase"
                >
                  <LogOut className="w-3 h-3" /> Sign Out
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setShowAuthCard((s) => !s)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-vx-input-border bg-vx-surface text-vx-heading text-xs font-bold uppercase tracking-wider hover:border-vx-accent"
              >
                <LogIn className="w-4 h-4" />
                Sign In / Create Account
              </button>
            )}

            <Link
              href="/customizer"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-vx-accent text-vx-accent-ink text-xs font-bold uppercase tracking-wider hover:opacity-95"
            >
              <Plus className="w-4 h-4" /> New 3D Tee
            </Link>
          </div>
        </div>
      </div>

      {/* Expandable Customer Auth Card */}
      {showAuthCard && !customer && (
        <div className="max-w-3xl mx-auto px-4 pt-6">
          <form
            onSubmit={handleAuthSubmit}
            className="bg-vx-surface border border-vx-divider rounded-2xl p-6 shadow-xl space-y-4"
          >
            <div className="flex items-center justify-between border-b border-vx-divider pb-3">
              <div>
                <h2 className="font-display text-xl font-bold text-vx-heading">
                  {authMode === "login"
                    ? "Sign In to Your Personal Closet"
                    : "Create Your VYBEX Closet Account"}
                </h2>
                <p className="text-xs text-vx-muted mt-0.5">
                  Any guest designs currently saved in your browser session will merge automatically.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAuthCard(false)}
                className="p-1.5 text-vx-muted hover:text-vx-heading"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setAuthMode("login")}
                className={`flex-1 py-2 rounded-lg text-xs font-bold uppercase transition-colors ${
                  authMode === "login"
                    ? "bg-vx-accent text-vx-accent-ink"
                    : "bg-vx-surface-elevated text-vx-text border border-vx-divider"
                }`}
              >
                Existing Account
              </button>
              <button
                type="button"
                onClick={() => setAuthMode("register")}
                className={`flex-1 py-2 rounded-lg text-xs font-bold uppercase transition-colors ${
                  authMode === "register"
                    ? "bg-vx-accent text-vx-accent-ink"
                    : "bg-vx-surface-elevated text-vx-text border border-vx-divider"
                }`}
              >
                New Registration
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {authMode === "register" && (
                <div className="sm:col-span-2">
                  <label className="block font-mono text-[10px] uppercase text-vx-muted mb-1">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={authName}
                    onChange={(e) => setAuthName(e.target.value)}
                    placeholder="Alex Mercer"
                    className="w-full border border-vx-input-border bg-vx-surface-elevated text-vx-text rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-vx-accent"
                  />
                </div>
              )}
              <div>
                <label className="block font-mono text-[10px] uppercase text-vx-muted mb-1">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  value={authEmail}
                  onChange={(e) => setAuthEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full border border-vx-input-border bg-vx-surface-elevated text-vx-text rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-vx-accent"
                />
              </div>
              <div>
                <label className="block font-mono text-[10px] uppercase text-vx-muted mb-1">
                  Password (min 6 chars)
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={authPassword}
                  onChange={(e) => setAuthPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full border border-vx-input-border bg-vx-surface-elevated text-vx-text rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-vx-accent"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={authBusy}
              className="w-full py-3 rounded-xl bg-vx-accent text-vx-accent-ink font-mono text-xs uppercase tracking-wider font-bold hover:opacity-95 inline-flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {authMode === "register" ? (
                <>
                  <UserPlus className="w-4 h-4" /> Create Closet Account
                </>
              ) : (
                <>
                  <LogIn className="w-4 h-4" /> Sign In &amp; Sync Designs
                </>
              )}
            </button>
          </form>
        </div>
      )}

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {notice && (
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-900 font-mono text-xs flex items-center gap-2">
            <Check className="w-4 h-4 shrink-0" />
            <span>{notice}</span>
          </div>
        )}
        {errorMsg && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-300 text-red-900 font-mono text-xs">
            {errorMsg}
          </div>
        )}

        {/* Filter Bar + Compare Action */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-vx-surface border border-vx-divider rounded-2xl p-4 shadow-editorial">
          <div className="flex flex-wrap gap-1.5">
            {filterTabs.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setCategory(t.id)}
                className={`px-3 py-1.5 rounded-lg font-mono text-[11px] uppercase tracking-wider transition-colors ${
                  category === t.id
                    ? "bg-vx-accent text-vx-accent-ink font-bold"
                    : "bg-vx-surface-elevated text-vx-text hover:border-vx-accent border border-vx-divider"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-vx-muted absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="Search saved…"
                className="pl-8 pr-3 py-1.5 rounded-lg border border-vx-input-border bg-vx-surface-elevated text-vx-text text-xs focus:outline-none focus:border-vx-accent"
              />
            </div>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as "recent" | "name")}
              className="py-1.5 px-2.5 rounded-lg border border-vx-input-border bg-vx-surface-elevated text-vx-text font-mono text-[11px]"
            >
              <option value="recent">Sort: Recent</option>
              <option value="name">Sort: A–Z</option>
            </select>

            {compareIds.length === 2 && (
              <Link
                href={`/compare?left=${encodeURIComponent(compareIds[0])}&right=${encodeURIComponent(compareIds[1])}`}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-800 text-white font-mono text-[11px] uppercase font-bold hover:bg-emerald-900"
              >
                <GitCompare className="w-3.5 h-3.5" /> Compare 2 in 3D
              </Link>
            )}
          </div>
        </div>

        {/* Local Saved Preset Designs (from Preset Designs page) */}
        {(() => {
          const query = searchText.trim().toLowerCase();
          const showLiked = category === "FAVORITES";
          const visibleSavedPresets = showLiked
            ? []
            : savedPresets.filter(
                (p) =>
                  !query ||
                  `${p.title} ${p.category}`.toLowerCase().includes(query)
              );
          const visibleLikedPresets = showLiked
            ? likedPresets.filter(
                (p) =>
                  !query ||
                  `${p.title} ${p.category}`.toLowerCase().includes(query)
              )
            : [];

          if (visibleSavedPresets.length === 0 && visibleLikedPresets.length === 0) {
            return null;
          }

          return (
            <section className="space-y-3">
              <h2 className="font-mono text-xs uppercase tracking-[0.18em] text-vx-muted font-bold">
                {showLiked ? "Hearted Presets" : "Saved Presets"}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {visibleSavedPresets.map((preset) => (
                  <article
                    key={preset.id}
                    className="bg-vx-surface border border-vx-divider rounded-2xl overflow-hidden shadow-editorial flex flex-col"
                  >
                    <div
                      className={`relative h-52 border-b flex items-center justify-center p-4 ${
                        preset.teeColor === "white"
                          ? "vx-stage-white border-[#1E3A6D]"
                          : "vx-stage-black border-[#E4E4C7]"
                      }`}
                    >
                      <div className="relative w-36 h-40 flex items-center justify-center">
                        <svg viewBox="0 0 220 240" className="w-full h-full drop-shadow-[0_10px_16px_rgba(0,0,0,0.25)]">
                          <path
                            d="M72 20 C84 35, 136 35, 148 20 L196 42 L212 96 L176 106 L168 82 L168 220 L52 220 L52 82 L44 106 L8 96 L24 42 Z"
                            fill={preset.teeColor === "white" ? "#F4F4F0" : "#151519"}
                            stroke={preset.teeColor === "white" ? "#CBD5E1" : "#34343f"}
                            strokeWidth="2.5"
                          />
                        </svg>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={preset.thumbnail}
                          alt={preset.title}
                          className="absolute top-[42%] left-1/2 -translate-x-1/2 -translate-y-1/2 w-[39%] h-[39%] object-contain pointer-events-none"
                        />
                      </div>
                    </div>
                    <div className="p-4 flex flex-col justify-between flex-1 gap-3">
                      <div>
                        <div className="font-mono text-[10px] uppercase text-vx-muted">
                          {preset.category} · {preset.teeColor.toUpperCase()} · {preset.fit}
                        </div>
                        <h3 className="font-display font-bold text-lg text-vx-heading mt-0.5">
                          {preset.title}
                        </h3>
                      </div>
                      <div className="flex items-center gap-2">
                        <Link
                          href={`/customizer?color=${encodeURIComponent(preset.teeColor)}&fit=${encodeURIComponent(preset.fit)}&design=${encodeURIComponent(preset.slug)}`}
                          className="flex-1 py-2 rounded-lg bg-vx-accent text-vx-accent-ink font-mono text-[11px] uppercase font-bold text-center hover:opacity-95"
                        >
                          Open
                        </Link>
                        <button
                          type="button"
                          onClick={() => {
                            removeSavedPreset(preset.presetId);
                            flashNotice("Removed from My Wardrobe.");
                          }}
                          aria-label={`Remove ${preset.title}`}
                          title="Remove"
                          className="p-2 rounded-lg border border-vx-divider text-red-700 hover:bg-red-50"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </article>
                ))}

                {visibleLikedPresets.map((preset) => (
                  <article
                    key={preset.presetId}
                    className="bg-vx-surface border border-vx-divider rounded-2xl overflow-hidden shadow-editorial flex flex-col"
                  >
                    <div
                      className={`relative h-52 border-b flex items-center justify-center p-4 ${
                        preset.teeColor === "white"
                          ? "vx-stage-white border-[#1E3A6D]"
                          : "vx-stage-black border-[#E4E4C7]"
                      }`}
                    >
                      <div className="relative w-36 h-40 flex items-center justify-center">
                        <svg viewBox="0 0 220 240" className="w-full h-full drop-shadow-[0_10px_16px_rgba(0,0,0,0.25)]">
                          <path
                            d="M72 20 C84 35, 136 35, 148 20 L196 42 L212 96 L176 106 L168 82 L168 220 L52 220 L52 82 L44 106 L8 96 L24 42 Z"
                            fill={preset.teeColor === "white" ? "#F4F4F0" : "#151519"}
                            stroke={preset.teeColor === "white" ? "#CBD5E1" : "#34343f"}
                            strokeWidth="2.5"
                          />
                        </svg>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={preset.thumbnail}
                          alt={preset.title}
                          className="absolute top-[42%] left-1/2 -translate-x-1/2 -translate-y-1/2 w-[39%] h-[39%] object-contain pointer-events-none"
                        />
                      </div>
                    </div>
                    <div className="p-4 flex flex-col justify-between flex-1 gap-3">
                      <div>
                        <div className="font-mono text-[10px] uppercase text-vx-muted">
                          {preset.category} · {preset.teeColor.toUpperCase()} · {preset.fit}
                        </div>
                        <h3 className="font-display font-bold text-lg text-vx-heading mt-0.5">
                          {preset.title}
                        </h3>
                      </div>
                      <div className="flex items-center gap-2">
                        <Link
                          href={`/customizer?color=${encodeURIComponent(preset.teeColor)}&fit=${encodeURIComponent(preset.fit)}&design=${encodeURIComponent(preset.slug)}`}
                          className="flex-1 py-2 rounded-lg bg-vx-accent text-vx-accent-ink font-mono text-[11px] uppercase font-bold text-center hover:opacity-95"
                        >
                          Open
                        </Link>
                        <button
                          type="button"
                          onClick={() => {
                            removeLikedPreset(preset.presetId);
                            flashNotice("Removed from liked items.");
                          }}
                          aria-label={`Unlike ${preset.title}`}
                          title="Remove heart"
                          className="p-2 rounded-lg border border-vx-divider text-rose-600 hover:bg-rose-50"
                        >
                          <Heart className="w-4 h-4 fill-rose-500" />
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          );
        })()}

        {loading ? (
          <div className="py-20 text-center font-mono text-xs uppercase text-vx-muted">
            Loading your wardrobe shelf…
          </div>
        ) : items.length === 0 &&
          ((category === "FAVORITES" ? likedPresets.length : savedPresets.length) === 0) ? (
          <div className="bg-vx-surface border border-vx-divider rounded-3xl p-12 text-center space-y-4 shadow-editorial">
            <div className="font-display text-2xl font-bold text-vx-heading">
              Your Wardrobe Is Ready
            </div>
            <p className="text-sm text-vx-muted max-w-md mx-auto">
              Start crafting a custom BLACK or WHITE garment or save a preset design — every item appears right here.
            </p>
            <div className="flex flex-wrap justify-center gap-3 pt-2">
              <Link
                href="/customizer"
                className="px-6 py-3 rounded-xl bg-vx-accent text-vx-accent-ink font-mono text-xs uppercase tracking-wider font-bold hover:opacity-95"
              >
                Create Custom T-Shirt
              </Link>
              <Link
                href="/preset-designs"
                className="px-6 py-3 rounded-xl border border-vx-input-border text-vx-heading font-mono text-xs uppercase tracking-wider hover:bg-vx-surface-elevated"
              >
                Browse Preset Designs
              </Link>
            </div>
          </div>
        ) : items.length === 0 ? null : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {items.map((item) => {
              const isDark = String(item.colorCode).toLowerCase().includes("b");
              const fitCode = String(item.fitCode).toLowerCase().includes("over")
                ? "oversized"
                : "regular";
              const isPickedCompare = compareIds.includes(item.id);
              const historyOpen = expandedHistoryId === item.id;

              return (
                <article
                  key={item.id}
                  className="bg-vx-surface border border-vx-divider rounded-2xl overflow-hidden shadow-editorial hover:shadow-xl transition-shadow flex flex-col"
                >
                  {/* Visual Preview Stage */}
                  <div
                    className={`relative h-64 border-b p-4 ${
                      isDark
                        ? "vx-stage-black border-[#E4E4C7]"
                        : "vx-stage-white border-[#1E3A6D]"
                    }`}
                  >
                    <div className="flex items-center justify-between absolute top-3 inset-x-3 z-10">
                      <span className="px-2 py-0.5 rounded bg-[#181512] text-[#FAF8F4] font-mono text-[9px] uppercase">
                        {item.category} · v{item.activeVersionNum}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => toggleComparePick(item.id)}
                          className={`px-2 py-0.5 rounded font-mono text-[9px] uppercase border ${
                            isPickedCompare
                              ? "bg-emerald-800 text-white border-emerald-800"
                              : "bg-white/95 text-[#181512] border-black/15"
                          }`}
                        >
                          {isPickedCompare ? "Compare ✓" : "Compare"}
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleFavorite(item)}
                          aria-label="Favourite design"
                          className="p-1.5 rounded-full bg-white/95 border border-black/15"
                        >
                          <Heart
                            className={`w-3.5 h-3.5 ${
                              item.isFavorite ? "fill-rose-500 text-rose-500" : "text-[#4F4652]"
                            }`}
                          />
                        </button>
                      </div>
                    </div>

                    <div className="w-full h-full">
                      <RealisticTeeStudio
                        isDark={isDark}
                        fitCode={fitCode}
                        activeSide="front"
                        visualMode="realistic"
                        frontConfig={item.customConfig.front}
                        backConfig={item.customConfig.back}
                        leftSleeveConfig={item.customConfig.leftSleeve}
                        rightSleeveConfig={item.customConfig.rightSleeve}
                      />
                    </div>
                  </div>

                  {/* Metadata & Actions */}
                  <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                    <div>
                      {renamingId === item.id ? (
                        <div className="flex gap-1.5">
                          <input
                            type="text"
                            value={renameDraft}
                            onChange={(e) => setRenameDraft(e.target.value)}
                            className="flex-1 border border-vx-input-border bg-vx-surface-elevated text-vx-text rounded px-2 py-1 text-sm font-bold"
                            autoFocus
                          />
                          <button
                            type="button"
                            onClick={() => handleRenameSubmit(item.id)}
                            className="px-2.5 py-1 bg-vx-accent text-vx-accent-ink text-xs rounded font-bold"
                          >
                            Save
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-start justify-between gap-2">
                          <h2 className="font-display font-bold text-lg text-vx-heading leading-tight">
                            {item.name}
                          </h2>
                          <button
                            type="button"
                            onClick={() => {
                              setRenamingId(item.id);
                              setRenameDraft(item.name);
                            }}
                            title="Rename"
                            className="text-vx-muted hover:text-vx-heading p-1"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                      <div className="font-mono text-[10px] text-vx-muted uppercase mt-1">
                        {isDark ? "BLACK" : "WHITE"} · {fitCode} · Size {item.sizeCode}
                      </div>
                      <div className="font-mono text-[10px] text-vx-muted/80 mt-0.5">
                        Updated {new Date(item.lastEditedAt).toLocaleString()}
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-1.5 font-mono text-[10px] uppercase">
                      <Link
                        href={`/customizer?savedId=${encodeURIComponent(item.id)}`}
                        className="py-2 rounded-lg bg-vx-surface-elevated border border-vx-divider text-vx-heading font-bold text-center hover:border-vx-accent"
                      >
                        Edit
                      </Link>
                      <button
                        type="button"
                        onClick={() => {
                          setInspectItem(item);
                          setInspectAngle("front");
                        }}
                        className="py-2 rounded-lg border border-vx-divider bg-vx-surface-elevated text-vx-text hover:border-vx-accent inline-flex items-center justify-center gap-1"
                      >
                        <Eye className="w-3 h-3" /> 360°
                      </button>
                      <button
                        type="button"
                        disabled={isAnimating}
                        onClick={() => handleAddSavedToBag(item)}
                        className="py-2 rounded-lg bg-vx-accent text-vx-accent-ink font-bold hover:opacity-95 inline-flex items-center justify-center gap-1"
                      >
                        <ShoppingBag className="w-3 h-3" /> Bag
                      </button>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-vx-divider font-mono text-[10px]">
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedHistoryId(historyOpen ? null : item.id)
                        }
                        className="inline-flex items-center gap-1 text-vx-muted hover:text-vx-heading"
                      >
                        <History className="w-3.5 h-3.5" />
                        Versions ({item.versions?.length || 1})
                      </button>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleShare(item)}
                          title={item.shareEnabled ? "Shared publicly — click to toggle" : "Create share link"}
                          className={`inline-flex items-center gap-1 ${
                            item.shareEnabled ? "text-emerald-700 font-bold" : "text-vx-muted"
                          }`}
                        >
                          <Share2 className="w-3.5 h-3.5" />
                          {item.shareEnabled ? "Shared" : "Share"}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDuplicate(item.id)}
                          title="Duplicate"
                          className="text-vx-muted hover:text-vx-heading"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(item.id)}
                          title="Delete"
                          className="text-red-700 hover:text-red-900"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {item.shareEnabled && (
                      <div className="bg-emerald-50 border border-emerald-200 rounded-lg px-2.5 py-1.5 text-[10px] font-mono flex items-center justify-between">
                        <Link
                          href={`/share/${item.shareToken}`}
                          className="underline text-emerald-900 truncate"
                        >
                          /share/{item.shareToken}
                        </Link>
                      </div>
                    )}

                    {/* Expandable Version History Drawer */}
                    {historyOpen && (
                      <div className="bg-vx-surface-elevated border border-vx-divider rounded-xl p-2.5 space-y-2">
                        <div className="font-mono text-[9px] uppercase text-vx-muted font-bold">
                          Version Snapshots
                        </div>
                        <div className="space-y-1.5 max-h-40 overflow-y-auto">
                          {(item.versions || []).map((ver) => (
                            <div
                              key={ver.id}
                              className="bg-vx-surface border border-vx-divider rounded-lg px-2.5 py-1.5 text-[10px] space-y-1"
                            >
                              <div className="flex items-center justify-between">
                                <span className="font-bold text-vx-heading">
                                  v{ver.versionNumber}: {ver.label}
                                </span>
                                <span className="font-mono text-[9px] text-vx-muted">
                                  {ver.colorCode}
                                </span>
                              </div>
                              <div className="flex items-center gap-2 font-mono text-[9px]">
                                <button
                                  type="button"
                                  onClick={() => handleRestoreVersion(item.id, ver.id)}
                                  className="inline-flex items-center gap-0.5 text-emerald-700 hover:underline"
                                >
                                  <RotateCcw className="w-2.5 h-2.5" /> Restore
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleRenameVersion(item.id, ver.id, ver.label)
                                  }
                                  className="text-vx-muted hover:underline"
                                >
                                  Rename
                                </button>
                                <Link
                                  href={`/compare?left=${encodeURIComponent(item.id)}&right=${encodeURIComponent(item.id)}&rightVersion=${encodeURIComponent(ver.id)}`}
                                  className="text-vx-muted hover:underline"
                                >
                                  Compare
                                </Link>
                                {item.versions.length > 1 && (
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteVersion(item.id, ver.id)}
                                    className="text-red-700 hover:underline ml-auto"
                                  >
                                    Delete
                                  </button>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Centered Single-Renderer 360° 3D Inspection Modal */}
      {inspectItem && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setInspectItem(null)}
        >
          <div
            className="bg-vx-surface border border-vx-divider rounded-3xl max-w-2xl w-full p-6 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-vx-divider pb-3">
              <div>
                <h3 className="font-display text-xl font-bold text-vx-heading">
                  {inspectItem.name} — 360° 3D Inspection
                </h3>
                <p className="font-mono text-[10px] uppercase text-vx-muted">
                  Drag garment freely to verify front, sleeves &amp; back
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInspectItem(null)}
                className="p-2 rounded-lg border border-vx-divider bg-vx-surface-elevated text-vx-text hover:border-vx-accent"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] uppercase">
              <div className="flex gap-1.5">
                {(
                  [
                    ["front", "Front"],
                    ["back", "Back"],
                  ] as const
                ).map(([ang, lbl]) => (
                  <button
                    key={ang}
                    type="button"
                    onClick={() => setInspectAngle(ang)}
                    className={`px-3 py-1.5 rounded-lg border transition-colors ${
                      inspectAngle === ang
                        ? "bg-vx-accent text-vx-accent-ink border-vx-accent font-bold"
                        : "bg-vx-surface-elevated text-vx-text border-vx-divider hover:border-vx-accent"
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
              <span className="text-[10px] text-vx-muted">Matte Realistic Preview</span>
            </div>

            <div
              className={`h-[360px] rounded-2xl border overflow-hidden ${
                String(inspectItem.colorCode).toLowerCase().includes("b")
                  ? "vx-stage-black border-[#E4E4C7]"
                  : "vx-stage-white border-[#1E3A6D]"
              }`}
            >
              <Continuous3DStudioStage
                isDark={String(inspectItem.colorCode).toLowerCase().includes("b")}
                fitCode={
                  String(inspectItem.fitCode).toLowerCase().includes("over")
                    ? "oversized"
                    : "regular"
                }
                visualMode="realistic"
                targetAngle={inspectAngle}
                zoomScale={1}
                resetSignal={0}
                layers={inspectLayers}
                selectedLayerId={null}
              />
            </div>

            <div className="flex justify-end gap-2">
              <Link
                href={`/customizer?savedId=${encodeURIComponent(inspectItem.id)}`}
                className="px-5 py-2.5 rounded-xl bg-vx-accent text-vx-accent-ink font-mono text-xs uppercase font-bold hover:opacity-95"
              >
                Edit in 3D Studio
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
