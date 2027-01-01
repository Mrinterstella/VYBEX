"use client";

import React, { useState } from "react";
import { Lock, Plus, RotateCcw, Trash2, Upload } from "lucide-react";
import {
  PROTECTED_DESIGN_INVARIANTS,
  STUDIO_ALLOWED_FONTS,
  STUDIO_THEME_PRESETS,
  computeContrastRatio,
  evaluateContrastLevel,
  isForbiddenNavbarSignUpItem,
  type StudioAssetRecord,
  type StudioDesignSystem,
  type StudioPageConfig,
  type StudioPalette,
  type StudioThemePreset,
  type WebsiteStudioConfig,
} from "@/lib/website-studio";

const inputCls =
  "w-full bg-vx-surface border border-vx-input-border px-3 py-2 text-xs text-vx-text placeholder:text-vx-muted focus:outline-none focus:ring-2 focus:ring-vx-accent";
const labelCls =
  "block font-mono text-[10px] uppercase tracking-[0.16em] text-vx-muted mb-1";

// ── 1. Theme & Design System Panel ──────────────────────────────────

const PALETTE_GROUPS: Array<{
  role: string;
  intent: string;
  fields: Array<{ key: keyof StudioPalette; label: string }>;
}> = [
  {
    role: "60% Dominant",
    intent: "Primary page canvas & background space",
    fields: [{ key: "bg", label: "Canvas Background" }],
  },
  {
    role: "30% Secondary",
    intent: "Cards, panels, borders, and body hierarchy",
    fields: [
      { key: "surface", label: "Surface" },
      { key: "surfaceElevated", label: "Elevated Card" },
      { key: "divider", label: "Divider" },
      { key: "inputBorder", label: "Input Border" },
      { key: "heading", label: "Headings" },
      { key: "text", label: "Body Text" },
      { key: "muted", label: "Muted Text" },
    ],
  },
  {
    role: "10% Accent",
    intent: "Focused CTAs, active controls, and contrast ink",
    fields: [
      { key: "accent", label: "Accent" },
      { key: "accentInk", label: "Accent Ink" },
    ],
  },
];

const CONTRAST_PAIRS: Array<{
  label: string;
  fg: keyof StudioPalette;
  bg: keyof StudioPalette;
}> = [
  { label: "Heading on Canvas", fg: "heading", bg: "bg" },
  { label: "Body on Canvas", fg: "text", bg: "bg" },
  { label: "Muted on Surface", fg: "muted", bg: "surface" },
  { label: "Heading on Card", fg: "heading", bg: "surfaceElevated" },
  { label: "Accent Ink on Accent", fg: "accentInk", bg: "accent" },
];

function contrastBadgeClass(grade: ReturnType<typeof evaluateContrastLevel>): string {
  switch (grade) {
    case "AAA":
    case "AA":
      return "border-vx-input-border bg-vx-surface-elevated text-vx-heading";
    case "AA Large":
      return "border-amber-600/60 bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300";
    case "Fail":
    case "Invalid":
    default:
      return "border-red-600/60 bg-red-50 dark:bg-red-950/30 text-red-700 dark:text-red-300";
  }
}

export interface StudioAiDisclosure {
  configured: boolean;
  mode: string;
  provider: string;
  honestNotice: string;
}

