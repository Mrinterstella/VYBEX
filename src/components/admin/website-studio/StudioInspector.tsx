"use client";

import React from "react";
import { Plus, Trash2 } from "lucide-react";
import type {
  StudioAssetRecord,
  StudioSection,
} from "@/lib/website-studio";

interface StudioInspectorProps {
  section: StudioSection | null;
  assets: StudioAssetRecord[];
  onChange: (updated: StudioSection) => void;
}

const inputCls =
  "w-full bg-vx-surface border border-vx-input-border px-3 py-2 text-xs text-vx-text placeholder:text-vx-muted focus:outline-none focus:ring-2 focus:ring-vx-accent";
const labelCls =
  "block font-mono text-[10px] uppercase tracking-[0.16em] text-vx-muted mb-1";

export function StudioInspector({
  section,
  assets,
  onChange,
}: StudioInspectorProps) {
  if (!section) {
    return (
      <div className="p-5 text-xs text-vx-muted leading-relaxed">
        Select a section from the structure list or click directly inside the preview canvas to inspect and edit its content.
      </div>
    );
  }

  const updateData = (patch: Partial<StudioSection["data"]>) => {
    onChange({
      ...section,
      data: { ...section.data, ...patch },
    });
  };

  const supportsItems =
    section.type === "values_grid" ||
    section.type === "spec_strip" ||
    section.type === "featured_collections" ||
    section.type === "faq_list";

  const supportsImage =
    section.type === "hero_banner" || section.type === "image_split";

  const items = section.data.items ?? [];

  return (
    <div className="p-4 space-y-5 overflow-y-auto h-full">
      <div className="border-b border-vx-divider pb-3">
        <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-vx-muted">
          {section.type.replace(/_/g, " ")}
        </div>
        <h3 className="font-display text-sm font-bold text-vx-heading mt-0.5">
          {section.label}
        </h3>
      </div>

      {/* Identity & Layout */}
      <div className="space-y-3">
        <div>
          <label className={labelCls}>Section Label (Internal)</label>
          <input
            type="text"
            value={section.label}
            maxLength={80}
            onChange={(e) => onChange({ ...section, label: e.target.value })}
            className={inputCls}
          />
        </div>

        <div className="grid grid-cols-3 gap-2">
          <div>
            <label className={labelCls}>Align</label>
            <select
              value={section.alignment}
              onChange={(e) =>
                onChange({
                  ...section,
                  alignment: e.target.value as StudioSection["alignment"],
                })
              }
              className={inputCls}
            >
              <option value="left">Left</option>
              <option value="center">Center</option>
            </select>
          </div>
          <div>
            <label className={labelCls}>Spacing</label>
            <select
              value={section.spacing}
              onChange={(e) =>
                onChange({
                  ...section,
                  spacing: e.target.value as StudioSection["spacing"],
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
            <label className={labelCls}>Tone</label>
            <select
              value={section.tone}
              onChange={(e) =>
                onChange({
                  ...section,
                  tone: e.target.value as StudioSection["tone"],
                })
              }
              className={inputCls}
            >
              <option value="canvas">Canvas</option>
              <option value="surface">Surface</option>
              <option value="elevated">Elevated</option>
              <option value="accent">Accent</option>
            </select>
          </div>
        </div>

        {/* Device visibility */}
        <div>
          <span className={labelCls}>Device Visibility</span>
          <div className="flex items-center gap-4 pt-1 text-xs font-mono text-vx-text">
            {(["desktop", "tablet", "mobile"] as const).map((bp) => (
              <label key={bp} className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={section.visibility[bp]}
                  onChange={(e) =>
                    onChange({
                      ...section,
                      visibility: {
                        ...section.visibility,
                        [bp]: e.target.checked,
                      },
                    })
                  }
                  className="accent-vx-accent"
                />
                <span className="capitalize">{bp}</span>
              </label>
            ))}
          </div>
        </div>
      </div>

      {/* Text Content */}
      <div className="space-y-3 border-t border-vx-divider pt-4">
        <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-vx-heading font-bold">
          Content
        </div>

        <div>
          <label className={labelCls}>Eyebrow</label>
          <input
            type="text"
            value={section.data.eyebrow ?? ""}
            maxLength={120}
            onChange={(e) => updateData({ eyebrow: e.target.value })}
            className={inputCls}
          />
        </div>

        <div>
          <label className={labelCls}>Heading</label>
          <input
            type="text"
            value={section.data.heading ?? ""}
            maxLength={200}
            onChange={(e) => updateData({ heading: e.target.value })}
            className={inputCls}
          />
        </div>

        <div>
          <label className={labelCls}>Subheading</label>
          <input
            type="text"
            value={section.data.subheading ?? ""}
            maxLength={400}
            onChange={(e) => updateData({ subheading: e.target.value })}
            className={inputCls}
          />
        </div>

        {section.type !== "featured_products" && (
          <div>
            <label className={labelCls}>Body Copy</label>
            <textarea
              rows={4}
              value={section.data.body ?? ""}
              maxLength={3000}
              onChange={(e) => updateData({ body: e.target.value })}
              className={inputCls}
            />
          </div>
        )}

        {section.type === "featured_products" && (
          <div>
            <label className={labelCls}>Max Products (1–12)</label>
            <input
              type="number"
              min={1}
              max={12}
              value={section.data.maxItems ?? 4}
              onChange={(e) =>
                updateData({
                  maxItems: Math.min(12, Math.max(1, Number(e.target.value) || 4)),
                })
              }
              className={inputCls}
            />
          </div>
        )}
      </div>

      {/* CTAs */}
      {section.type !== "spec_strip" && section.type !== "faq_list" && (
        <div className="space-y-3 border-t border-vx-divider pt-4">
          <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-vx-heading font-bold">
            Action Buttons
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className={labelCls}>Primary Label</label>
              <input
                type="text"
                value={section.data.primaryCtaLabel ?? ""}
                maxLength={60}
                onChange={(e) => updateData({ primaryCtaLabel: e.target.value })}
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Primary URL</label>
              <input
                type="text"
                value={section.data.primaryCtaHref ?? ""}
                placeholder="/bulk-orders"
                onChange={(e) => updateData({ primaryCtaHref: e.target.value })}
                className={inputCls}
              />
            </div>
          </div>
          {section.type !== "featured_products" && (
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className={labelCls}>Secondary Label</label>
                <input
                  type="text"
                  value={section.data.secondaryCtaLabel ?? ""}
                  maxLength={60}
                  onChange={(e) => updateData({ secondaryCtaLabel: e.target.value })}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Secondary URL</label>
                <input
                  type="text"
                  value={section.data.secondaryCtaHref ?? ""}
                  placeholder="/contact"
                  onChange={(e) => updateData({ secondaryCtaHref: e.target.value })}
                  className={inputCls}
                />
              </div>
            </div>
          )}
        </div>
      )}

      {/* Image asset controls */}
      {supportsImage && (
        <div className="space-y-3 border-t border-vx-divider pt-4">
          <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-vx-heading font-bold">
            Media Asset
          </div>
          <div>
            <label className={labelCls}>Select Uploaded Asset</label>
            <select
              value={section.data.assetId ?? ""}
              onChange={(e) => updateData({ assetId: e.target.value || null })}
              className={inputCls}
            >
              <option value="">None</option>
              {assets.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.originalName} ({a.width && a.height ? `${a.width}×${a.height}` : "SVG"})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls}>Alt Text</label>
            <input
              type="text"
              value={section.data.altText ?? ""}
              maxLength={200}
              onChange={(e) => updateData({ altText: e.target.value })}
              className={inputCls}
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className={labelCls}>Focal Position</label>
              <select
                value={section.data.imagePosition ?? "center"}
                onChange={(e) =>
                  updateData({
                    imagePosition: e.target.value as "center" | "top" | "bottom",
                  })
                }
                className={inputCls}
              >
                <option value="center">Center</option>
                <option value="top">Top</option>
                <option value="bottom">Bottom</option>
              </select>
            </div>
            {section.type === "image_split" && (
              <div>
                <label className={labelCls}>Image Side</label>
                <select
                  value={section.data.imageSide ?? "right"}
                  onChange={(e) =>
                    updateData({
                      imageSide: e.target.value as "left" | "right",
                    })
                  }
                  className={inputCls}
                >
                  <option value="right">Right</option>
                  <option value="left">Left</option>
                </select>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Structured Items List */}
      {supportsItems && (
        <div className="space-y-3 border-t border-vx-divider pt-4">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-vx-heading font-bold">
              Items ({items.length})
            </span>
            <button
              type="button"
              onClick={() =>
                updateData({
                  items: [
                    ...items,
                    {
                      id: `it_${Date.now().toString(36)}`,
                      title: "New item",
                      body: "Description text",
                    },
                  ],
                })
              }
              className="inline-flex items-center gap-1 border border-vx-input-border px-2 py-1 font-mono text-[10px] uppercase tracking-wider text-vx-text hover:bg-vx-surface-elevated"
            >
              <Plus className="w-3 h-3" /> Add
            </button>
          </div>

          <div className="space-y-3">
            {items.map((item, idx) => (
              <div
                key={item.id}
                className="border border-vx-divider bg-vx-surface-elevated p-3 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] uppercase text-vx-muted">
                    Item {idx + 1}
                  </span>
                  <button
                    type="button"
                    aria-label={`Remove item ${idx + 1}`}
                    onClick={() =>
                      updateData({
                        items: items.filter((x) => x.id !== item.id),
                      })
                    }
                    className="text-vx-muted hover:text-red-600 dark:hover:text-red-400"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <input
                  type="text"
                  value={item.title}
                  placeholder="Title / Question"
                  onChange={(e) => {
                    const next = [...items];
                    next[idx] = { ...item, title: e.target.value };
                    updateData({ items: next });
                  }}
                  className={inputCls}
                />
                <textarea
                  rows={2}
                  value={item.body}
                  placeholder="Body / Answer / Value"
                  onChange={(e) => {
                    const next = [...items];
                    next[idx] = { ...item, body: e.target.value };
                    updateData({ items: next });
                  }}
                  className={inputCls}
                />
                {section.type === "spec_strip" && (
                  <input
                    type="text"
                    value={item.meta ?? ""}
                    placeholder="Small note (optional)"
                    onChange={(e) => {
                      const next = [...items];
                      next[idx] = { ...item, meta: e.target.value };
                      updateData({ items: next });
                    }}
                    className={inputCls}
                  />
                )}
                {section.type === "featured_collections" && (
                  <>
                    <input
                      type="text"
                      value={item.href ?? ""}
                      placeholder="Link URL (e.g. /preset-designs)"
                      onChange={(e) => {
                        const next = [...items];
                        next[idx] = { ...item, href: e.target.value };
                        updateData({ items: next });
                      }}
                      className={inputCls}
                    />
                    <select
                      value={item.assetId ?? ""}
                      onChange={(e) => {
                        const next = [...items];
                        next[idx] = { ...item, assetId: e.target.value || null };
                        updateData({ items: next });
                      }}
                      className={inputCls}
                    >
                      <option value="">No card image</option>
                      {assets.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.originalName}
                        </option>
                      ))}
                    </select>
                  </>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
