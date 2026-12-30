"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Camera,
  Check,
  ExternalLink,
  LifeBuoy,
  LogOut,
  Package,
  Palette,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Star,
  Trash2,
  User,
} from "lucide-react";
import { MemberAvatar } from "@/components/customer/MemberAvatar";
import { ORDER_STATUS_META } from "@/lib/constants";
import {
  SUPPORT_STATUS_LABELS,
  SUPPORT_TOPIC_LABELS,
  type CustomerCommunicationPrefs,
  type CustomerProfileData,
  type SupportTopic,
} from "@/lib/customer-experience";

type AccountTab =
  | "overview"
  | "orders"
  | "designs"
  | "reviews"
  | "support"
  | "settings";

interface DashboardData {
  profile: CustomerProfileData;
  retention: {
    isReturningCustomer: boolean;
    totalOrders: number;
    activeOrders: number;
    deliveredOrders: number;
    confirmedPaidSpendMinor: number;
    savedDesignsCount: number;
    reviewsWrittenCount: number;
    openSupportTicketsCount: number;
  };
  currencyCode: string;
  currencySymbol: string;
  whatsappConfigured: boolean;
  orders: Array<{
    id: string;
    reference: string;
    status: string;
    paymentStatus: string;
    totalMinor: number;
    currencyCode: string;
    city: string;
    state: string;
    whatsappUrl: string;
    createdAt: string;
    verifiedPurchaseEligible: boolean;
    items: Array<{
      id: string;
      productId: string;
      productName: string;
      sku: string;
      colorCode: string;
      colorName: string;
      fitCode: string;
      fitName: string;
      sizeCode: string;
      quantity: number;
      lineTotalMinor: number;
      hasCustomFront: boolean;
      hasCustomBack: boolean;
    }>;
    latestHistory: { status: string; note: string; createdAt: string } | null;
  }>;
  savedDesigns: Array<{
    id: string;
    name: string;
    category: string;
    isFavorite: boolean;
    productSlug: string;
    colorCode: string;
    fitCode: string;
    sizeCode: string;
    shareEnabled: boolean;
    shareToken: string;
    previewFrontUrl: string | null;
    lastEditedAt: string;
  }>;
  reviews: Array<{
    id: string;
    productSlug: string;
    rating: number;
    title: string;
    body: string;
    verifiedPurchase: boolean;
    status: string;
    createdAt: string;
    updatedAt: string;
  }>;
  supportTickets: Array<{
    id: string;
    ticketCode: string;
    topic: SupportTopic;
    orderReference: string | null;
    message: string;
    status: string;
    resolutionNote: string;
    createdAt: string;
    updatedAt: string;
  }>;
}