export function ThemePanel({
  designSystem,
  onChange,
  onResetDefaults,
  aiStatus,
}: {
  designSystem: StudioDesignSystem;
  onChange: (next: StudioDesignSystem) => void;
  onResetDefaults: () => void;
  aiStatus?: StudioAiDisclosure | null;
}) {
  const updatePalette = (
    mode: "lightPalette" | "darkPalette",
    key: keyof StudioPalette,
    val: string
  ) => {
    onChange({
      ...designSystem,
      [mode]: {
        ...designSystem[mode],
        [key]: val.toUpperCase(),
      },
    });
  };

  const applyPreset = (preset: StudioThemePreset) => {
    const paletteKey = preset.mode === "dark" ? "darkPalette" : "lightPalette";
    onChange({
      ...designSystem,
      [paletteKey]: { ...preset.palette },
      headingFont: preset.headingFont,
      bodyFont: preset.bodyFont,
      cardRadiusPx: preset.cardRadiusPx,
      buttonVariant: preset.buttonVariant,
    });
  };

  return (
    <div className="p-6 max-w-6xl space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-vx-divider pb-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-vx-heading">
            Theme &amp; Dual-Identity Design System
          </h2>
          <p className="text-xs text-vx-muted mt-1 max-w-2xl">
            VYBEX ships two distinct visual identities: <strong>Premium Editorial Atelier</strong> (Light) and <strong>Cinematic Digital Atelier</strong> (Dark). Token groups reflect intended <strong>60–30–10 color roles</strong> (not measured page pixel coverage).
          </p>
        </div>
        <button
          type="button"
          onClick={onResetDefaults}
          className="inline-flex items-center gap-1.5 border border-vx-input-border px-3 py-2 font-mono text-xs uppercase tracking-wider text-vx-text hover:bg-vx-surface-elevated"
        >
          <RotateCcw className="w-3.5 h-3.5" /> Reset Atelier Defaults
        </button>
      </div>

      {/* Side-by-Side Live Specimen Mini-Previews */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {(
          [
            {
              mode: "light" as const,
              title: "Light — Premium Editorial Atelier",
              meta: "Centered Serif · Hairline Rules · Sharp 0px Geometry",
              pal: designSystem.lightPalette,
              headingStyle: {
                fontFamily: 'var(--font-editorial-serif), Georgia, serif',
              } as React.CSSProperties,
              btnClass: "rounded-none",
              cardClass: "rounded-none",
            },
            {
              mode: "dark" as const,
              title: "Dark — Cinematic Digital Atelier",
              meta: "Display Wordmark · Framed Studio Rail · Rounded Geometry",
              pal: designSystem.darkPalette,
              headingStyle: {
                fontFamily: 'var(--font-cinematic-display), system-ui, sans-serif',
              } as React.CSSProperties,
              btnClass: "rounded-md",
              cardClass: "rounded-lg",
            },
          ] as const
        ).map((spec) => (
          <div
            key={spec.mode}
            className="border border-vx-divider p-5 space-y-4"
            style={{ backgroundColor: spec.pal.bg, color: spec.pal.text }}
          >
            <div
              className="flex items-center justify-between pb-3 border-b"
              style={{ borderColor: spec.pal.divider }}
            >
              <div>
                <div className="font-mono text-[10px] uppercase tracking-[0.18em]" style={{ color: spec.pal.muted }}>
                  {spec.title}
                </div>
                <div className="text-[11px] mt-0.5" style={{ color: spec.pal.muted }}>
                  {spec.meta}
                </div>
              </div>
              <div className="flex items-center gap-1" aria-label="60-30-10 swatches">
                <span className="w-5 h-3 border" style={{ backgroundColor: spec.pal.bg, borderColor: spec.pal.divider }} title="60% Dominant" />
                <span className="w-3 h-3 border" style={{ backgroundColor: spec.pal.surface, borderColor: spec.pal.divider }} title="30% Secondary" />
                <span className="w-2 h-3 border" style={{ backgroundColor: spec.pal.accent, borderColor: spec.pal.divider }} title="10% Accent" />
              </div>
            </div>

            <div
              className={`border p-4 space-y-2.5 ${spec.cardClass}`}
              style={{
                backgroundColor: spec.pal.surfaceElevated,
                borderColor: spec.pal.divider,
              }}
            >
              <div className="text-2xl font-bold leading-tight" style={{ ...spec.headingStyle, color: spec.pal.heading }}>
                Crafted Garment Editions
              </div>
              <p className="text-xs leading-relaxed" style={{ color: spec.pal.muted }}>
                Custom bulk runs start at {PROTECTED_DESIGN_INVARIANTS.bulkMinimumTotalShirts} shirts total across mixed colours and sizes.
              </p>
              <span
                className={`inline-block px-3.5 py-1.5 font-mono text-[10px] font-bold uppercase tracking-wider ${spec.btnClass}`}
                style={{ backgroundColor: spec.pal.accent, color: spec.pal.accentInk }}
              >
                Explore Studio
              </span>
            </div>
          </div>
        ))}
      </div>

      {/* Curated Non-Green Atelier Presets */}
      <div className="border border-vx-divider bg-vx-surface p-5 space-y-4">
        <div>
          <h3 className="font-display text-base font-bold text-vx-heading">
            Curated Atelier Presets
          </h3>
          <p className="text-xs text-vx-muted mt-0.5">
            Apply a balanced Light or Dark palette preset to your draft. Live site stays unchanged until you publish.
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {STUDIO_THEME_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => applyPreset(preset)}
              className="text-left border border-vx-divider bg-vx-surface-elevated p-3 hover:border-vx-accent transition-colors space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[10px] uppercase tracking-wider text-vx-muted">
                  {preset.mode === "light" ? "Light Preset" : "Dark Preset"}
                </span>
                <div className="flex items-center gap-1">
                  <span className="w-3.5 h-3.5 border border-vx-divider" style={{ backgroundColor: preset.palette.bg }} />
                  <span className="w-3.5 h-3.5 border border-vx-divider" style={{ backgroundColor: preset.palette.surface }} />
                  <span className="w-3.5 h-3.5 border border-vx-divider" style={{ backgroundColor: preset.palette.accent }} />
                </div>
              </div>
              <div className="font-display text-sm font-bold text-vx-heading leading-snug">
                {preset.name}
              </div>
              <div className="text-[11px] text-vx-muted">{preset.subtitle}</div>
            </button>
          ))}
        </div>
      </div>

      {/* 60-30-10 Token Editors */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {(
          [
            { key: "lightPalette", title: "Light Theme — Premium Editorial Atelier" },
            { key: "darkPalette", title: "Dark Theme — Cinematic Digital Atelier" },
          ] as const
        ).map(({ key, title }) => (
          <div
            key={key}
            className="border border-vx-divider bg-vx-surface p-5 space-y-5"
          >
            <h3 className="font-display text-base font-bold text-vx-heading">
              {title}
            </h3>

            {PALETTE_GROUPS.map((group) => (
              <div key={group.role} className="space-y-2.5 border-t border-vx-divider pt-3 first:border-t-0 first:pt-0">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-vx-heading">
                    {group.role}
                  </span>
                  <span className="text-[11px] text-vx-muted">{group.intent}</span>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  {group.fields.map(({ key: fieldKey, label }) => {
                    const value = designSystem[key][fieldKey];
                    return (
                      <label key={fieldKey} className="block">
                        <span className={labelCls}>{label}</span>
                        <div className="flex items-center gap-2">
                          <input
                            type="color"
                            value={/^#[0-9A-F]{6}$/i.test(value) ? value : "#000000"}
                            onChange={(e) => updatePalette(key, fieldKey, e.target.value)}
                            className="h-8 w-10 border border-vx-input-border bg-vx-surface cursor-pointer p-0.5"
                          />
                          <input
                            type="text"
                            value={value}
                            maxLength={7}
                            onChange={(e) => updatePalette(key, fieldKey, e.target.value)}
                            className={`${inputCls} font-mono uppercase`}
                          />
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        ))}
      </div>

      {/* Live WCAG 2.1 Contrast Verification */}
      <div className="border border-vx-divider bg-vx-surface p-5 space-y-4">
        <div>
          <h3 className="font-display text-base font-bold text-vx-heading">
            WCAG 2.1 Contrast Verification
          </h3>
          <p className="text-xs text-vx-muted mt-0.5">
            Real relative-luminance contrast ratios calculated live from your current draft hex tokens. Normal body text targets <strong>AA (≥ 4.5:1)</strong> or <strong>AAA (≥ 7:1)</strong>.
          </p>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {(
            [
              { label: "Editorial Atelier (Light)", pal: designSystem.lightPalette },
              { label: "Cinematic Digital Atelier (Dark)", pal: designSystem.darkPalette },
            ] as const
          ).map(({ label, pal }) => (
            <div key={label} className="border border-vx-divider bg-vx-surface-elevated overflow-x-auto">
              <div className="px-3 py-2 border-b border-vx-divider font-mono text-[10px] uppercase tracking-wider text-vx-heading font-bold">
                {label}
              </div>
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-vx-divider text-left font-mono text-[10px] uppercase text-vx-muted">
                    <th className="px-3 py-2">Token Pair</th>
                    <th className="px-3 py-2">Ratio</th>
                    <th className="px-3 py-2">Grade</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-vx-divider">
                  {CONTRAST_PAIRS.map((pair) => {
                    const ratio = computeContrastRatio(pal[pair.fg], pal[pair.bg]);
                    const grade = evaluateContrastLevel(ratio);
                    return (
                      <tr key={pair.label}>
                        <td className="px-3 py-2 text-vx-text">
                          <span className="inline-flex items-center gap-2">
                            <span
                              className="w-3.5 h-3.5 border border-vx-divider inline-block shrink-0"
                              style={{ backgroundColor: pal[pair.bg], boxShadow: `inset 0 0 0 3px ${pal[pair.fg]}` }}
                              aria-hidden="true"
                            />
                            {pair.label}
                          </span>
                        </td>
                        <td className="px-3 py-2 font-mono text-vx-heading font-bold">
                          {ratio !== null ? `${ratio.toFixed(2)}:1` : "—"}
                        </td>
                        <td className="px-3 py-2">
                          <span className={`inline-block border px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase ${contrastBadgeClass(grade)}`}>
                            {grade}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ))}
        </div>
      </div>

      {/* Honest AI Capabilities Disclosure */}
      <div className="border border-vx-divider bg-vx-surface-elevated p-5 space-y-2">
        <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-vx-heading font-bold">
          AI Generation Status (Honest Disclosure)
        </div>
        <p className="text-xs text-vx-muted leading-relaxed">
          Website Design Studio uses structured, validated section templates — <strong>prompt-based AI page or component generation is not enabled</strong> in this studio, and no external AI credentials are required to edit, preview, or publish themes.
        </p>
        {aiStatus ? (
          <p className="font-mono text-[11px] text-vx-text border-t border-vx-divider pt-2">
            Admin AI Agent status: <strong>{aiStatus.mode}</strong>
            {aiStatus.configured ? ` (${aiStatus.provider})` : " — no external LLM configured; deterministic local analytics only."}
          </p>
        ) : null}
      </div>

      {/* Typography & Layout Controls */}
      <div className="border border-vx-divider bg-vx-surface p-5 space-y-4">
        <h3 className="font-display text-base font-bold text-vx-heading">
          Typography &amp; Layout Rhythm
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className={labelCls}>Heading Font (Allowlisted)</label>
            <select
              value={designSystem.headingFont}
              onChange={(e) =>
                onChange({
                  ...designSystem,
                  headingFont: e.target.value as StudioDesignSystem["headingFont"],
                })
              }
              className={inputCls}
            >
              {STUDIO_ALLOWED_FONTS.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls}>Body Font (Allowlisted)</label>
            <select
              value={designSystem.bodyFont}
              onChange={(e) =>
                onChange({
                  ...designSystem,
                  bodyFont: e.target.value as StudioDesignSystem["bodyFont"],
                })
              }
              className={inputCls}
            >
              {STUDIO_ALLOWED_FONTS.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls}>Heading Weight</label>
            <select
              value={designSystem.headingWeight}
              onChange={(e) =>
                onChange({
                  ...designSystem,
                  headingWeight: e.target.value as StudioDesignSystem["headingWeight"],
                })
              }
              className={inputCls}
            >
              <option value="600">Semibold (600)</option>
              <option value="700">Bold (700)</option>
              <option value="800">Extrabold (800)</option>
            </select>
          </div>
          <div>
            <label className={labelCls}>Body Size (14–18px)</label>
            <input
              type="number"
              min={14}
              max={18}
              value={designSystem.bodySizePx}
              onChange={(e) =>
                onChange({
                  ...designSystem,
                  bodySizePx: Math.min(18, Math.max(14, Number(e.target.value) || 15)),
                })
              }
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Max Content Width</label>
            <select
              value={designSystem.maxPageWidth}
              onChange={(e) =>
                onChange({
                  ...designSystem,
                  maxPageWidth: e.target.value as StudioDesignSystem["maxPageWidth"],
                })
              }
              className={inputCls}
            >
              <option value="1280px">1280px</option>
              <option value="1440px">1440px</option>
              <option value="1536px">1536px</option>
            </select>
          </div>
          <div>
            <label className={labelCls}>Section Spacing</label>
            <select
              value={designSystem.sectionSpacing}
              onChange={(e) =>
                onChange({
                  ...designSystem,
                  sectionSpacing: e.target.value as StudioDesignSystem["sectionSpacing"],
                })
              }
              className={inputCls}
            >
              <option value="compact">Compact</option>
              <option value="balanced">Balanced</option>
              <option value="spacious">Spacious</option>
            </select>
          </div>
          <div>
            <label className={labelCls}>Button Style</label>
            <select
              value={designSystem.buttonVariant}
              onChange={(e) =>
                onChange({
                  ...designSystem,
                  buttonVariant: e.target.value as StudioDesignSystem["buttonVariant"],
                })
              }
              className={inputCls}
            >
              <option value="sharp">Sharp</option>
              <option value="rounded">Rounded</option>
              <option value="outline">Outline</option>
            </select>
          </div>
          <div>
            <label className={labelCls}>Card Corner Radius</label>
            <select
              value={String(designSystem.cardRadiusPx)}
              onChange={(e) =>
                onChange({
                  ...designSystem,
                  cardRadiusPx: Number(e.target.value) as 0 | 8 | 12 | 16,
                })
              }
              className={inputCls}
            >
              <option value="0">0px (Sharp)</option>
              <option value="8">8px</option>
              <option value="12">12px</option>
              <option value="16">16px</option>
            </select>
          </div>
        </div>
      </div>

      {/* Read-Only Protected VYBEX Invariants */}
      <div className="border border-vx-divider bg-vx-surface-elevated p-5 space-y-3">
        <div className="flex items-center gap-2 text-vx-heading font-mono text-xs uppercase tracking-[0.18em] font-bold">
          <Lock className="w-3.5 h-3.5" /> Protected VYBEX Design Invariants (Read-Only)
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs font-mono">
          {[
            { label: "Black Tee Stage BG", val: PROTECTED_DESIGN_INVARIANTS.blackTeeStageBg },
            { label: "Black Tee Stage Border", val: PROTECTED_DESIGN_INVARIANTS.blackTeeStageBorder },
            { label: "White Tee Stage BG", val: PROTECTED_DESIGN_INVARIANTS.whiteTeeStageBg },
            { label: "White Tee Stage Border", val: PROTECTED_DESIGN_INVARIANTS.whiteTeeStageBorder },
            { label: "Wooden Closet Heading", val: PROTECTED_DESIGN_INVARIANTS.woodenClosetHeading },
            { label: "Wooden Closet Selection", val: PROTECTED_DESIGN_INVARIANTS.woodenClosetSelection },
          ].map((inv) => (
            <div
              key={inv.label}
              className="flex items-center justify-between border border-vx-divider bg-vx-surface px-3 py-2"
            >
              <span className="text-vx-muted">{inv.label}</span>
              <span className="inline-flex items-center gap-2 text-vx-text font-bold">
                <span
                  className="w-3 h-3 border border-vx-divider"
                  style={{ backgroundColor: inv.val }}
                />
                {inv.val}
              </span>
            </div>
          ))}
          <div className="flex items-center justify-between border border-vx-divider bg-vx-surface px-3 py-2">
            <span className="text-vx-muted">StarBorder Shine Accent</span>
            <span className="text-vx-heading font-bold">
              {PROTECTED_DESIGN_INVARIANTS.starBorderPinkLocked ? "StarBorder Only" : "Unlocked"}
            </span>
          </div>
          <div className="flex items-center justify-between border border-vx-divider bg-vx-surface px-3 py-2">
            <span className="text-vx-muted">Navbar Sign Up Button</span>
            <span className="text-vx-heading font-bold">Forbidden</span>
          </div>
          <div className="flex items-center justify-between border border-vx-divider bg-vx-surface px-3 py-2">
            <span className="text-vx-muted">Bulk Order Minimum</span>
            <span className="text-vx-heading font-bold">
              {PROTECTED_DESIGN_INVARIANTS.bulkMinimumTotalShirts} shirts total
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── 2. Header & Footer Panel ────────────────────────────────────────

export function ChromePanel({
  chrome,
  assets,
  onChange,
}: {
  chrome: WebsiteStudioConfig["chrome"];
  assets: StudioAssetRecord[];
  onChange: (next: WebsiteStudioConfig["chrome"]) => void;
}) {
  return (
    <div className="p-6 max-w-5xl space-y-8">
      <div className="border-b border-vx-divider pb-4">
        <h2 className="font-display text-2xl font-bold text-vx-heading">
          Header, Announcement &amp; Footer
        </h2>
        <p className="text-xs text-vx-muted mt-1">
          Changes take effect on the live website only after publishing. Sign Up links are blocked in the Navbar.
        </p>
      </div>

      {/* Brand & Announcement */}
      <div className="border border-vx-divider bg-vx-surface p-5 space-y-4">
        <h3 className="font-display text-base font-bold text-vx-heading">
          Brand &amp; Announcement Bar
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className={labelCls}>Logo Wordmark</label>
            <input
              type="text"
              value={chrome.logoText}
              maxLength={32}
              onChange={(e) => onChange({ ...chrome, logoText: e.target.value })}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Logo Asset (Optional)</label>
            <select
              value={chrome.logoAssetId ?? ""}
              onChange={(e) =>
                onChange({ ...chrome, logoAssetId: e.target.value || null })
              }
              className={inputCls}
            >
              <option value="">Text only</option>
              {assets.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.originalName}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls}>Header Layout</label>
            <select
              value={chrome.headerLayout}
              onChange={(e) =>
                onChange({
                  ...chrome,
                  headerLayout: e.target.value as "centered" | "split",
                })
              }
              className={inputCls}
            >
              <option value="centered">Centered</option>
              <option value="split">Split</option>
            </select>
          </div>
        </div>

        <div className="border-t border-vx-divider pt-4 space-y-3">
          <label className="inline-flex items-center gap-2 text-xs font-mono text-vx-text cursor-pointer">
            <input
              type="checkbox"
              checked={chrome.announcement.enabled}
              onChange={(e) =>
                onChange({
                  ...chrome,
                  announcement: { ...chrome.announcement, enabled: e.target.checked },
                })
              }
              className="accent-vx-accent"
            />
            Show Announcement Bar above Navbar
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className={labelCls}>Announcement Text</label>
              <input
                type="text"
                value={chrome.announcement.text}
                maxLength={160}
                onChange={(e) =>
                  onChange({
                    ...chrome,
                    announcement: { ...chrome.announcement, text: e.target.value },
                  })
                }
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Link URL</label>
              <input
                type="text"
                value={chrome.announcement.href}
                placeholder="/bulk-orders"
                onChange={(e) =>
                  onChange({
                    ...chrome,
                    announcement: { ...chrome.announcement, href: e.target.value },
                  })
                }
                className={inputCls}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Nav Links (with Sign Up guard) */}
      <div className="border border-vx-divider bg-vx-surface p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-base font-bold text-vx-heading">
            Navigation Items (No Sign Up Allowed)
          </h3>
          {chrome.navLinks.length < 8 && (
            <button
              type="button"
              onClick={() =>
                onChange({
                  ...chrome,
                  navLinks: [
                    ...chrome.navLinks,
                    {
                      id: `nav_${Date.now().toString(36)}`,
                      label: "Bulk Orders",
                      href: "/bulk-orders",
                      visible: true,
                    },
                  ],
                })
              }
              className="inline-flex items-center gap-1 border border-vx-input-border px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider text-vx-text hover:bg-vx-surface-elevated"
            >
              <Plus className="w-3 h-3" /> Add Nav Link
            </button>
          )}
        </div>
        <div className="space-y-2">
          {chrome.navLinks.map((link, idx) => {
            const forbidden = isForbiddenNavbarSignUpItem(link.label, link.href);
            return (
              <div key={link.id} className="space-y-1">
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                  <input
                    type="text"
                    value={link.label}
                    onChange={(e) => {
                      const next = [...chrome.navLinks];
                      next[idx] = { ...link, label: e.target.value };
                      onChange({ ...chrome, navLinks: next });
                    }}
                    className={`${inputCls} sm:col-span-4`}
                  />
                  <input
                    type="text"
                    value={link.href}
                    onChange={(e) => {
                      const next = [...chrome.navLinks];
                      next[idx] = { ...link, href: e.target.value };
                      onChange({ ...chrome, navLinks: next });
                    }}
                    className={`${inputCls} sm:col-span-5 font-mono`}
                  />
                  <label className="sm:col-span-2 inline-flex items-center gap-1.5 text-xs font-mono text-vx-muted cursor-pointer">
                    <input
                      type="checkbox"
                      checked={link.visible}
                      onChange={(e) => {
                        const next = [...chrome.navLinks];
                        next[idx] = { ...link, visible: e.target.checked };
                        onChange({ ...chrome, navLinks: next });
                      }}
                      className="accent-vx-accent"
                    />
                    Visible
                  </label>
                  <button
                    type="button"
                    aria-label="Remove nav link"
                    onClick={() =>
                      onChange({
                        ...chrome,
                        navLinks: chrome.navLinks.filter((x) => x.id !== link.id),
                      })
                    }
                    className="sm:col-span-1 text-vx-muted hover:text-red-600 dark:hover:text-red-400 justify-self-end"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                {forbidden && (
                  <p className="font-mono text-[11px] text-red-700 dark:text-red-400">
                    Blocked: Sign Up / Register links are forbidden in the VYBEX Navbar.
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Footer Config */}
      <div className="border border-vx-divider bg-vx-surface p-5 space-y-4">
        <h3 className="font-display text-base font-bold text-vx-heading">
          Footer Content &amp; Links
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className={labelCls}>Footer Tagline</label>
            <textarea
              rows={2}
              value={chrome.footer.tagline}
              maxLength={260}
              onChange={(e) =>
                onChange({
                  ...chrome,
                  footer: { ...chrome.footer, tagline: e.target.value },
                })
              }
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Copyright Note</label>
            <input
              type="text"
              value={chrome.footer.copyrightNote}
              maxLength={140}
              onChange={(e) =>
                onChange({
                  ...chrome,
                  footer: { ...chrome.footer, copyrightNote: e.target.value },
                })
              }
              className={inputCls}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
          {chrome.footer.columns.map((col, colIdx) => (
            <div
              key={col.id}
              className="border border-vx-divider bg-vx-surface-elevated p-3 space-y-2"
            >
              <input
                type="text"
                value={col.heading}
                onChange={(e) => {
                  const cols = [...chrome.footer.columns];
                  cols[colIdx] = { ...col, heading: e.target.value };
                  onChange({ ...chrome, footer: { ...chrome.footer, columns: cols } });
                }}
                className={`${inputCls} font-bold`}
              />
              {col.links.map((lk, lkIdx) => (
                <div key={lk.id} className="flex items-center gap-1">
                  <input
                    type="text"
                    value={lk.label}
                    onChange={(e) => {
                      const cols = [...chrome.footer.columns];
                      const links = [...col.links];
                      links[lkIdx] = { ...lk, label: e.target.value };
                      cols[colIdx] = { ...col, links };
                      onChange({
                        ...chrome,
                        footer: { ...chrome.footer, columns: cols },
                      });
                    }}
                    className={inputCls}
                  />
                  <input
                    type="text"
                    value={lk.href}
                    onChange={(e) => {
                      const cols = [...chrome.footer.columns];
                      const links = [...col.links];
                      links[lkIdx] = { ...lk, href: e.target.value };
                      cols[colIdx] = { ...col, links };
                      onChange({
                        ...chrome,
                        footer: { ...chrome.footer, columns: cols },
                      });
                    }}
                    className={`${inputCls} font-mono`}
                  />
                  <button
                    type="button"
                    aria-label="Remove footer link"
                    onClick={() => {
                      const cols = [...chrome.footer.columns];
                      cols[colIdx] = {
                        ...col,
                        links: col.links.filter((x) => x.id !== lk.id),
                      };
                      onChange({
                        ...chrome,
                        footer: { ...chrome.footer, columns: cols },
                      });
                    }}
                    className="text-vx-muted hover:text-red-600 shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
              {col.links.length < 10 && (
                <button
                  type="button"
                  onClick={() => {
                    const cols = [...chrome.footer.columns];
                    cols[colIdx] = {
                      ...col,
                      links: [
                        ...col.links,
                        {
                          id: `fl_${Date.now().toString(36)}`,
                          label: "New Link",
                          href: "/shop",
                        },
                      ],
                    };
                    onChange({
                      ...chrome,
                      footer: { ...chrome.footer, columns: cols },
                    });
                  }}
                  className="font-mono text-[10px] uppercase tracking-wider text-vx-heading hover:underline"
                >
                  + Add Link
                </button>
              )}
            </div>
          ))}
        </div>

        {/* Social Links */}
        <div className="border-t border-vx-divider pt-4 space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-vx-heading font-bold">
              Social Links
            </span>
            {chrome.footer.socialLinks.length < 6 && (
              <button
                type="button"
                onClick={() =>
                  onChange({
                    ...chrome,
                    footer: {
                      ...chrome.footer,
                      socialLinks: [
                        ...chrome.footer.socialLinks,
                        {
                          id: `soc_${Date.now().toString(36)}`,
                          platform: "instagram",
                          label: "Instagram",
                          href: "https://instagram.com/",
                        },
                      ],
                    },
                  })
                }
                className="font-mono text-[10px] uppercase tracking-wider text-vx-heading hover:underline"
              >
                + Add Social
              </button>
            )}
          </div>
          {chrome.footer.socialLinks.map((soc, i) => (
            <div key={soc.id} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
              <select
                value={soc.platform}
                onChange={(e) => {
                  const next = [...chrome.footer.socialLinks];
                  next[i] = {
                    ...soc,
                    platform: e.target.value as typeof soc.platform,
                  };
                  onChange({ ...chrome, footer: { ...chrome.footer, socialLinks: next } });
                }}
                className={`${inputCls} sm:col-span-2`}
              >
                <option value="instagram">Instagram</option>
                <option value="x">X</option>
                <option value="youtube">YouTube</option>
                <option value="whatsapp">WhatsApp</option>
                <option value="linkedin">LinkedIn</option>
              </select>
              <input
                type="text"
                value={soc.label}
                onChange={(e) => {
                  const next = [...chrome.footer.socialLinks];
                  next[i] = { ...soc, label: e.target.value };
                  onChange({ ...chrome, footer: { ...chrome.footer, socialLinks: next } });
                }}
                className={`${inputCls} sm:col-span-3`}
              />
              <input
                type="text"
                value={soc.href}
                placeholder="https://..."
                onChange={(e) => {
                  const next = [...chrome.footer.socialLinks];
                  next[i] = { ...soc, href: e.target.value };
                  onChange({ ...chrome, footer: { ...chrome.footer, socialLinks: next } });
                }}
                className={`${inputCls} sm:col-span-6 font-mono`}
              />
              <button
                type="button"
                onClick={() =>
                  onChange({
                    ...chrome,
                    footer: {
                      ...chrome.footer,
                      socialLinks: chrome.footer.socialLinks.filter((x) => x.id !== soc.id),
                    },
                  })
                }
                className="sm:col-span-1 text-vx-muted hover:text-red-600 justify-self-end"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ── 3. Media Library Panel ──────────────────────────────────────────

export function MediaPanel({
  assets,
  onAssetsChange,
}: {
  assets: StudioAssetRecord[];
  onAssetsChange: (next: StudioAssetRecord[]) => void;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [altText, setAltText] = useState("");
  const [folder, setFolder] = useState("general");
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  async function handleUpload(e: React.FormEvent) {
    e.preventDefault();
    if (!file) {
      setError("Please select a PNG, JPEG, WebP, or SVG file first.");
      return;
    }
    setUploading(true);
    setError(null);
    setStatus(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("altText", altText);
      fd.append("folder", folder);
      const res = await fetch("/api/admin/website-studio/assets", {
        method: "POST",
        body: fd,
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setError(json.error || "Upload failed.");
      } else {
        onAssetsChange([json.data.asset, ...assets]);
        setFile(null);
        setAltText("");
        setStatus("Asset uploaded and sanitized.");
      }
    } catch {
      setError("Network error during upload.");
    } finally {
      setUploading(false);
    }
  }

  async function handleUpdateAlt(asset: StudioAssetRecord, nextAlt: string) {
    const res = await fetch(`/api/admin/website-studio/assets/${asset.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ altText: nextAlt }),
    });
    const json = await res.json();
    if (res.ok && json.ok) {
      onAssetsChange(assets.map((a) => (a.id === asset.id ? json.data.asset : a)));
      setStatus("Asset metadata updated.");
    } else {
      setError(json.error || "Failed to update asset.");
    }
  }

  async function handleDelete(assetId: string) {
    setError(null);
    setStatus(null);
    const res = await fetch(`/api/admin/website-studio/assets/${assetId}`, {
      method: "DELETE",
    });
    const json = await res.json();
    if (!res.ok || !json.ok) {
      setError(json.error || "Cannot delete asset.");
    } else {
      onAssetsChange(assets.filter((a) => a.id !== assetId));
      setConfirmDeleteId(null);
      setStatus("Asset removed from library.");
    }
  }

  return (
    <div className="p-6 max-w-6xl space-y-6">
      <div className="border-b border-vx-divider pb-4">
        <h2 className="font-display text-2xl font-bold text-vx-heading">
          Studio Media Library
        </h2>
        <p className="text-xs text-vx-muted mt-1">
          Upload PNG, JPEG, WebP, or sanitized SVG assets (max 5 MB). Stored isolated from customer artwork uploads.
        </p>
      </div>

      <form
        onSubmit={handleUpload}
        className="border border-vx-divider bg-vx-surface p-5 grid grid-cols-1 md:grid-cols-12 gap-4 items-end"
      >
        <div className="md:col-span-4">
          <label className={labelCls}>Image File</label>
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp,image/svg+xml"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            className={inputCls}
          />
        </div>
        <div className="md:col-span-4">
          <label className={labelCls}>Alt Text</label>
          <input
            type="text"
            value={altText}
            maxLength={200}
            placeholder="Describe image for accessibility"
            onChange={(e) => setAltText(e.target.value)}
            className={inputCls}
          />
        </div>
        <div className="md:col-span-2">
          <label className={labelCls}>Folder</label>
          <input
            type="text"
            value={folder}
            maxLength={60}
            onChange={(e) => setFolder(e.target.value)}
            className={inputCls}
          />
        </div>
        <div className="md:col-span-2">
          <button
            type="submit"
            disabled={uploading}
            className="w-full inline-flex items-center justify-center gap-1.5 bg-vx-accent text-vx-accent-ink px-4 py-2 font-mono text-xs font-bold uppercase tracking-wider disabled:opacity-50"
          >
            <Upload className="w-3.5 h-3.5" />
            {uploading ? "Uploading…" : "Upload"}
          </button>
        </div>
      </form>

      {error && (
        <div className="border border-red-600/50 bg-red-50 dark:bg-red-950/30 px-4 py-2.5 text-xs text-red-700 dark:text-red-300 font-mono">
          {error}
        </div>
      )}
      {status && (
        <div className="border border-vx-divider bg-vx-surface-elevated px-4 py-2.5 text-xs text-vx-heading font-mono">
          {status}
        </div>
      )}

      {assets.length === 0 ? (
        <div className="border border-dashed border-vx-input-border p-10 text-center text-xs font-mono text-vx-muted">
          No Studio assets uploaded yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {assets.map((asset) => (
            <div
              key={asset.id}
              className="border border-vx-divider bg-vx-surface flex flex-col"
            >
              <div className="h-40 bg-vx-surface-elevated border-b border-vx-divider overflow-hidden flex items-center justify-center">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`/api/website-studio/assets/${asset.id}`}
                  alt={asset.altText || asset.originalName}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-3 space-y-2 flex-1 flex flex-col justify-between">
                <div className="space-y-1">
                  <div className="font-mono text-xs font-bold text-vx-text truncate">
                    {asset.originalName}
                  </div>
                  <div className="font-mono text-[10px] text-vx-muted">
                    {asset.mimeType} · {(asset.sizeBytes / 1024).toFixed(1)} KB
                    {asset.width && asset.height ? ` · ${asset.width}×${asset.height}` : ""}
                  </div>
                  <input
                    type="text"
                    defaultValue={asset.altText}
                    placeholder="Alt text..."
                    onBlur={(e) => {
                      if (e.target.value !== asset.altText) {
                        void handleUpdateAlt(asset, e.target.value);
                      }
                    }}
                    className={inputCls}
                  />
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-vx-divider">
                  <span className="font-mono text-[10px] uppercase text-vx-muted">
                    {asset.folder}
                  </span>
                  {confirmDeleteId === asset.id ? (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void handleDelete(asset.id)}
                        className="font-mono text-[10px] font-bold text-red-700 dark:text-red-400 uppercase"
                      >
                        Confirm
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="font-mono text-[10px] text-vx-muted uppercase"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(asset.id)}
                      className="inline-flex items-center gap-1 font-mono text-[10px] text-vx-muted hover:text-red-600 uppercase"
                    >
                      <Trash2 className="w-3 h-3" /> Delete
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ── 4. SEO Panel ────────────────────────────────────────────────────

export function SeoPanel({
  page,
  assets,
  onChange,
}: {
  page: StudioPageConfig;
  assets: StudioAssetRecord[];
  onChange: (nextSeo: StudioPageConfig["seo"]) => void;
}) {
  const { seo } = page;
  return (
    <div className="p-6 max-w-3xl space-y-6">
      <div className="border-b border-vx-divider pb-4">
        <h2 className="font-display text-2xl font-bold text-vx-heading">
          SEO Metadata — {page.title}
        </h2>
        <p className="font-mono text-xs text-vx-muted mt-1">Route: {page.route}</p>
      </div>

      <div className="border border-vx-divider bg-vx-surface p-5 space-y-4">
        <div>
          <label className={labelCls}>Meta Title ({seo.metaTitle.length}/120)</label>
          <input
            type="text"
            value={seo.metaTitle}
            maxLength={120}
            onChange={(e) => onChange({ ...seo, metaTitle: e.target.value })}
            className={inputCls}
          />
        </div>
        <div>
          <label className={labelCls}>
            Meta Description ({seo.metaDescription.length}/260)
          </label>
          <textarea
            rows={3}
            value={seo.metaDescription}
            maxLength={260}
            onChange={(e) => onChange({ ...seo, metaDescription: e.target.value })}
            className={inputCls}
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className={labelCls}>Canonical Path</label>
            <input
              type="text"
              value={seo.canonicalPath}
              onChange={(e) => onChange({ ...seo, canonicalPath: e.target.value })}
              className={`${inputCls} font-mono`}
            />
          </div>
          <div>
            <label className={labelCls}>Open Graph Image Asset</label>
            <select
              value={seo.ogImageAssetId ?? ""}
              onChange={(e) =>
                onChange({ ...seo, ogImageAssetId: e.target.value || null })
              }
              className={inputCls}
            >
              <option value="">Default</option>
              {assets.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.originalName}
                </option>
              ))}
            </select>
          </div>
        </div>
        <label className="inline-flex items-center gap-2 text-xs font-mono text-vx-text cursor-pointer pt-1">
          <input
            type="checkbox"
            checked={seo.noIndex}
            onChange={(e) => onChange({ ...seo, noIndex: e.target.checked })}
            className="accent-vx-accent"
          />
          Set noindex (hide this page from search engines)
        </label>
      </div>
    </div>
  );
}

// ── 5. Version History Panel ────────────────────────────────────────

export interface VersionSummary {
  id: string;
  version: number;
  note: string;
  publishedByEmail: string;
  publishedAt: string;
}

export function VersionsPanel({
  versions,
  onRestore,
  busy,
}: {
  versions: VersionSummary[];
  onRestore: (versionId: string) => void;
  busy: boolean;
}) {
  const [confirmId, setConfirmId] = useState<string | null>(null);

  return (
    <div className="p-6 max-w-4xl space-y-6">
      <div className="border-b border-vx-divider pb-4">
        <h2 className="font-display text-2xl font-bold text-vx-heading">
          Published Version History
        </h2>
        <p className="text-xs text-vx-muted mt-1">
          Restoring a version loads it into your Draft safely — it will not affect the live site until you explicitly publish.
        </p>
      </div>

      {versions.length === 0 ? (
        <div className="border border-dashed border-vx-input-border p-10 text-center text-xs font-mono text-vx-muted">
          No published snapshots yet. Publish your first update to begin tracking history.
        </div>
      ) : (
        <div className="border border-vx-divider bg-vx-surface divide-y divide-vx-divider">
          {versions.map((v, idx) => (
            <div
              key={v.id}
              className="p-4 flex flex-wrap items-center justify-between gap-4"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2 font-mono text-xs">
                  <span className="font-bold text-vx-heading">v{v.version}</span>
                  {idx === 0 && (
                    <span className="border border-vx-accent px-1.5 py-0.5 text-[10px] uppercase tracking-wider text-vx-heading">
                      Live
                    </span>
                  )}
                  <span className="text-vx-text">{v.note}</span>
                </div>
                <div className="font-mono text-[11px] text-vx-muted">
                  {new Date(v.publishedAt).toLocaleString()} · {v.publishedByEmail}
                </div>
              </div>
              <div>
                {confirmId === v.id ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        setConfirmId(null);
                        onRestore(v.id);
                      }}
                      className="bg-vx-accent text-vx-accent-ink px-3 py-1.5 font-mono text-[11px] font-bold uppercase tracking-wider disabled:opacity-50"
                    >
                      Confirm Restore
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmId(null)}
                      className="border border-vx-input-border px-3 py-1.5 font-mono text-[11px] uppercase text-vx-muted"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setConfirmId(v.id)}
                    className="inline-flex items-center gap-1.5 border border-vx-input-border px-3 py-1.5 font-mono text-[11px] uppercase tracking-wider text-vx-text hover:bg-vx-surface-elevated disabled:opacity-50"
                  >
                    <RotateCcw className="w-3 h-3" /> Restore to Draft
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
