"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  History,
  Image as ImageIcon,
  Layers,
  Monitor,
  Palette,
  Plus,
  Redo2,
  Save,
  Search,
  Smartphone,
  Tablet,
  Trash2,
  Undo2,
  UploadCloud,
} from "lucide-react";
import { StudioSectionRenderer } from "@/components/studio/StudioSectionRenderer";
import { StudioInspector } from "@/components/admin/website-studio/StudioInspector";
import {
  ChromePanel,
  MediaPanel,
  SeoPanel,
  ThemePanel,
  VersionsPanel,
  type StudioAiDisclosure,
  type VersionSummary,
} from "@/components/admin/website-studio/StudioPanels";
import {
  STUDIO_PAGE_KEYS,
  STUDIO_SECTION_TEMPLATES,
  buildDefaultWebsiteStudioConfig,
  buildSafeDesignTokenVars,
  type StudioAssetRecord,
  type StudioPageKey,
  type StudioSection,
  type StudioSectionTemplate,
  type WebsiteStudioConfig,
} from "@/lib/website-studio";

type StudioTab = "compose" | "theme" | "chrome" | "media" | "seo" | "versions";
type ViewportMode = "desktop" | "tablet" | "mobile";

const MAX_HISTORY = 40;

export function WebsiteStudioClient({
  adminEmail,
  adminRole,
}: {
  adminEmail: string;
  adminRole: string;
}) {
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<StudioTab>("compose");
  const [activePageKey, setActivePageKey] = useState<StudioPageKey>("about");
  const [viewport, setViewport] = useState<ViewportMode>("desktop");
  const [previewTheme, setPreviewTheme] = useState<"light" | "dark">("light");
  const [aiStatus, setAiStatus] = useState<StudioAiDisclosure | null>(null);

  const [config, setConfig] = useState<WebsiteStudioConfig>(() =>
    buildDefaultWebsiteStudioConfig()
  );
  const [historyPast, setHistoryPast] = useState<WebsiteStudioConfig[]>([]);
  const [historyFuture, setHistoryFuture] = useState<WebsiteStudioConfig[]>([]);
  const [revision, setRevision] = useState(0);
  const [publishedVersion, setPublishedVersion] = useState(0);
  const [versions, setVersions] = useState<VersionSummary[]>([]);
  const [assets, setAssets] = useState<StudioAssetRecord[]>([]);

  const [selectedSectionId, setSelectedSectionId] = useState<string | null>(null);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [confirmDeleteSecId, setConfirmDeleteSecId] = useState<string | null>(null);
  const [dragIndex, setDragIndex] = useState<number | null>(null);

  const [isDirtyLocal, setIsDirtyLocal] = useState(false);
  const [hasUnpublishedDraft, setHasUnpublishedDraft] = useState(false);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [publishModalOpen, setPublishModalOpen] = useState(false);
  const [publishNote, setPublishNote] = useState("");
  const [banner, setBanner] = useState<{ kind: "ok" | "err"; text: string } | null>(
    null
  );

  const fetchWorkspace = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await fetch("/api/admin/website-studio", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setLoadError(json.error || "Failed to load Website Studio workspace.");
        return;
      }
      const draftCfg = json.data.draft.config as WebsiteStudioConfig;
      setConfig(draftCfg);
      setRevision(json.data.draft.revision ?? 0);
      setHasUnpublishedDraft(Boolean(json.data.draft.hasUnpublishedChanges));
      setPublishedVersion(json.data.published.version ?? 0);
      setVersions(json.data.versions ?? []);
      setAssets(json.data.assets ?? []);
      setHistoryPast([]);
      setHistoryFuture([]);
      setIsDirtyLocal(false);
      const firstSec = draftCfg.pages[activePageKey]?.sections[0]?.id ?? null;
      setSelectedSectionId(firstSec);
    } catch {
      setLoadError("Network error while loading Website Studio.");
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    void fetchWorkspace();
    fetch("/api/admin/ai/status", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (json?.ok && json.data) {
          setAiStatus({
            configured: Boolean(json.data.configured),
            mode: String(json.data.mode || "GROUNDED_LOCAL_ONLY"),
            provider: String(json.data.provider || "none"),
            honestNotice: String(json.data.honestNotice || ""),
          });
        }
      })
      .catch(() => {
        // Non-blocking status disclosure lookup
      });
  }, [fetchWorkspace]);

  // Warn before navigating away with unsaved local edits
  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (isDirtyLocal) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [isDirtyLocal]);

  const commitConfig = useCallback(
    (updater: (prev: WebsiteStudioConfig) => WebsiteStudioConfig) => {
      setConfig((prev) => {
        const next = updater(prev);
        setHistoryPast((p) => [...p.slice(-(MAX_HISTORY - 1)), prev]);
        setHistoryFuture([]);
        return next;
      });
      setIsDirtyLocal(true);
      setHasUnpublishedDraft(true);
      setBanner(null);
    },
    []
  );

  const handleUndo = useCallback(() => {
    setHistoryPast((past) => {
      if (past.length === 0) return past;
      const previous = past[past.length - 1];
      setConfig((current) => {
        setHistoryFuture((f) => [current, ...f.slice(0, MAX_HISTORY - 1)]);
        return previous;
      });
      setIsDirtyLocal(true);
      return past.slice(0, -1);
    });
  }, []);

  const handleRedo = useCallback(() => {
    setHistoryFuture((future) => {
      if (future.length === 0) return future;
      const next = future[0];
      setConfig((current) => {
        setHistoryPast((p) => [...p.slice(-(MAX_HISTORY - 1)), current]);
        return next;
      });
      setIsDirtyLocal(true);
      return future.slice(1);
    });
  }, []);

  // Keyboard shortcuts for Undo / Redo
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey)) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT")
      ) {
        return;
      }
      if (e.key.toLowerCase() === "z" && !e.shiftKey) {
        e.preventDefault();
        handleUndo();
      } else if (
        (e.key.toLowerCase() === "z" && e.shiftKey) ||
        e.key.toLowerCase() === "y"
      ) {
        e.preventDefault();
        handleRedo();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleUndo, handleRedo]);

  const activePage = config.pages[activePageKey];
  const selectedSection = useMemo(
    () => activePage.sections.find((s) => s.id === selectedSectionId) ?? null,
    [activePage.sections, selectedSectionId]
  );

  function updatePageSections(nextSections: StudioSection[]) {
    commitConfig((prev) => ({
      ...prev,
      pages: {
        ...prev.pages,
        [activePageKey]: {
          ...prev.pages[activePageKey],
          sections: nextSections,
        },
      },
    }));
  }

  function addSectionFromTemplate(tpl: StudioSectionTemplate) {
    const newSec: StudioSection = {
      id: `sec_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      type: tpl.type,
      label: tpl.label,
      visible: true,
      visibility: { desktop: true, tablet: true, mobile: true },
      alignment: tpl.defaultAlignment,
      spacing: "balanced",
      tone: tpl.defaultTone,
      data: JSON.parse(JSON.stringify(tpl.defaultData)) as StudioSection["data"],
    };
    updatePageSections([...activePage.sections, newSec]);
    setSelectedSectionId(newSec.id);
    setLibraryOpen(false);
  }

  function moveSection(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= activePage.sections.length) return;
    const next = [...activePage.sections];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    updatePageSections(next);
  }

  function reorderSection(fromIdx: number, toIdx: number) {
    if (fromIdx === toIdx || fromIdx < 0 || toIdx < 0) return;
    const next = [...activePage.sections];
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    updatePageSections(next);
  }

  function duplicateSection(sec: StudioSection) {
    const copy: StudioSection = {
      ...(JSON.parse(JSON.stringify(sec)) as StudioSection),
      id: `sec_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      label: `${sec.label} (Copy)`,
    };
    const idx = activePage.sections.findIndex((s) => s.id === sec.id);
    const next = [...activePage.sections];
    next.splice(idx + 1, 0, copy);
    updatePageSections(next);
    setSelectedSectionId(copy.id);
  }

  async function handleSaveDraft() {
    setSaving(true);
    setBanner(null);
    try {
      const res = await fetch("/api/admin/website-studio/draft", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ config, expectedRevision: revision }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setBanner({
          kind: "err",
          text: json.error || "Could not save draft. Check for invalid URLs or Navbar rules.",
        });
        return;
      }
      setRevision(json.data.revision);
      setHasUnpublishedDraft(Boolean(json.data.hasUnpublishedChanges));
      setIsDirtyLocal(false);
      setBanner({
        kind: "ok",
        text: `Draft saved (rev ${json.data.revision}). Live storefront unchanged until published.`,
      });
    } catch {
      setBanner({ kind: "err", text: "Network error while saving draft." });
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmPublish() {
    setPublishing(true);
    setBanner(null);
    try {
      const res = await fetch("/api/admin/website-studio/publish", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          confirmPublish: true,
          note: publishNote.trim() || undefined,
          config,
          expectedRevision: revision,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setBanner({
          kind: "err",
          text: json.error || "Publish rejected. Please fix validation issues and retry.",
        });
        setPublishModalOpen(false);
        return;
      }
      setPublishedVersion(json.data.version);
      setRevision((r) => r + 1);
      setIsDirtyLocal(false);
      setHasUnpublishedDraft(false);
      setPublishModalOpen(false);
      setPublishNote("");
      setVersions((prev) => [
        {
          id: json.data.id,
          version: json.data.version,
          note: json.data.note,
          publishedByEmail: json.data.publishedByEmail,
          publishedAt: json.data.publishedAt,
        },
        ...prev,
      ]);
      setBanner({
        kind: "ok",
        text: `Published v${json.data.version} to live storefront.`,
      });
    } catch {
      setBanner({ kind: "err", text: "Network error while publishing." });
      setPublishModalOpen(false);
    } finally {
      setPublishing(false);
    }
  }

  async function handleRestoreVersion(versionId: string) {
    setRestoring(true);
    setBanner(null);
    try {
      const res = await fetch("/api/admin/website-studio/restore", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ versionId, confirmRestore: true }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setBanner({ kind: "err", text: json.error || "Restore failed." });
        return;
      }
      setConfig(json.data.config);
      setRevision(json.data.revision);
      setIsDirtyLocal(false);
      setHasUnpublishedDraft(true);
      setHistoryPast([]);
      setHistoryFuture([]);
      setBanner({
        kind: "ok",
        text: `Restored v${json.data.restoredFromVersion} into Draft. Review and publish when ready.`,
      });
      setActiveTab("compose");
    } catch {
      setBanner({ kind: "err", text: "Network error while restoring version." });
    } finally {
      setRestoring(false);
    }
  }

  if (loading) {
    return (
      <div className="p-8 font-mono text-xs uppercase tracking-widest text-vx-muted">
        Loading Website Design Studio…
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="p-8 max-w-xl space-y-4">
        <h1 className="font-display text-2xl font-bold text-vx-heading">
          Website Design Studio
        </h1>
        <p className="text-sm text-red-700 dark:text-red-400 font-mono">{loadError}</p>
        <button
          type="button"
          onClick={() => void fetchWorkspace()}
          className="border border-vx-input-border px-4 py-2 font-mono text-xs uppercase tracking-wider text-vx-text hover:bg-vx-surface-elevated"
        >
          Retry
        </button>
      </div>
    );
  }

  const previewMaxWidthClass =
    viewport === "mobile"
      ? "max-w-[390px]"
      : viewport === "tablet"
      ? "max-w-[768px]"
      : "max-w-full";

  return (
    <div className="flex flex-col h-[calc(100vh-1px)] min-h-[700px] vx-bg-admin text-vx-text">
      {/* Top Studio Bar */}
      <header className="border-b border-vx-divider bg-vx-surface px-4 py-3 flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <h1 className="font-display text-lg font-bold text-vx-heading leading-none">
              Website Design Studio
            </h1>
            <p className="font-mono text-[10px] uppercase tracking-wider text-vx-muted mt-1">
              {adminRole.replace(/_/g, " ")} · Live v{publishedVersion || 0} · Draft rev {revision}
            </p>
          </div>

          <select
            aria-label="Select page to edit"
            value={activePageKey}
            onChange={(e) => {
              const nextKey = e.target.value as StudioPageKey;
              setActivePageKey(nextKey);
              setSelectedSectionId(config.pages[nextKey]?.sections[0]?.id ?? null);
            }}
            className="bg-vx-surface-elevated border border-vx-input-border px-3 py-1.5 font-mono text-xs text-vx-text focus:outline-none focus:ring-2 focus:ring-vx-accent"
          >
            {STUDIO_PAGE_KEYS.map((key) => (
              <option key={key} value={key}>
                {config.pages[key].title} ({config.pages[key].route})
              </option>
            ))}
          </select>

          {(isDirtyLocal || hasUnpublishedDraft) && (
            <span className="border border-vx-accent px-2 py-1 font-mono text-[10px] uppercase tracking-wider text-vx-heading">
              {isDirtyLocal ? "Unsaved Edits" : "Unpublished Draft"}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center border border-vx-divider">
            <button
              type="button"
              onClick={handleUndo}
              disabled={historyPast.length === 0}
              title="Undo (Ctrl/Cmd+Z)"
              aria-label="Undo"
              className="p-1.5 text-vx-text hover:bg-vx-surface-elevated disabled:opacity-35"
            >
              <Undo2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleRedo}
              disabled={historyFuture.length === 0}
              title="Redo (Ctrl/Cmd+Shift+Z)"
              aria-label="Redo"
              className="p-1.5 text-vx-text hover:bg-vx-surface-elevated disabled:opacity-35 border-l border-vx-divider"
            >
              <Redo2 className="w-4 h-4" />
            </button>
          </div>

          <a
            href={activePage.route}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 border border-vx-input-border px-3 py-1.5 font-mono text-[11px] uppercase tracking-wider text-vx-text hover:bg-vx-surface-elevated"
          >
            <ExternalLink className="w-3.5 h-3.5" /> Live Page
          </a>

          <button
            type="button"
            disabled={saving || publishing}
            onClick={() => void handleSaveDraft()}
            className="inline-flex items-center gap-1.5 border border-vx-accent px-3 py-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-vx-heading hover:bg-vx-surface-elevated disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" /> {saving ? "Saving…" : "Save Draft"}
          </button>

          <button
            type="button"
            disabled={publishing || saving}
            onClick={() => setPublishModalOpen(true)}
            className="inline-flex items-center gap-1.5 bg-vx-accent text-vx-accent-ink px-4 py-1.5 font-mono text-[11px] font-bold uppercase tracking-wider hover:opacity-90 disabled:opacity-50"
          >
            <UploadCloud className="w-3.5 h-3.5" /> Publish
          </button>
        </div>
      </header>

      {/* Mode Tabs + Viewport Toggle */}
      <div className="border-b border-vx-divider bg-vx-surface-elevated px-4 flex flex-wrap items-center justify-between gap-2 shrink-0">
        <nav aria-label="Studio workspace tabs" className="flex overflow-x-auto">
          {(
            [
              { id: "compose", label: "Compose", icon: Layers },
              { id: "theme", label: "Theme", icon: Palette },
              { id: "chrome", label: "Header & Footer", icon: Layers },
              { id: "media", label: "Media", icon: ImageIcon },
              { id: "seo", label: "SEO", icon: Search },
              { id: "versions", label: "Versions", icon: History },
            ] as const
          ).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`inline-flex items-center gap-1.5 px-4 py-2.5 font-mono text-[11px] uppercase tracking-wider border-b-2 whitespace-nowrap transition-colors ${
                activeTab === id
                  ? "border-vx-accent text-vx-heading font-bold"
                  : "border-transparent text-vx-muted hover:text-vx-text"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {label}
            </button>
          ))}
        </nav>

        {activeTab === "compose" && (
          <div className="flex items-center gap-2 py-1">
            <div className="flex items-center border border-vx-divider" role="group" aria-label="Preview identity">
              {(
                [
                  { id: "light", label: "Editorial" },
                  { id: "dark", label: "Cinematic" },
                ] as const
              ).map(({ id, label }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setPreviewTheme(id)}
                  className={`px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider transition-colors ${
                    previewTheme === id
                      ? "bg-vx-accent text-vx-accent-ink font-bold"
                      : "text-vx-muted hover:text-vx-text"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1">
              {(
                [
                  { id: "desktop", label: "Desktop", icon: Monitor },
                  { id: "tablet", label: "Tablet 768px", icon: Tablet },
                  { id: "mobile", label: "Mobile 390px", icon: Smartphone },
                ] as const
              ).map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  title={label}
                  aria-label={label}
                  onClick={() => setViewport(id)}
                  className={`p-1.5 border ${
                    viewport === id
                      ? "border-vx-accent bg-vx-surface text-vx-heading"
                      : "border-transparent text-vx-muted hover:text-vx-text"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Feedback Banner */}
      {banner && (
        <div
          role="status"
          className={`px-4 py-2 border-b border-vx-divider font-mono text-xs flex items-center justify-between shrink-0 ${
            banner.kind === "err"
              ? "bg-red-50 dark:bg-red-950/30 text-red-700 dark:text-red-300"
              : "bg-vx-surface text-vx-heading"
          }`}
        >
          <span>{banner.text}</span>
          <button
            type="button"
            onClick={() => setBanner(null)}
            className="uppercase text-[10px] underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Main Workspace Area */}
      <div className="flex-1 min-h-0 overflow-hidden">
        {activeTab === "compose" && (
          <div className="h-full grid grid-cols-1 lg:grid-cols-12 min-h-0">
            {/* Left: Section Structure & Library */}
            <aside className="lg:col-span-3 border-b lg:border-b-0 lg:border-r border-vx-divider bg-vx-surface flex flex-col min-h-0 overflow-hidden">
              <div className="p-3 border-b border-vx-divider flex items-center justify-between shrink-0">
                <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-vx-heading font-bold">
                  Sections ({activePage.sections.length})
                </span>
                <button
                  type="button"
                  onClick={() => setLibraryOpen((o) => !o)}
                  className="inline-flex items-center gap-1 bg-vx-accent text-vx-accent-ink px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-wider"
                >
                  <Plus className="w-3 h-3" /> Add Section
                </button>
              </div>

              {libraryOpen && (
                <div className="border-b border-vx-divider bg-vx-surface-elevated p-3 space-y-2 max-h-64 overflow-y-auto shrink-0">
                  <div className="font-mono text-[10px] uppercase tracking-wider text-vx-muted">
                    Select a Template
                  </div>
                  {STUDIO_SECTION_TEMPLATES.map((tpl) => (
                    <button
                      key={tpl.type}
                      type="button"
                      onClick={() => addSectionFromTemplate(tpl)}
                      className="w-full text-left border border-vx-divider bg-vx-surface p-2 hover:border-vx-accent transition-colors"
                    >
                      <div className="font-display text-xs font-bold text-vx-heading">
                        {tpl.label}
                      </div>
                      <div className="text-[11px] text-vx-muted mt-0.5">
                        {tpl.description}
                      </div>
                    </button>
                  ))}
                </div>
              )}

              <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
                {activePage.sections.length === 0 ? (
                  <p className="p-3 text-xs text-vx-muted leading-relaxed">
                    No custom Studio sections on {activePage.title} yet. Click{" "}
                    <strong>Add Section</strong> to append structured blocks.
                  </p>
                ) : (
                  activePage.sections.map((sec, idx) => {
                    const selected = sec.id === selectedSectionId;
                    return (
                      <div
                        key={sec.id}
                        draggable
                        onDragStart={() => setDragIndex(idx)}
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={() => {
                          if (dragIndex !== null) {
                            reorderSection(dragIndex, idx);
                          }
                          setDragIndex(null);
                        }}
                        onClick={() => setSelectedSectionId(sec.id)}
                        className={`border p-2.5 cursor-pointer space-y-2 ${
                          selected
                            ? "border-vx-accent bg-vx-surface-elevated"
                            : "border-vx-divider bg-vx-surface hover:border-vx-input-border"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="font-display text-xs font-bold text-vx-heading truncate">
                              {sec.label}
                            </div>
                            <div className="font-mono text-[10px] text-vx-muted uppercase">
                              {sec.type.replace(/_/g, " ")}
                              {!sec.visible ? " · Hidden" : ""}
                            </div>
                          </div>
                        </div>

                        <div
                          className="flex items-center justify-between pt-1 border-t border-vx-divider"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              aria-label="Move section up"
                              disabled={idx === 0}
                              onClick={() => moveSection(idx, -1)}
                              className="p-1 text-vx-muted hover:text-vx-text disabled:opacity-30"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              aria-label="Move section down"
                              disabled={idx === activePage.sections.length - 1}
                              onClick={() => moveSection(idx, 1)}
                              className="p-1 text-vx-muted hover:text-vx-text disabled:opacity-30"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              aria-label="Duplicate section"
                              onClick={() => duplicateSection(sec)}
                              className="p-1 text-vx-muted hover:text-vx-text"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              aria-label={sec.visible ? "Hide section" : "Show section"}
                              onClick={() => {
                                const next = [...activePage.sections];
                                next[idx] = { ...sec, visible: !sec.visible };
                                updatePageSections(next);
                              }}
                              className="p-1 text-vx-muted hover:text-vx-text"
                            >
                              {sec.visible ? (
                                <Eye className="w-3.5 h-3.5" />
                              ) : (
                                <EyeOff className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </div>

                          {confirmDeleteSecId === sec.id ? (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  const next = activePage.sections.filter(
                                    (s) => s.id !== sec.id
                                  );
                                  updatePageSections(next);
                                  setSelectedSectionId(next[0]?.id ?? null);
                                  setConfirmDeleteSecId(null);
                                }}
                                className="font-mono text-[10px] font-bold text-red-700 dark:text-red-400 uppercase"
                              >
                                Remove
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteSecId(null)}
                                className="font-mono text-[10px] text-vx-muted uppercase"
                              >
                                No
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              aria-label="Delete section"
                              onClick={() => setConfirmDeleteSecId(sec.id)}
                              className="p-1 text-vx-muted hover:text-red-600"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </aside>

            {/* Center: Responsive Live Preview */}
            <main className="lg:col-span-6 overflow-y-auto bg-vx-bg p-4 min-h-0">
              <div
                className={`mx-auto transition-all border border-vx-divider bg-vx-bg ${previewMaxWidthClass}`}
              >
                <div className="px-3 py-1.5 border-b border-vx-divider bg-vx-surface flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-vx-muted">
                  <span>
                    Preview · {activePage.route} ({viewport})
                  </span>
                  <span>Click section to edit</span>
                </div>

                {activePage.sections.length === 0 ? (
                  <div className="p-12 text-center text-xs font-mono text-vx-muted space-y-2">
                    <p>
                      {activePage.key === "home"
                        ? "Protected Wooden Wardrobe, Closet & How-to-use sections stay locked above. Add optional Studio sections below them."
                        : "Add a Studio section from the left panel to preview it live here."}
                    </p>
                  </div>
                ) : (
                  <StudioSectionRenderer
                    sections={activePage.sections}
                    buttonVariant={config.designSystem.buttonVariant}
                    cardRadiusPx={config.designSystem.cardRadiusPx}
                    maxPageWidth={config.designSystem.maxPageWidth}
                    previewMode
                    previewViewport={viewport}
                    previewTheme={previewTheme}
                    previewStyleVars={
                      buildSafeDesignTokenVars(
                        config.designSystem,
                        previewTheme
                      ) as unknown as React.CSSProperties
                    }
                    selectedSectionId={selectedSectionId}
                    onSelectSection={(id) => setSelectedSectionId(id)}
                  />
                )}
              </div>
            </main>

            {/* Right: Inspector */}
            <aside className="lg:col-span-3 border-t lg:border-t-0 lg:border-l border-vx-divider bg-vx-surface min-h-0 overflow-hidden">
              <StudioInspector
                section={selectedSection}
                assets={assets}
                onChange={(updated) => {
                  const next = activePage.sections.map((s) =>
                    s.id === updated.id ? updated : s
                  );
                  updatePageSections(next);
                }}
              />
            </aside>
          </div>
        )}

        {activeTab === "theme" && (
          <div className="h-full overflow-y-auto">
            <ThemePanel
              designSystem={config.designSystem}
              aiStatus={aiStatus}
              onChange={(ds) => commitConfig((prev) => ({ ...prev, designSystem: ds }))}
              onResetDefaults={() =>
                commitConfig((prev) => ({
                  ...prev,
                  designSystem: buildDefaultWebsiteStudioConfig().designSystem,
                }))
              }
            />
          </div>
        )}

        {activeTab === "chrome" && (
          <div className="h-full overflow-y-auto">
            <ChromePanel
              chrome={config.chrome}
              assets={assets}
              onChange={(chrome) => commitConfig((prev) => ({ ...prev, chrome }))}
            />
          </div>
        )}

        {activeTab === "media" && (
          <div className="h-full overflow-y-auto">
            <MediaPanel assets={assets} onAssetsChange={setAssets} />
          </div>
        )}

        {activeTab === "seo" && (
          <div className="h-full overflow-y-auto">
            <SeoPanel
              page={activePage}
              assets={assets}
              onChange={(seo) =>
                commitConfig((prev) => ({
                  ...prev,
                  pages: {
                    ...prev.pages,
                    [activePageKey]: { ...prev.pages[activePageKey], seo },
                  },
                }))
              }
            />
          </div>
        )}

        {activeTab === "versions" && (
          <div className="h-full overflow-y-auto">
            <VersionsPanel
              versions={versions}
              busy={restoring}
              onRestore={(id) => void handleRestoreVersion(id)}
            />
          </div>
        )}
      </div>

      {/* Explicit Confirmation Publish Dialog */}
      {publishModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="publish-modal-title"
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
        >
          <div className="w-full max-w-md border border-vx-divider bg-vx-surface p-6 space-y-4">
            <h2
              id="publish-modal-title"
              className="font-display text-xl font-bold text-vx-heading"
            >
              Publish to Live Storefront
            </h2>
            <p className="text-xs text-vx-muted leading-relaxed">
              This will create published snapshot{" "}
              <strong className="text-vx-text">v{publishedVersion + 1}</strong> and
              immediately update customer-facing theme tokens, footer, announcement
              bar, and Studio-managed page sections. Publishing as{" "}
              <span className="font-mono text-vx-text">{adminEmail}</span>.
            </p>
            <div>
              <label
                htmlFor="publish-note-input"
                className="block font-mono text-[10px] uppercase tracking-[0.16em] text-vx-muted mb-1"
              >
                Release Note (Optional)
              </label>
              <input
                id="publish-note-input"
                type="text"
                maxLength={200}
                value={publishNote}
                placeholder="e.g. Updated About story and FAQ copy"
                onChange={(e) => setPublishNote(e.target.value)}
                className="w-full bg-vx-surface-elevated border border-vx-input-border px-3 py-2 text-xs text-vx-text focus:outline-none focus:ring-2 focus:ring-vx-accent"
              />
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={publishing}
                onClick={() => setPublishModalOpen(false)}
                className="border border-vx-input-border px-4 py-2 font-mono text-xs uppercase tracking-wider text-vx-text hover:bg-vx-surface-elevated"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={publishing}
                onClick={() => void handleConfirmPublish()}
                className="bg-vx-accent text-vx-accent-ink px-4 py-2 font-mono text-xs font-bold uppercase tracking-wider hover:opacity-90 disabled:opacity-50"
              >
                {publishing ? "Publishing…" : "Confirm Publish"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
