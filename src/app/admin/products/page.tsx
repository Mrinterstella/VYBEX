"use client";

import { useCallback, useEffect, useState } from "react";

interface ColorRow {
  id: string;
  code: string;
  name: string;
  hex: string;
  isDark: boolean;
  active: boolean;
}

interface FitRow {
  id: string;
  code: string;
  name: string;
  description: string;
  priceDeltaMinor: number;
  active: boolean;
}

interface SizeRow {
  id: string;
  code: string;
  name: string;
  priceDeltaMinor: number;
  active: boolean;
}

interface MeasurementRow {
  id: string;
  chestCm: number;
  lengthCm: number;
  shoulderCm: number;
  sleeveCm: number;
  isPlaceholder: boolean;
  note: string;
  fit: { code: string; name: string };
  size: { code: string };
}

interface VariantRow {
  id: string;
  sku: string;
  priceOverrideMinor: number | null;
  stockQty: number;
  inStock: boolean;
  color: ColorRow;
  fit: FitRow;
  size: SizeRow;
}

interface ProductRow {
  id: string;
  slug: string;
  name: string;
  subtitle: string;
  description: string;
  fabricGsmLabel: string;
  cottonCompositionLabel: string;
  fabricIsPlaceholder: boolean;
  basePriceMinor: number;
  priceIsPlaceholder: boolean;
  active: boolean;
  featured: boolean;
  variants: VariantRow[];
}