function formatMoney(minor: number, symbol: string) {
  return `${symbol}${(minor / 100).toLocaleString("en-IN", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;
}

export function CustomerAccountClient({
  initialAuthenticated,
}: {
  initialAuthenticated: boolean;
}) {
  const [authenticated, setAuthenticated] = useState(initialAuthenticated);
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [authName, setAuthName] = useState("");
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [tab, setTab] = useState<AccountTab>("overview");
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(initialAuthenticated);
  const [error, setError] = useState<string | null>(null);

  // Profile editor state
  const [displayName, setDisplayName] = useState("");
  const [phone, setPhone] = useState("");
  const [bio, setBio] = useState("");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [creatorCreditOptIn, setCreatorCreditOptIn] = useState(false);
  const [creatorHandle, setCreatorHandle] = useState("");
  const [prefs, setPrefs] = useState<CustomerCommunicationPrefs>({
    orderUpdates: true,
    supportReplies: true,
    bulkQuoteFollowups: true,
    studioReleases: false,
  });
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileNotice, setProfileNotice] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const hydrateEditor = useCallback((p: CustomerProfileData) => {
    setDisplayName(p.displayName);
    setPhone(p.phone);
    setBio(p.bio);
    setAvatarUrl(p.avatarUrl);
    setCreatorCreditOptIn(p.creatorCreditOptIn);
    setCreatorHandle(p.creatorHandle);
    setPrefs(p.communicationPrefs);
  }, []);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/customer/dashboard", { cache: "no-store" });
      if (res.status === 401) {
        setAuthenticated(false);
        setData(null);
        return;
      }
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setError(json.error || "Could not load your account details.");
        return;
      }
      setAuthenticated(true);
      setData(json.data);
      hydrateEditor(json.data.profile);
    } catch {
      setError("Network error while loading your account.");
    } finally {
      setLoading(false);
    }
  }, [hydrateEditor]);

  useEffect(() => {
    if (initialAuthenticated) {
      loadDashboard();
    }
  }, [initialAuthenticated, loadDashboard]);

  async function handleAuthSubmit(e: React.FormEvent) {
    e.preventDefault();
    setAuthLoading(true);
    setAuthError(null);
    try {
      const endpoint =
        authMode === "login"
          ? "/api/customer/auth/login"
          : "/api/customer/auth/register";
      const payload =
        authMode === "login"
          ? { email: authEmail, password: authPassword }
          : { name: authName, email: authEmail, password: authPassword };
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setAuthError(json.error || "Authentication failed. Please check your details.");
        return;
      }
      setAuthPassword("");
      await loadDashboard();
    } catch {
      setAuthError("Network error. Please try again.");
    } finally {
      setAuthLoading(false);
    }
  }

  async function handleLogout() {
    await fetch("/api/customer/auth/logout", { method: "POST" });
    setAuthenticated(false);
    setData(null);
    setTab("overview");
  }

  function handleAvatarPick(e: React.ChangeEvent<HTMLInputElement>) {
    setProfileError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      setProfileError("Please choose a PNG, JPEG, or WebP image for your profile photo.");
      return;
    }
    if (file.size > 300 * 1024) {
      setProfileError("Profile image must be 300 KB or smaller.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setAvatarUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSavingProfile(true);
    setProfileNotice(null);
    setProfileError(null);
    try {
      const res = await fetch("/api/customer/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayName,
          phone,
          bio,
          avatarUrl,
          creatorCreditOptIn,
          creatorHandle,
          communicationPrefs: prefs,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setProfileError(json.error || "Could not save profile changes.");
        return;
      }
      setProfileNotice("Profile and preferences saved.");
      await loadDashboard();
    } catch {
      setProfileError("Network error while saving profile.");
    } finally {
      setSavingProfile(false);
    }
  }

  if (!authenticated) {
    return (
      <div className="max-w-lg mx-auto px-4 py-14">
        <div className="bg-vx-surface border border-vx-divider rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="space-y-2">
            <div className="font-mono text-[11px] uppercase tracking-[0.2em] text-vx-muted">
              VYBEX Member Access
            </div>
            <h1 className="font-display text-3xl font-bold text-vx-heading">
              {authMode === "login" ? "Sign In to Your Account" : "Create Member Account"}
            </h1>
            <p className="text-sm text-vx-muted">
              Manage your profile, saved 3D designs, order history, verified product reviews, and support requests.
            </p>
          </div>

          <div className="grid grid-cols-2 border border-vx-divider rounded-xl overflow-hidden bg-vx-bg">
            {(["login", "register"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => {
                  setAuthMode(m);
                  setAuthError(null);
                }}
                className={`py-2.5 font-mono text-xs uppercase tracking-wider font-bold transition-colors ${
                  authMode === m
                    ? "bg-vx-accent text-vx-accent-ink"
                    : "text-vx-muted hover:text-vx-text"
                }`}
              >
                {m === "login" ? "Sign In" : "Create Account"}
              </button>
            ))}
          </div>

          <form onSubmit={handleAuthSubmit} className="space-y-4">
            {authMode === "register" && (
              <div className="space-y-1.5">
                <label className="block font-mono text-[11px] uppercase tracking-wider text-vx-muted">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={authName}
                  onChange={(e) => setAuthName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-vx-bg border border-vx-input-border text-vx-text text-sm focus:outline-none focus:ring-2 focus:ring-vx-accent"
                  placeholder="Your display name"
                />
              </div>
            )}

            <div className="space-y-1.5">
              <label className="block font-mono text-[11px] uppercase tracking-wider text-vx-muted">
                Email Address
              </label>
              <input
                type="email"
                required
                value={authEmail}
                onChange={(e) => setAuthEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-vx-bg border border-vx-input-border text-vx-text text-sm focus:outline-none focus:ring-2 focus:ring-vx-accent"
                placeholder="you@example.com"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block font-mono text-[11px] uppercase tracking-wider text-vx-muted">
                Password
              </label>
              <input
                type="password"
                required
                minLength={authMode === "register" ? 8 : 1}
                value={authPassword}
                onChange={(e) => setAuthPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-vx-bg border border-vx-input-border text-vx-text text-sm focus:outline-none focus:ring-2 focus:ring-vx-accent"
                placeholder={authMode === "register" ? "At least 8 characters" : "Enter password"}
              />
            </div>

            {authError && (
              <div className="p-3 rounded-xl border border-red-500/40 bg-red-500/10 text-red-700 dark:text-red-300 text-xs font-mono">
                {authError}
              </div>
            )}

            <button
              type="submit"
              disabled={authLoading}
              className="w-full py-3 rounded-xl bg-vx-accent text-vx-accent-ink font-mono text-xs font-bold uppercase tracking-widest hover:opacity-95 disabled:opacity-60"
            >
              {authLoading
                ? "Please wait…"
                : authMode === "login"
                  ? "Sign In"
                  : "Create Member Account"}
            </button>
          </form>

          <div className="pt-4 border-t border-vx-divider flex flex-wrap items-center justify-between gap-2 text-xs text-vx-muted">
            <Link href="/track-order" className="hover:text-vx-heading underline">
              Track a guest order →
            </Link>
            <Link href="/support" className="hover:text-vx-heading underline">
              Visit Support Centre →
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (loading && !data) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-16 text-center font-mono text-xs uppercase tracking-widest text-vx-muted">
        Loading your member workspace…
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16">
        <div className="bg-vx-surface border border-vx-divider rounded-2xl p-6 text-center space-y-4">
          <p className="text-sm text-vx-text">{error || "Unable to load account."}</p>
          <button
            type="button"
            onClick={loadDashboard}
            className="px-5 py-2.5 rounded-xl bg-vx-accent text-vx-accent-ink font-mono text-xs uppercase font-bold"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  const tabs: Array<{ id: AccountTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: "overview", label: "Overview", icon: User },
    { id: "orders", label: `Orders (${data.retention.totalOrders})`, icon: Package },
    { id: "designs", label: `Designs (${data.retention.savedDesignsCount})`, icon: Palette },
    { id: "reviews", label: `Reviews (${data.retention.reviewsWrittenCount})`, icon: Star },
    { id: "support", label: `Support (${data.supportTickets.length})`, icon: LifeBuoy },
    { id: "settings", label: "Profile & Privacy", icon: ShieldCheck },
  ];

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Header Profile Card */}
      <div className="bg-vx-surface border border-vx-divider rounded-2xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
        <div className="flex items-center gap-4 min-w-0">
          <MemberAvatar
            name={data.profile.displayName}
            avatarUrl={data.profile.avatarUrl}
            size="xl"
            showVerifiedRing={data.retention.isReturningCustomer}
          />
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-vx-heading truncate">
                {data.profile.displayName}
              </h1>
              {data.retention.isReturningCustomer && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-vx-accent text-vx-accent-ink font-mono text-[10px] font-bold uppercase tracking-wider">
                  <Sparkles className="w-3 h-3" /> Returning Member
                </span>
              )}
            </div>
            <p className="font-mono text-xs text-vx-muted truncate">
              {data.profile.email}
              {data.profile.creatorCreditOptIn && data.profile.creatorHandle
                ? ` · @${data.profile.creatorHandle}`
                : ""}
            </p>
            {data.profile.bio && (
              <p className="text-sm text-vx-text/80 max-w-xl">{data.profile.bio}</p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setTab("settings")}
            className="px-4 py-2 rounded-xl border border-vx-input-border text-vx-text font-mono text-xs uppercase tracking-wider hover:bg-vx-surface-elevated"
          >
            Edit Profile
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-vx-divider text-vx-muted font-mono text-xs uppercase tracking-wider hover:text-red-600 dark:hover:text-red-400"
          >
            <LogOut className="w-3.5 h-3.5" /> Sign Out
          </button>
        </div>
      </div>

      {/* Tabs */}
      <nav
        aria-label="Member account sections"
        className="flex gap-2 overflow-x-auto pb-1 no-scrollbar"
      >
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl font-mono text-xs uppercase tracking-wider whitespace-nowrap border transition-colors ${
                active
                  ? "bg-vx-accent text-vx-accent-ink border-vx-accent font-bold"
                  : "bg-vx-surface border-vx-divider text-vx-muted hover:text-vx-text"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {t.label}
            </button>
          );
        })}
      </nav>

      {/* OVERVIEW */}
      {tab === "overview" && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: "Orders Placed", value: String(data.retention.totalOrders) },
              {
                label: "Confirmed Paid Spend",
                value: formatMoney(data.retention.confirmedPaidSpendMinor, data.currencySymbol),
              },
              { label: "Saved 3D Designs", value: String(data.retention.savedDesignsCount) },
              { label: "Open Support Tickets", value: String(data.retention.openSupportTicketsCount) },
            ].map((stat) => (
              <div
                key={stat.label}
                className="bg-vx-surface border border-vx-divider rounded-2xl p-5"
              >
                <div className="font-mono text-[10px] uppercase tracking-widest text-vx-muted">
                  {stat.label}
                </div>
                <div className="font-display text-2xl sm:text-3xl font-bold text-vx-heading mt-1">
                  {stat.value}
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-vx-surface border border-vx-divider rounded-2xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-bold text-vx-heading">
                  Recent Orders
                </h2>
                <button
                  type="button"
                  onClick={() => setTab("orders")}
                  className="font-mono text-xs text-vx-heading hover:underline"
                >
                  View all →
                </button>
              </div>
              {data.orders.length === 0 ? (
                <div className="text-sm text-vx-muted py-4 space-y-3">
                  <p>No orders linked to {data.profile.email} yet.</p>
                  <Link
                    href="/customizer"
                    className="inline-flex items-center gap-1.5 text-vx-heading font-mono text-xs uppercase font-bold hover:underline"
                  >
                    Open 3D Studio <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              ) : (
                <div className="divide-y divide-vx-divider">
                  {data.orders.slice(0, 3).map((o) => {
                    const meta =
                      ORDER_STATUS_META[o.status as keyof typeof ORDER_STATUS_META];
                    return (
                      <div key={o.id} className="py-3 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="font-mono text-xs font-bold text-vx-text">
                            {o.reference}
                          </div>
                          <div className="font-mono text-[11px] text-vx-muted">
                            {new Date(o.createdAt).toLocaleDateString("en-IN")} · {o.items.reduce((s, i) => s + i.quantity, 0)} item(s)
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <span className="font-mono text-[10px] uppercase px-2 py-0.5 rounded-full border border-vx-divider text-vx-heading">
                            {meta?.label ?? o.status}
                          </span>
                          <div className="font-mono text-xs text-vx-muted mt-1">
                            {formatMoney(o.totalMinor, data.currencySymbol)}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="bg-vx-surface border border-vx-divider rounded-2xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-bold text-vx-heading">
                  Quick Studio Actions
                </h2>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Link
                  href="/customizer"
                  className="p-4 rounded-xl bg-vx-surface-elevated border border-vx-divider hover:border-vx-accent transition-colors space-y-1"
                >
                  <div className="font-display font-bold text-sm text-vx-heading">
                    Launch 3D Studio
                  </div>
                  <p className="text-xs text-vx-muted">
                    Design front &amp; back artwork with live DPI checks.
                  </p>
                </Link>
                <Link
                  href="/my-closet"
                  className="p-4 rounded-xl bg-vx-surface-elevated border border-vx-divider hover:border-vx-accent transition-colors space-y-1"
                >
                  <div className="font-display font-bold text-sm text-vx-heading">
                    Open My Closet
                  </div>
                  <p className="text-xs text-vx-muted">
                    Manage drafts, favorites, and shared 3D links.
                  </p>
                </Link>
                <Link
                  href="/bulk-orders"
                  className="p-4 rounded-xl bg-vx-surface-elevated border border-vx-divider hover:border-vx-accent transition-colors space-y-1"
                >
                  <div className="font-display font-bold text-sm text-vx-heading">
                    Bulk Quote (10+ Shirts)
                  </div>
                  <p className="text-xs text-vx-muted">
                    Mix colours, fits, and sizes with instant tier pricing.
                  </p>
                </Link>
                <Link
                  href="/support"
                  className="p-4 rounded-xl bg-vx-surface-elevated border border-vx-divider hover:border-vx-accent transition-colors space-y-1"
                >
                  <div className="font-display font-bold text-sm text-vx-heading">
                    Support Centre
                  </div>
                  <p className="text-xs text-vx-muted">
                    Get help with orders, WhatsApp confirmation, or artwork.
                  </p>
                </Link>
              </div>
              <p className="text-xs text-vx-muted font-mono pt-1">
                Confirmed Paid Spend only counts non-cancelled orders confirmed PAID via WhatsApp.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* ORDERS */}
      {tab === "orders" && (
        <div className="space-y-4">
          {data.orders.length === 0 ? (
            <div className="bg-vx-surface border border-vx-divider rounded-2xl p-10 text-center space-y-3">
              <Package className="w-8 h-8 text-vx-muted mx-auto" />
              <p className="text-sm text-vx-muted">
                No orders found for {data.profile.email}. Orders placed as a guest can be checked in Order Tracking.
              </p>
              <Link
                href="/track-order"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-vx-input-border font-mono text-xs uppercase font-bold text-vx-text"
              >
                Track Guest Order
              </Link>
            </div>
          ) : (
            data.orders.map((o) => {
              const meta =
                ORDER_STATUS_META[o.status as keyof typeof ORDER_STATUS_META];
              const firstItem = o.items[0];
              return (
                <div
                  key={o.id}
                  className="bg-vx-surface border border-vx-divider rounded-2xl overflow-hidden"
                >
                  <div className="p-5 border-b border-vx-divider flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <div className="font-mono text-sm font-bold text-vx-heading">
                        {o.reference}
                      </div>
                      <div className="font-mono text-xs text-vx-muted mt-0.5">
                        {new Date(o.createdAt).toLocaleString("en-IN")} · {o.city}, {o.state}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2.5 py-1 rounded-full border border-vx-divider font-mono text-[10px] uppercase font-bold text-vx-heading">
                        {meta?.label ?? o.status}
                      </span>
                      <span className="px-2.5 py-1 rounded-full bg-vx-surface-elevated border border-vx-divider font-mono text-[10px] uppercase text-vx-muted">
                        Payment: {o.paymentStatus.replace(/_/g, " ")}
                      </span>
                      <span className="font-mono text-sm font-bold text-vx-text ml-1">
                        {formatMoney(o.totalMinor, data.currencySymbol)}
                      </span>
                    </div>
                  </div>
                  <div className="divide-y divide-vx-divider">
                    {o.items.map((item) => (
                      <div
                        key={item.id}
                        className="p-4 sm:px-5 flex flex-wrap items-center justify-between gap-3 text-sm"
                      >
                        <div>
                          <div className="font-semibold text-vx-text">
                            {item.quantity}× {item.productName}
                          </div>
                          <div className="font-mono text-xs text-vx-muted">
                            {item.colorName} · {item.fitName} · Size {item.sizeCode}
                            {item.hasCustomFront ? " · Front Print" : ""}
                            {item.hasCustomBack ? " · Back Print" : ""}
                          </div>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="font-mono text-xs text-vx-muted">
                            {formatMoney(item.lineTotalMinor, data.currencySymbol)}
                          </span>
                          <Link
                            href={`/customizer?color=${encodeURIComponent(item.colorCode.toLowerCase())}&fit=${encodeURIComponent(item.fitCode.toLowerCase())}&size=${encodeURIComponent(item.sizeCode)}`}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-vx-divider font-mono text-[11px] text-vx-heading hover:bg-vx-surface-elevated"
                          >
                            <RotateCcw className="w-3 h-3" /> Order Again
                          </Link>
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="p-4 sm:px-5 bg-vx-surface-elevated/60 border-t border-vx-divider flex flex-wrap items-center justify-between gap-3 text-xs">
                    <span className="text-vx-muted font-mono">
                      {o.latestHistory
                        ? `Latest update: ${o.latestHistory.note || o.latestHistory.status}`
                        : "Manual pricing & payment confirmation via WhatsApp."}
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {firstItem && o.verifiedPurchaseEligible && (
                        <Link
                          href="/shop"
                          className="font-mono text-[11px] text-vx-heading hover:underline"
                        >
                          Eligible to write Verified Review →
                        </Link>
                      )}
                      {o.whatsappUrl && (
                        <a
                          href={o.whatsappUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-emerald-700 text-white font-mono text-[11px] uppercase font-bold hover:bg-emerald-800"
                        >
                          WhatsApp Thread <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* SAVED DESIGNS */}
      {tab === "designs" && (
        <div className="space-y-4">
          {data.savedDesigns.length === 0 ? (
            <div className="bg-vx-surface border border-vx-divider rounded-2xl p-10 text-center space-y-3">
              <Palette className="w-8 h-8 text-vx-muted mx-auto" />
              <p className="text-sm text-vx-muted">
                You have not saved any 3D designs to your account yet.
              </p>
              <Link
                href="/customizer"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-vx-accent text-vx-accent-ink font-mono text-xs uppercase font-bold"
              >
                Open 3D Customizer
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {data.savedDesigns.map((d) => (
                <div
                  key={d.id}
                  className="bg-vx-surface border border-vx-divider rounded-2xl p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[10px] uppercase tracking-wider text-vx-muted">
                        {d.category}
                      </span>
                      {d.shareEnabled && (
                        <Link
                          href={`/share/${encodeURIComponent(d.shareToken)}`}
                          className="font-mono text-[10px] text-vx-heading hover:underline"
                        >
                          Shared Link →
                        </Link>
                      )}
                    </div>
                    <h3 className="font-display font-bold text-lg text-vx-heading truncate">
                      {d.name}
                    </h3>
                    <p className="font-mono text-xs text-vx-muted uppercase">
                      {d.colorCode} · {d.fitCode} · {d.sizeCode}
                    </p>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-vx-divider">
                    <span className="font-mono text-[10px] text-vx-muted">
                      Edited {new Date(d.lastEditedAt).toLocaleDateString("en-IN")}
                    </span>
                    <Link
                      href="/my-closet"
                      className="font-mono text-xs text-vx-heading font-bold hover:underline"
                    >
                      Open in Closet →
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* REVIEWS */}
      {tab === "reviews" && (
        <div className="space-y-4">
          {data.reviews.length === 0 ? (
            <div className="bg-vx-surface border border-vx-divider rounded-2xl p-10 text-center space-y-3">
              <Star className="w-8 h-8 text-vx-muted mx-auto" />
              <p className="text-sm text-vx-muted">
                You have not written any product reviews yet. Visit a product page in the shop to share genuine feedback.
              </p>
              <Link
                href="/shop"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-vx-accent text-vx-accent-ink font-mono text-xs uppercase font-bold"
              >
                Browse Products
              </Link>
            </div>
          ) : (
            data.reviews.map((r) => (
              <div
                key={r.id}
                className="bg-vx-surface border border-vx-divider rounded-2xl p-5 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-0.5 text-amber-500">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Star
                          key={i}
                          className={`w-3.5 h-3.5 ${i < r.rating ? "fill-current" : "opacity-30"}`}
                        />
                      ))}
                    </span>
                    <span className="font-display font-bold text-vx-heading">
                      {r.title}
                    </span>
                    {r.verifiedPurchase && (
                      <span className="font-mono text-[10px] uppercase px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
                        Verified Purchase
                      </span>
                    )}
                  </div>
                  <span className="font-mono text-[10px] uppercase px-2 py-0.5 rounded-full border border-vx-divider text-vx-muted">
                    {r.status.replace(/_/g, " ")}
                  </span>
                </div>
                <p className="text-sm text-vx-text/85">{r.body}</p>
                <div className="flex items-center justify-between pt-2 text-xs font-mono text-vx-muted">
                  <span>Updated {new Date(r.updatedAt).toLocaleDateString("en-IN")}</span>
                  <Link
                    href={`/products/${encodeURIComponent(r.productSlug)}#reviews`}
                    className="text-vx-heading hover:underline"
                  >
                    View / Edit on Product →
                  </Link>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* SUPPORT */}
      {tab === "support" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-vx-muted">
              Track requests submitted under {data.profile.email}.
            </p>
            <Link
              href="/support"
              className="px-4 py-2 rounded-xl bg-vx-accent text-vx-accent-ink font-mono text-xs uppercase font-bold"
            >
              New Support Request
            </Link>
          </div>
          {data.supportTickets.length === 0 ? (
            <div className="bg-vx-surface border border-vx-divider rounded-2xl p-10 text-center space-y-2">
              <LifeBuoy className="w-8 h-8 text-vx-muted mx-auto" />
              <p className="text-sm text-vx-muted">No support requests submitted yet.</p>
            </div>
          ) : (
            data.supportTickets.map((t) => (
              <div
                key={t.id}
                className="bg-vx-surface border border-vx-divider rounded-2xl p-5 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-mono text-xs font-bold text-vx-heading">
                    {t.ticketCode} · {SUPPORT_TOPIC_LABELS[t.topic] ?? t.topic}
                  </div>
                  <span className="font-mono text-[10px] uppercase px-2.5 py-0.5 rounded-full border border-vx-divider text-vx-text">
                    {SUPPORT_STATUS_LABELS[t.status] ?? t.status}
                  </span>
                </div>
                {t.orderReference && (
                  <p className="font-mono text-[11px] text-vx-muted">
                    Order Ref: {t.orderReference}
                  </p>
                )}
                <p className="text-sm text-vx-text/90 whitespace-pre-line">{t.message}</p>
                {t.resolutionNote && (
                  <div className="mt-2 p-3 rounded-xl bg-vx-surface-elevated border border-vx-divider text-xs text-vx-text">
                    <span className="font-mono uppercase text-[10px] text-vx-heading block mb-1">
                      Studio Update
                    </span>
                    {t.resolutionNote}
                  </div>
                )}
                <div className="font-mono text-[10px] text-vx-muted pt-1">
                  Submitted {new Date(t.createdAt).toLocaleString("en-IN")}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* SETTINGS */}
      {tab === "settings" && (
        <form
          onSubmit={handleSaveProfile}
          className="bg-vx-surface border border-vx-divider rounded-2xl p-6 sm:p-8 space-y-6"
        >
          <div>
            <h2 className="font-display text-xl font-bold text-vx-heading">
              Profile, Avatar &amp; Privacy Settings
            </h2>
            <p className="text-sm text-vx-muted mt-1">
              Your email and order details are strictly private. Public creator credit is opt-in only.
            </p>
          </div>

          {/* Circular Avatar Picker */}
          <div className="flex flex-wrap items-center gap-5 pb-6 border-b border-vx-divider">
            <MemberAvatar name={displayName || data.profile.displayName} avatarUrl={avatarUrl} size="xl" />
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={handleAvatarPick}
                />
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-vx-input-border font-mono text-xs uppercase text-vx-text hover:bg-vx-surface-elevated"
                >
                  <Camera className="w-3.5 h-3.5" /> Upload Avatar
                </button>
                {avatarUrl && (
                  <button
                    type="button"
                    onClick={() => setAvatarUrl(null)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-vx-divider font-mono text-xs uppercase text-vx-muted hover:text-red-600"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Remove
                  </button>
                )}
              </div>
              <p className="text-xs text-vx-muted font-mono">
                PNG, JPEG, or WebP up to 300 KB. If removed, your real initials are shown.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block font-mono text-[11px] uppercase tracking-wider text-vx-muted">
                Display Name
              </label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={80}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-vx-bg border border-vx-input-border text-vx-text text-sm"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block font-mono text-[11px] uppercase tracking-wider text-vx-muted">
                Phone / WhatsApp (Private)
              </label>
              <input
                type="tel"
                maxLength={24}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-vx-bg border border-vx-input-border text-vx-text text-sm"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block font-mono text-[11px] uppercase tracking-wider text-vx-muted">
              Creator Bio (Optional, max 240 chars)
            </label>
            <textarea
              rows={2}
              maxLength={240}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Short note shown only if you opt into creator attribution on shared designs."
              className="w-full px-3.5 py-2.5 rounded-xl bg-vx-bg border border-vx-input-border text-vx-text text-sm resize-none"
            />
          </div>

          {/* Creator Attribution Controls */}
          <div className="p-4 rounded-xl bg-vx-surface-elevated border border-vx-divider space-y-3">
            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={creatorCreditOptIn}
                onChange={(e) => setCreatorCreditOptIn(e.target.checked)}
                className="mt-1 accent-[var(--vx-accent)]"
              />
              <div>
                <div className="font-semibold text-sm text-vx-heading">
                  Show creator attribution on my shared 3D design links
                </div>
                <p className="text-xs text-vx-muted">
                  Only displays your display name, optional handle, circular avatar, and bio. Your email and phone are never exposed.
                </p>
              </div>
            </label>

            {creatorCreditOptIn && (
              <div className="max-w-xs space-y-1">
                <label className="block font-mono text-[10px] uppercase tracking-wider text-vx-muted">
                  Creator Handle
                </label>
                <div className="flex items-center rounded-xl bg-vx-bg border border-vx-input-border px-3">
                  <span className="font-mono text-xs text-vx-muted">@</span>
                  <input
                    type="text"
                    maxLength={32}
                    value={creatorHandle}
                    onChange={(e) =>
                      setCreatorHandle(e.target.value.toLowerCase().replace(/[^a-z0-9._-]/g, ""))
                    }
                    placeholder="yourhandle"
                    className="w-full py-2 px-1 bg-transparent text-vx-text text-sm focus:outline-none"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Communication Preferences */}
          <div className="space-y-3">
            <h3 className="font-display font-bold text-base text-vx-heading">
              Communication Preferences
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              {(
                [
                  ["orderUpdates", "Order status & production updates"],
                  ["supportReplies", "Replies to my support tickets"],
                  ["bulkQuoteFollowups", "Bulk quote follow-ups"],
                  ["studioReleases", "Occasional new studio releases"],
                ] as const
              ).map(([key, label]) => (
                <label
                  key={key}
                  className="flex items-center gap-2.5 p-3 rounded-xl bg-vx-bg border border-vx-divider cursor-pointer text-vx-text"
                >
                  <input
                    type="checkbox"
                    checked={prefs[key]}
                    onChange={(e) =>
                      setPrefs((prev) => ({ ...prev, [key]: e.target.checked }))
                    }
                    className="accent-[var(--vx-accent)]"
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>
          </div>

          {profileError && (
            <div className="p-3 rounded-xl border border-red-500/40 bg-red-500/10 text-red-700 dark:text-red-300 text-xs font-mono">
              {profileError}
            </div>
          )}
          {profileNotice && (
            <div className="p-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-xs font-mono flex items-center gap-2">
              <Check className="w-4 h-4" /> {profileNotice}
            </div>
          )}

          <button
            type="submit"
            disabled={savingProfile}
            className="px-6 py-3 rounded-xl bg-vx-accent text-vx-accent-ink font-mono text-xs font-bold uppercase tracking-widest hover:opacity-95 disabled:opacity-60"
          >
            {savingProfile ? "Saving…" : "Save Profile & Preferences"}
          </button>
        </form>
      )}
    </div>
  );
}
