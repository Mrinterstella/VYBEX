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
}: {
  modeTitle: "MY CLOSET" | "MY DESIGNS";
}) {
  const { refreshCart } = useCart();
  const { triggerPutInBag, isAnimating } = usePutInBag();

  const [items, setItems] = useState<SavedDesignItem[]>([]);
  const [customer, setCustomer] = useState<CustomerProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState<CategoryFilter>("ALL");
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
  const [inspectMode, setInspectMode] = useState<"realistic" | "hologram">("realistic");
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
    void loadCloset();
  }, [loadCloset]);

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
          const res = await fetch("/api/cart", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              productId: targetProd.id,
              variantId: variant.id,
              quantity: 1,
              customConfig: item.customConfig,
            }),
          });
          const j = await res.json();
          if (!res.ok || !j.ok) {
            setErrorMsg(j.error || "Could not add to bag.");
            return false;
          }
          await refreshCart();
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
    <div className="min-h-screen bg-[#FAF6F0] text-[#2A190E]">
      {/* Warm Wooden Wardrobe Header Shelf */}
      <div className="bg-gradient-to-r from-[#311E12] via-[#4A2E1B] to-[#311E12] text-[#FAF6F0] border-b border-[#6C4B32]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div>
            <div className="inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.22em] text-[#D4B483] mb-1">
              <FolderHeart className="w-3.5 h-3.5" />
              Personal Boutique Archive
            </div>
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight">
              {modeTitle}
            </h1>
            <p className="text-xs sm:text-sm text-[#E5D5BE] mt-1 max-w-xl">
              Manage every customized garment, restore prior snapshots, compare builds in 360° 3D, or fold directly into your shopping bag.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {customer ? (
              <div className="flex items-center gap-3 px-4 py-2.5 rounded-xl bg-[#24150C]/70 border border-[#6C4B32]">
                <div className="text-right">
                  <div className="text-xs font-bold text-[#FAF6F0]">{customer.name}</div>
                  <div className="text-[10px] font-mono text-[#D4B483]">{customer.email}</div>
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#5E3E26] hover:bg-[#7A5233] text-[10px] font-mono uppercase"
                >
                  <LogOut className="w-3 h-3" /> Sign Out
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setShowAuthCard((s) => !s)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#D4B483] text-[#2A190E] text-xs font-bold uppercase tracking-wider hover:bg-[#E3C9A1]"
              >
                <LogIn className="w-4 h-4" />
                Sign In / Create Account
              </button>
            )}

            <Link
              href="/customizer"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#FAF6F0] text-[#2A190E] text-xs font-bold uppercase tracking-wider hover:bg-white"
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
            className="bg-white border border-[#CBB89E] rounded-2xl p-6 shadow-xl space-y-4"
          >
            <div className="flex items-center justify-between border-b border-[#EFE5D5] pb-3">
              <div>
                <h2 className="font-display text-xl font-bold text-[#2A190E]">
                  {authMode === "login"
                    ? "Sign In to Your Personal Closet"
                    : "Create Your VYBEX Closet Account"}
                </h2>
                <p className="text-xs text-[#6B4A33] mt-0.5">
                  Any guest designs currently saved in your browser session will merge automatically.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAuthCard(false)}
                className="p-1.5 text-[#6B4A33] hover:text-[#2A190E]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setAuthMode("login")}
                className={`flex-1 py-2 rounded-lg text-xs font-bold uppercase ${
                  authMode === "login"
                    ? "bg-[#2A190E] text-[#FAF6F0]"
                    : "bg-[#EFE5D5] text-[#2A190E]"
                }`}
              >
                Existing Account
              </button>
              <button
                type="button"
                onClick={() => setAuthMode("register")}
                className={`flex-1 py-2 rounded-lg text-xs font-bold uppercase ${
                  authMode === "register"
                    ? "bg-[#2A190E] text-[#FAF6F0]"
                    : "bg-[#EFE5D5] text-[#2A190E]"
                }`}
              >
                New Registration
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {authMode === "register" && (
                <div className="sm:col-span-2">
                  <label className="block font-mono text-[10px] uppercase text-[#6B4A33] mb-1">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={authName}
                    onChange={(e) => setAuthName(e.target.value)}
                    placeholder="Alex Mercer"
                    className="w-full border border-[#CBB89E] rounded-lg px-3 py-2 text-sm"
                  />
                </div>
              )}
              <div>
                <label className="block font-mono text-[10px] uppercase text-[#6B4A33] mb-1">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  value={authEmail}
                  onChange={(e) => setAuthEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full border border-[#CBB89E] rounded-lg px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block font-mono text-[10px] uppercase text-[#6B4A33] mb-1">
                  Password (min 6 chars)
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={authPassword}
                  onChange={(e) => setAuthPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full border border-[#CBB89E] rounded-lg px-3 py-2 text-sm"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={authBusy}
              className="w-full py-3 rounded-xl bg-[#2A190E] text-[#FAF6F0] font-mono text-xs uppercase tracking-wider font-bold hover:bg-[#4A2E1B] inline-flex items-center justify-center gap-2 disabled:opacity-50"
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
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white border border-[#DFD2C0] rounded-2xl p-4">
          <div className="flex flex-wrap gap-1.5">
            {filterTabs.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setCategory(t.id)}
                className={`px-3 py-1.5 rounded-lg font-mono text-[11px] uppercase tracking-wider transition-colors ${
                  category === t.id
                    ? "bg-[#2A190E] text-[#FAF6F0] font-bold"
                    : "bg-[#F5EFE6] text-[#5E4534] hover:bg-[#EAE0D0]"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#8C6D53] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="Search saved…"
                className="pl-8 pr-3 py-1.5 rounded-lg border border-[#D4C2A9] bg-[#FAF6F0] text-xs"
              />
            </div>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as "recent" | "name")}
              className="py-1.5 px-2.5 rounded-lg border border-[#D4C2A9] bg-[#FAF6F0] font-mono text-[11px]"
            >
              <option value="recent">Sort: Recent</option>
              <option value="name">Sort: A–Z</option>
            </select>

            {compareIds.length === 2 && (
              <Link
                href={`/compare?left=${encodeURIComponent(compareIds[0])}&right=${encodeURIComponent(compareIds[1])}`}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-700 text-white font-mono text-[11px] uppercase font-bold hover:bg-emerald-800"
              >
                <GitCompare className="w-3.5 h-3.5" /> Compare 2 in 3D
              </Link>
            )}
          </div>
        </div>

        {loading ? (
          <div className="py-20 text-center font-mono text-xs uppercase text-[#6B4A33]">
            Loading your wooden wardrobe shelf…
          </div>
        ) : items.length === 0 ? (
          <div className="bg-white border border-[#DFD2C0] rounded-3xl p-12 text-center space-y-4">
            <div className="font-display text-2xl font-bold text-[#2A190E]">
              Your Closet Shelf Is Ready
            </div>
            <p className="text-sm text-[#6B4A33] max-w-md mx-auto">
              Start crafting a custom Pure Black or Pure White garment in the 3D Studio — every edit automatically saves right here.
            </p>
            <div className="flex flex-wrap justify-center gap-3 pt-2">
              <Link
                href="/customizer"
                className="px-6 py-3 rounded-xl bg-[#2A190E] text-[#FAF6F0] font-mono text-xs uppercase tracking-wider font-bold"
              >
                Create Custom T-Shirt
              </Link>
              <Link
                href="/shop"
                className="px-6 py-3 rounded-xl border border-[#2A190E] text-[#2A190E] font-mono text-xs uppercase tracking-wider"
              >
                Browse Wardrobe
              </Link>
            </div>
          </div>
        ) : (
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
                  className="bg-white border border-[#DFD2C0] rounded-2xl overflow-hidden shadow-sm hover:shadow-xl transition-shadow flex flex-col"
                >
                  {/* Visual Preview Stage */}
                  <div className="relative h-64 bg-gradient-to-b from-[#F5ECDF] to-[#E8D8C3] border-b border-[#DFD2C0] p-4">
                    <div className="flex items-center justify-between absolute top-3 inset-x-3 z-10">
                      <span className="px-2 py-0.5 rounded bg-[#2A190E] text-[#FAF6F0] font-mono text-[9px] uppercase">
                        {item.category} · v{item.activeVersionNum}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => toggleComparePick(item.id)}
                          className={`px-2 py-0.5 rounded font-mono text-[9px] uppercase border ${
                            isPickedCompare
                              ? "bg-emerald-700 text-white border-emerald-700"
                              : "bg-white/90 text-[#2A190E] border-[#CBB89E]"
                          }`}
                        >
                          {isPickedCompare ? "Compare ✓" : "Compare"}
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleFavorite(item)}
                          aria-label="Favourite design"
                          className="p-1.5 rounded-full bg-white/90 border border-[#CBB89E]"
                        >
                          <Heart
                            className={`w-3.5 h-3.5 ${
                              item.isFavorite ? "fill-rose-500 text-rose-500" : "text-[#5E4534]"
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
                            className="flex-1 border border-[#2A190E] rounded px-2 py-1 text-sm font-bold"
                            autoFocus
                          />
                          <button
                            type="button"
                            onClick={() => handleRenameSubmit(item.id)}
                            className="px-2.5 py-1 bg-[#2A190E] text-white text-xs rounded"
                          >
                            Save
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-start justify-between gap-2">
                          <h2 className="font-display font-bold text-lg text-[#2A190E] leading-tight">
                            {item.name}
                          </h2>
                          <button
                            type="button"
                            onClick={() => {
                              setRenamingId(item.id);
                              setRenameDraft(item.name);
                            }}
                            title="Rename"
                            className="text-[#8C6D53] hover:text-[#2A190E] p-1"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                      <div className="font-mono text-[10px] text-[#6B4A33] uppercase mt-1">
                        {isDark ? "Pure Black" : "Pure White"} · {fitCode} · Size {item.sizeCode}
                      </div>
                      <div className="font-mono text-[10px] text-[#8C6D53] mt-0.5">
                        Updated {new Date(item.lastEditedAt).toLocaleString()}
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-1.5 font-mono text-[10px] uppercase">
                      <Link
                        href={`/customizer?savedId=${encodeURIComponent(item.id)}`}
                        className="py-2 rounded-lg bg-[#2A190E] text-[#FAF6F0] font-bold text-center hover:bg-[#4A2E1B]"
                      >
                        Edit
                      </Link>
                      <button
                        type="button"
                        onClick={() => {
                          setInspectItem(item);
                          setInspectAngle("front");
                          setInspectMode("realistic");
                        }}
                        className="py-2 rounded-lg border border-[#CBB89E] bg-[#FAF6F0] hover:border-[#2A190E] inline-flex items-center justify-center gap-1"
                      >
                        <Eye className="w-3 h-3" /> 360°
                      </button>
                      <button
                        type="button"
                        disabled={isAnimating}
                        onClick={() => handleAddSavedToBag(item)}
                        className="py-2 rounded-lg bg-[#D4B483] text-[#2A190E] font-bold hover:bg-[#E1C69A] inline-flex items-center justify-center gap-1"
                      >
                        <ShoppingBag className="w-3 h-3" /> Bag
                      </button>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-[#EFE5D5] font-mono text-[10px]">
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedHistoryId(historyOpen ? null : item.id)
                        }
                        className="inline-flex items-center gap-1 text-[#5E4534] hover:text-[#2A190E]"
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
                            item.shareEnabled ? "text-emerald-700 font-bold" : "text-[#5E4534]"
                          }`}
                        >
                          <Share2 className="w-3.5 h-3.5" />
                          {item.shareEnabled ? "Shared" : "Share"}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDuplicate(item.id)}
                          title="Duplicate"
                          className="text-[#5E4534] hover:text-[#2A190E]"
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
                      <div className="bg-[#FAF6F0] border border-[#DFD2C0] rounded-xl p-2.5 space-y-2">
                        <div className="font-mono text-[9px] uppercase text-[#6B4A33] font-bold">
                          Version Snapshots
                        </div>
                        <div className="space-y-1.5 max-h-40 overflow-y-auto">
                          {(item.versions || []).map((ver) => (
                            <div
                              key={ver.id}
                              className="bg-white border border-[#E5DACB] rounded-lg px-2.5 py-1.5 text-[10px] space-y-1"
                            >
                              <div className="flex items-center justify-between">
                                <span className="font-bold text-[#2A190E]">
                                  v{ver.versionNumber}: {ver.label}
                                </span>
                                <span className="font-mono text-[9px] text-[#8C6D53]">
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
                                  className="text-[#5E4534] hover:underline"
                                >
                                  Rename
                                </button>
                                <Link
                                  href={`/compare?left=${encodeURIComponent(item.id)}&right=${encodeURIComponent(item.id)}&rightVersion=${encodeURIComponent(ver.id)}`}
                                  className="text-[#5E4534] hover:underline"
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
          className="fixed inset-0 z-50 bg-[#1B1009]/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setInspectItem(null)}
        >
          <div
            className="bg-[#FAF6F0] border border-[#6C4B32] rounded-3xl max-w-2xl w-full p-6 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#DFD2C0] pb-3">
              <div>
                <h3 className="font-display text-xl font-bold text-[#2A190E]">
                  {inspectItem.name} — 360° 3D Inspection
                </h3>
                <p className="font-mono text-[10px] uppercase text-[#6B4A33]">
                  Drag garment freely to verify front, sleeves &amp; back
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInspectItem(null)}
                className="p-2 rounded-lg border border-[#CBB89E] bg-white hover:bg-[#EFE5D5]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] uppercase">
              <div className="flex gap-1">
                {(
                  [
                    ["front", "Front"],
                    ["right", "R Sleeve"],
                    ["back", "Back"],
                    ["left", "L Sleeve"],
                  ] as const
                ).map(([ang, lbl]) => (
                  <button
                    key={ang}
                    type="button"
                    onClick={() => setInspectAngle(ang)}
                    className={`px-2.5 py-1.5 rounded-lg border ${
                      inspectAngle === ang
                        ? "bg-[#2A190E] text-[#FAF6F0] border-[#2A190E]"
                        : "bg-white text-[#2A190E] border-[#CBB89E]"
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() =>
                  setInspectMode((m) => (m === "realistic" ? "hologram" : "realistic"))
                }
                className="px-3 py-1.5 rounded-lg border border-[#2A190E] bg-white"
              >
                Mode: {inspectMode}
              </button>
            </div>

            <div
              className={`h-[360px] rounded-2xl border ${
                inspectMode === "hologram"
                  ? "bg-charcoal border-emerald-500/50"
                  : "bg-gradient-to-b from-[#FAF5EC] to-[#EADCC7] border-[#D4C2A9]"
              }`}
            >
              <Continuous3DStudioStage
                isDark={String(inspectItem.colorCode).toLowerCase().includes("b")}
                fitCode={
                  String(inspectItem.fitCode).toLowerCase().includes("over")
                    ? "oversized"
                    : "regular"
                }
                visualMode={inspectMode}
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
                className="px-5 py-2.5 rounded-xl bg-[#2A190E] text-[#FAF6F0] font-mono text-xs uppercase font-bold"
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