export default function AdminProductsPage() {
  const [products, setProducts] = useState<ProductRow[]>([]);
  const [colors, setColors] = useState<ColorRow[]>([]);
  const [fits, setFits] = useState<FitRow[]>([]);
  const [sizes, setSizes] = useState<SizeRow[]>([]);
  const [measurements, setMeasurements] = useState<MeasurementRow[]>([]);
  const [currencySymbol, setCurrencySymbol] = useState("₹");
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"products" | "variants" | "fits" | "measurements">(
    "products"
  );

  const loadCatalog = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/products", { cache: "no-store" });
      const json = await res.json();
      if (res.ok && json.ok && json.data) {
        setProducts(json.data.products ?? []);
        setColors(json.data.colors ?? []);
        setFits(json.data.fits ?? []);
        setSizes(json.data.sizes ?? []);
        setMeasurements(json.data.measurements ?? []);
        setCurrencySymbol(json.data.currencySymbol ?? "₹");
      }
    } catch {
      setError("Failed to load catalog.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCatalog();
  }, [loadCatalog]);

  async function mutate(payload: Record<string, unknown>, okLabel: string) {
    setMessage(null);
    setError(null);
    try {
      const res = await fetch("/api/admin/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json.error || "Update failed");
      }
      setMessage(okLabel);
      await loadCatalog();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save.");
    }
  }

  if (loading) {
    return <div className="p-8 font-mono text-xs text-vx-muted">Loading catalog matrix…</div>;
  }

  return (
    <div className="p-6 sm:p-8 space-y-6 text-vx-text">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-vx-divider pb-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-vx-heading">
            Products, Variants, Fits &amp; Garment Measurements
          </h1>
          <p className="font-mono text-xs text-vx-muted mt-1">
            Configure GSM labels, cotton composition, base prices, stock, fits, sizes, and exact garment cm specs.
          </p>
        </div>
        {message && (
          <span className="font-mono text-xs bg-vx-accent text-vx-accent-ink px-3 py-1 font-bold">
            {message}
          </span>
        )}
      </div>

      {error && (
        <div className="bg-red-500/10 border border-red-500/60 text-red-700 dark:text-red-300 px-4 py-2 text-xs">
          {error}
        </div>
      )}

      {/* Sub-navigation */}
      <div className="flex flex-wrap gap-2 border-b border-vx-divider pb-3">
        {[
          { id: "products", label: `Products (${products.length})` },
          { id: "variants", label: "Variant Stock & Override Pricing" },
          { id: "fits", label: `Colors (${colors.length}), Fits (${fits.length}) & Sizes (${sizes.length})` },
          { id: "measurements", label: `Size Measurements (${measurements.length})` },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id as typeof activeTab)}
            className={`px-4 py-2 font-mono text-xs uppercase tracking-wider border transition-colors ${
              activeTab === tab.id
                ? "border-vx-accent bg-vx-accent text-vx-accent-ink font-bold"
                : "border-vx-divider bg-vx-surface text-vx-text hover:border-vx-accent"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Products */}
      {activeTab === "products" && (
        <div className="space-y-4">
          {products.map((product) => (
            <ProductEditorCard
              key={product.id}
              product={product}
              currencySymbol={currencySymbol}
              onSave={(payload) => mutate(payload, `Saved ${product.name}`)}
            />
          ))}
        </div>
      )}

      {/* Variants */}
      {activeTab === "variants" && (
        <div className="space-y-6">
          {products.map((product) => (
            <div key={product.id} className="bg-vx-surface border border-vx-divider overflow-hidden">
              <div className="px-4 py-3 border-b border-vx-divider bg-vx-surface-elevated flex items-center justify-between">
                <h2 className="font-display font-bold text-vx-heading">{product.name}</h2>
                <span className="font-mono text-xs text-vx-muted tabular-nums">
                  {product.variants.length} SKUs
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-vx-divider text-vx-muted font-mono uppercase">
                      <th className="text-left px-4 py-2">SKU</th>
                      <th className="text-left px-4 py-2">Colour / Fit / Size</th>
                      <th className="text-left px-4 py-2">Price Override ({currencySymbol})</th>
                      <th className="text-left px-4 py-2">Stock Qty</th>
                      <th className="text-left px-4 py-2">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {product.variants.map((v) => (
                      <VariantRowEditor
                        key={v.id}
                        variant={v}
                        onSave={(payload) => mutate(payload, `Updated ${v.sku}`)}
                      />
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Colors / Fits / Sizes */}
      {activeTab === "fits" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="bg-vx-surface border border-vx-divider p-4 space-y-3">
            <h2 className="font-mono text-xs uppercase tracking-wider text-vx-muted">
              Garment Colours
            </h2>
            {colors.map((c) => (
              <div key={c.id} className="border border-vx-divider bg-vx-surface-elevated p-3 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span
                      className="w-4 h-4 rounded-full border border-vx-input-border"
                      style={{ backgroundColor: c.hex }}
                    />
                    <span className="font-bold text-vx-heading">{c.name}</span>
                    <span className="font-mono text-vx-muted">({c.code})</span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      mutate(
                        {
                          action: "updateColor",
                          colorId: c.id,
                          name: c.name,
                          hex: c.hex,
                          isDark: c.isDark,
                          active: !c.active,
                        },
                        `Updated ${c.name}`
                      )
                    }
                    className={`font-mono px-2 py-0.5 border ${
                      c.active ? "border-vx-accent text-vx-accent font-bold" : "border-vx-divider text-vx-muted"
                    }`}
                  >
                    {c.active ? "Active" : "Disabled"}
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="bg-vx-surface border border-vx-divider p-4 space-y-3">
            <h2 className="font-mono text-xs uppercase tracking-wider text-vx-muted">
              Fit Types &amp; Price Delta ({currencySymbol})
            </h2>
            {fits.map((f) => (
              <div key={f.id} className="border border-vx-divider bg-vx-surface-elevated p-3 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-vx-heading">{f.name}</span>
                  <button
                    type="button"
                    onClick={() =>
                      mutate(
                        {
                          action: "updateFit",
                          fitId: f.id,
                          name: f.name,
                          description: f.description,
                          priceDeltaMinor: f.priceDeltaMinor,
                          active: !f.active,
                        },
                        `Updated ${f.name}`
                      )
                    }
                    className={`font-mono px-2 py-0.5 border ${
                      f.active ? "border-vx-accent text-vx-accent font-bold" : "border-vx-divider text-vx-muted"
                    }`}
                  >
                    {f.active ? "Active" : "Disabled"}
                  </button>
                </div>
                <p className="text-vx-muted">{f.description}</p>
                <div className="font-mono text-vx-text tabular-nums">
                  Delta: {currencySymbol}
                  {(f.priceDeltaMinor / 100).toFixed(0)}
                </div>
              </div>
            ))}
          </div>

          <div className="bg-vx-surface border border-vx-divider p-4 space-y-3">
            <h2 className="font-mono text-xs uppercase tracking-wider text-vx-muted">
              Sizes &amp; Price Delta ({currencySymbol})
            </h2>
            {sizes.map((s) => (
              <div key={s.id} className="border border-vx-divider bg-vx-surface-elevated p-3 flex items-center justify-between text-xs">
                <div>
                  <span className="font-mono font-bold text-sm text-vx-heading mr-2">{s.code}</span>
                  <span className="text-vx-muted tabular-nums">
                    (+{currencySymbol}
                    {(s.priceDeltaMinor / 100).toFixed(0)})
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    mutate(
                      {
                        action: "updateSize",
                        sizeId: s.id,
                        name: s.name,
                        priceDeltaMinor: s.priceDeltaMinor,
                        active: !s.active,
                      },
                      `Updated size ${s.code}`
                    )
                  }
                  className={`font-mono px-2 py-0.5 border ${
                    s.active ? "border-vx-accent text-vx-accent font-bold" : "border-vx-divider text-vx-muted"
                  }`}
                >
                  {s.active ? "Active" : "Disabled"}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Measurements */}
      {activeTab === "measurements" && (
        <div className="bg-vx-surface border border-vx-divider overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-vx-surface-elevated">
              <tr className="border-b border-vx-divider text-vx-muted font-mono uppercase">
                <th className="text-left px-4 py-3">Fit</th>
                <th className="text-left px-4 py-3">Size</th>
                <th className="text-left px-4 py-3">Chest (cm)</th>
                <th className="text-left px-4 py-3">Length (cm)</th>
                <th className="text-left px-4 py-3">Shoulder (cm)</th>
                <th className="text-left px-4 py-3">Sleeve (cm)</th>
                <th className="text-left px-4 py-3">Placeholder?</th>
                <th className="px-4 py-3"></th>
              </tr>
            </thead>
            <tbody>
              {measurements.map((m) => (
                <MeasurementRowEditor
                  key={m.id}
                  row={m}
                  onSave={(payload) =>
                    mutate(payload, `Updated ${m.fit.name} ${m.size.code}`)
                  }
                />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function ProductEditorCard({
  product,
  currencySymbol,
  onSave,
}: {
  product: ProductRow;
  currencySymbol: string;
  onSave: (payload: Record<string, unknown>) => Promise<void>;
}) {
  const [name, setName] = useState(product.name);
  const [subtitle, setSubtitle] = useState(product.subtitle);
  const [description, setDescription] = useState(product.description);
  const [fabricGsmLabel, setFabricGsmLabel] = useState(product.fabricGsmLabel);
  const [cottonCompositionLabel, setCottonCompositionLabel] = useState(
    product.cottonCompositionLabel
  );
  const [fabricIsPlaceholder, setFabricIsPlaceholder] = useState(
    product.fabricIsPlaceholder
  );
  const [basePriceMajor, setBasePriceMajor] = useState(
    (product.basePriceMinor / 100).toFixed(0)
  );
  const [priceIsPlaceholder, setPriceIsPlaceholder] = useState(
    product.priceIsPlaceholder
  );
  const [active, setActive] = useState(product.active);
  const [featured, setFeatured] = useState(product.featured);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    await onSave({
      action: "updateProduct",
      productId: product.id,
      name,
      subtitle,
      description,
      fabricGsmLabel,
      cottonCompositionLabel,
      fabricIsPlaceholder,
      basePriceMinor: Math.max(0, Math.round(parseFloat(basePriceMajor || "0") * 100)),
      priceIsPlaceholder,
      active,
      featured,
    });
    setSaving(false);
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-vx-surface border border-vx-divider p-5 space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-vx-divider pb-3">
        <div>
          <span className="font-mono text-xs text-vx-accent font-bold">{product.slug}</span>
          <h2 className="font-display font-bold text-lg text-vx-heading">{product.name}</h2>
        </div>
        <div className="flex items-center gap-4 text-xs font-mono text-vx-text">
          <label className="flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={active}
              onChange={(e) => setActive(e.target.checked)}
              className="accent-vx-accent"
            />
            Active
          </label>
          <label className="flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={featured}
              onChange={(e) => setFeatured(e.target.checked)}
              className="accent-vx-accent"
            />
            Featured
          </label>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
        <div>
          <label className="block font-mono text-vx-muted mb-1">Product Name</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full bg-vx-surface-elevated border border-vx-input-border px-3 py-2 text-vx-text"
          />
        </div>
        <div>
          <label className="block font-mono text-vx-muted mb-1">Subtitle</label>
          <input
            type="text"
            value={subtitle}
            onChange={(e) => setSubtitle(e.target.value)}
            className="w-full bg-vx-surface-elevated border border-vx-input-border px-3 py-2 text-vx-text"
          />
        </div>
        <div>
          <label className="block font-mono text-vx-muted mb-1">Fabric GSM Label</label>
          <input
            type="text"
            value={fabricGsmLabel}
            onChange={(e) => setFabricGsmLabel(e.target.value)}
            className="w-full bg-vx-surface-elevated border border-vx-input-border px-3 py-2 text-vx-text"
          />
        </div>
        <div>
          <label className="block font-mono text-vx-muted mb-1">
            Cotton Composition Label
          </label>
          <input
            type="text"
            value={cottonCompositionLabel}
            onChange={(e) => setCottonCompositionLabel(e.target.value)}
            className="w-full bg-vx-surface-elevated border border-vx-input-border px-3 py-2 text-vx-text"
          />
        </div>
        <div>
          <label className="block font-mono text-vx-muted mb-1">
            Base Price ({currencySymbol})
          </label>
          <input
            type="number"
            min="0"
            value={basePriceMajor}
            onChange={(e) => setBasePriceMajor(e.target.value)}
            className="w-full bg-vx-surface-elevated border border-vx-input-border px-3 py-2 text-vx-text font-mono tabular-nums"
          />
        </div>
        <div className="flex items-end gap-5 pb-2 font-mono text-vx-text">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={fabricIsPlaceholder}
              onChange={(e) => setFabricIsPlaceholder(e.target.checked)}
              className="accent-vx-accent"
            />
            Fabric is Placeholder
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={priceIsPlaceholder}
              onChange={(e) => setPriceIsPlaceholder(e.target.checked)}
              className="accent-vx-accent"
            />
            Price is Placeholder
          </label>
        </div>
      </div>

      <div>
        <label className="block font-mono text-xs text-vx-muted mb-1">Description</label>
        <textarea
          rows={2}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className="w-full bg-vx-surface-elevated border border-vx-input-border px-3 py-2 text-xs text-vx-text resize-none"
        />
      </div>

      <button
        type="submit"
        disabled={saving}
        className="bg-vx-accent text-vx-accent-ink font-mono font-bold px-5 py-2 text-xs uppercase tracking-wider hover:opacity-95 disabled:opacity-50"
      >
        {saving ? "Saving…" : "Update Product"}
      </button>
    </form>
  );
}

function VariantRowEditor({
  variant,
  onSave,
}: {
  variant: VariantRow;
  onSave: (payload: Record<string, unknown>) => Promise<void>;
}) {
  const [overrideMajor, setOverrideMajor] = useState(
    variant.priceOverrideMinor != null ? (variant.priceOverrideMinor / 100).toFixed(0) : ""
  );
  const [stockQty, setStockQty] = useState(String(variant.stockQty));
  const [inStock, setInStock] = useState(variant.inStock);

  function commit(nextInStock = inStock) {
    const trimmed = overrideMajor.trim();
    const priceOverrideMinor =
      trimmed === "" ? null : Math.max(0, Math.round(parseFloat(trimmed) * 100));
    onSave({
      action: "updateVariant",
      variantId: variant.id,
      priceOverrideMinor,
      stockQty: Math.max(0, parseInt(stockQty || "0", 10)),
      inStock: nextInStock,
    });
  }

  return (
    <tr className="border-b border-vx-divider">
      <td className="px-4 py-2 font-mono text-vx-muted">{variant.sku}</td>
      <td className="px-4 py-2 text-vx-text">
        {variant.color.name} · {variant.fit.name} · {variant.size.code}
      </td>
      <td className="px-4 py-2">
        <input
          type="number"
          min="0"
          value={overrideMajor}
          placeholder="Default"
          onChange={(e) => setOverrideMajor(e.target.value)}
          onBlur={() => commit()}
          className="w-24 bg-vx-surface-elevated border border-vx-input-border px-2 py-1 font-mono text-vx-text tabular-nums"
        />
      </td>
      <td className="px-4 py-2">
        <input
          type="number"
          min="0"
          value={stockQty}
          onChange={(e) => setStockQty(e.target.value)}
          onBlur={() => commit()}
          className="w-20 bg-vx-surface-elevated border border-vx-input-border px-2 py-1 font-mono text-vx-text tabular-nums"
        />
      </td>
      <td className="px-4 py-2">
        <button
          type="button"
          onClick={() => {
            const next = !inStock;
            setInStock(next);
            commit(next);
          }}
          className={`font-mono px-2 py-0.5 border ${
            inStock
              ? "border-vx-accent text-vx-accent font-bold"
              : "border-red-600/60 text-red-700 dark:text-red-400"
          }`}
        >
          {inStock ? "In Stock" : "Out of Stock"}
        </button>
      </td>
    </tr>
  );
}

function MeasurementRowEditor({
  row,
  onSave,
}: {
  row: MeasurementRow;
  onSave: (payload: Record<string, unknown>) => Promise<void>;
}) {
  const [chestCm, setChestCm] = useState(String(row.chestCm));
  const [lengthCm, setLengthCm] = useState(String(row.lengthCm));
  const [shoulderCm, setShoulderCm] = useState(String(row.shoulderCm));
  const [sleeveCm, setSleeveCm] = useState(String(row.sleeveCm));
  const [isPlaceholder, setIsPlaceholder] = useState(row.isPlaceholder);

  return (
    <tr className="border-b border-vx-divider">
      <td className="px-4 py-2 font-semibold text-vx-heading">{row.fit.name}</td>
      <td className="px-4 py-2 font-mono font-bold text-vx-heading">{row.size.code}</td>
      {[
        [chestCm, setChestCm],
        [lengthCm, setLengthCm],
        [shoulderCm, setShoulderCm],
        [sleeveCm, setSleeveCm],
      ].map(([val, setter], idx) => (
        <td key={idx} className="px-4 py-2">
          <input
            type="number"
            step="0.5"
            min="1"
            value={val as string}
            onChange={(e) => (setter as (v: string) => void)(e.target.value)}
            className="w-20 bg-vx-surface-elevated border border-vx-input-border px-2 py-1 font-mono text-vx-text tabular-nums"
          />
        </td>
      ))}
      <td className="px-4 py-2">
        <input
          type="checkbox"
          checked={isPlaceholder}
          onChange={(e) => setIsPlaceholder(e.target.checked)}
          className="accent-vx-accent"
        />
      </td>
      <td className="px-4 py-2 text-right">
        <button
          type="button"
          onClick={() =>
            onSave({
              action: "updateMeasurement",
              measurementId: row.id,
              chestCm: parseFloat(chestCm),
              lengthCm: parseFloat(lengthCm),
              shoulderCm: parseFloat(shoulderCm),
              sleeveCm: parseFloat(sleeveCm),
              isPlaceholder,
              note: row.note,
            })
          }
          className="font-mono text-vx-accent font-bold hover:underline"
        >
          Save
        </button>
      </td>
    </tr>
  );
}
