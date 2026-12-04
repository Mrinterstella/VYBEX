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
    return <div className="p-8 font-mono text-xs text-zinc-400">Loading catalog matrix…</div>;
  }

  return (
    <div className="p-6 sm:p-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold">
            Products, Variants, Fits &amp; Garment Measurements
          </h1>
          <p className="font-mono text-xs text-zinc-400 mt-1">
            Configure GSM labels, cotton composition, base prices, stock, fits, sizes, and exact garment cm specs.
          </p>
        </div>
        {message && (
          <span className="font-mono text-xs bg-acid-lime text-obsidian px-3 py-1 font-bold">
            {message}
          </span>
        )}
      </div>

      {error && (
        <div className="bg-red-950/70 border border-red-700 text-red-200 px-4 py-2 text-xs">
          {error}
        </div>
      )}

      {/* Sub-navigation */}
      <div className="flex flex-wrap gap-2 border-b border-border-dark pb-3">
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
            className={`px-4 py-2 font-mono text-xs uppercase tracking-wider border ${
              activeTab === tab.id
                ? "border-acid-lime bg-acid-lime text-obsidian font-bold"
                : "border-border-dark bg-obsidian text-zinc-300 hover:border-zinc-500"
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
            <div key={product.id} className="bg-obsidian border border-border-dark overflow-hidden">
              <div className="px-4 py-3 border-b border-border-dark flex items-center justify-between">
                <h2 className="font-display font-bold">{product.name}</h2>
                <span className="font-mono text-xs text-zinc-400">
                  {product.variants.length} SKUs
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-border-dark text-zinc-400 font-mono uppercase">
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
          <div className="bg-obsidian border border-border-dark p-4 space-y-3">
            <h2 className="font-mono text-xs uppercase tracking-wider text-zinc-400">
              Garment Colours
            </h2>
            {colors.map((c) => (
              <div key={c.id} className="border border-border-dark bg-charcoal p-3 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span
                      className="w-4 h-4 rounded-full border border-zinc-500"
                      style={{ backgroundColor: c.hex }}
                    />
                    <span className="font-bold">{c.name}</span>
                    <span className="font-mono text-zinc-400">({c.code})</span>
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
                      c.active ? "border-acid-lime text-acid-lime" : "border-zinc-600 text-zinc-400"
                    }`}
                  >
                    {c.active ? "Active" : "Disabled"}
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="bg-obsidian border border-border-dark p-4 space-y-3">
            <h2 className="font-mono text-xs uppercase tracking-wider text-zinc-400">
              Fit Types &amp; Price Delta ({currencySymbol})
            </h2>
            {fits.map((f) => (
              <div key={f.id} className="border border-border-dark bg-charcoal p-3 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold">{f.name}</span>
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
                      f.active ? "border-acid-lime text-acid-lime" : "border-zinc-600 text-zinc-400"
                    }`}
                  >
                    {f.active ? "Active" : "Disabled"}
                  </button>
                </div>
                <p className="text-zinc-400">{f.description}</p>
                <div className="font-mono text-zinc-300">
                  Delta: {currencySymbol}
                  {(f.priceDeltaMinor / 100).toFixed(0)}
                </div>
              </div>
            ))}
          </div>

          <div className="bg-obsidian border border-border-dark p-4 space-y-3">
            <h2 className="font-mono text-xs uppercase tracking-wider text-zinc-400">
              Sizes &amp; Price Delta ({currencySymbol})
            </h2>
            {sizes.map((s) => (
              <div key={s.id} className="border border-border-dark bg-charcoal p-3 flex items-center justify-between text-xs">
                <div>
                  <span className="font-mono font-bold text-sm mr-2">{s.code}</span>
                  <span className="text-zinc-400">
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
                    s.active ? "border-acid-lime text-acid-lime" : "border-zinc-600 text-zinc-400"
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
        <div className="bg-obsidian border border-border-dark overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-border-dark text-zinc-400 font-mono uppercase">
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
      className="bg-obsidian border border-border-dark p-5 space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-dark pb-3">
        <div>
          <span className="font-mono text-xs text-acid-lime">{product.slug}</span>
          <h2 className="font-display font-bold text-lg">{product.name}</h2>
        </div>
        <div className="flex items-center gap-4 text-xs font-mono">
          <label className="flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={active}
              onChange={(e) => setActive(e.target.checked)}
              className="accent-acid-lime"
            />
            Active
          </label>
          <label className="flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={featured}
              onChange={(e) => setFeatured(e.target.checked)}
              className="accent-acid-lime"
            />
            Featured
          </label>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
        <div>
          <label className="block font-mono text-zinc-400 mb-1">Product Name</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full bg-charcoal border border-border-dark px-3 py-2 text-off-white"
          />
        </div>
        <div>
          <label className="block font-mono text-zinc-400 mb-1">Subtitle</label>
          <input
            type="text"
            value={subtitle}
            onChange={(e) => setSubtitle(e.target.value)}
            className="w-full bg-charcoal border border-border-dark px-3 py-2 text-off-white"
          />
        </div>
        <div>
          <label className="block font-mono text-zinc-400 mb-1">Fabric GSM Label</label>
          <input
            type="text"
            value={fabricGsmLabel}
            onChange={(e) => setFabricGsmLabel(e.target.value)}
            className="w-full bg-charcoal border border-border-dark px-3 py-2 text-off-white"
          />
        </div>
        <div>
          <label className="block font-mono text-zinc-400 mb-1">
            Cotton Composition Label
          </label>
          <input
            type="text"
            value={cottonCompositionLabel}
            onChange={(e) => setCottonCompositionLabel(e.target.value)}
            className="w-full bg-charcoal border border-border-dark px-3 py-2 text-off-white"
          />
        </div>
        <div>
          <label className="block font-mono text-zinc-400 mb-1">
            Base Price ({currencySymbol})
          </label>
          <input
            type="number"
            min="0"
            value={basePriceMajor}
            onChange={(e) => setBasePriceMajor(e.target.value)}
            className="w-full bg-charcoal border border-border-dark px-3 py-2 text-off-white font-mono"
          />
        </div>
        <div className="flex items-end gap-5 pb-2 font-mono">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={fabricIsPlaceholder}
              onChange={(e) => setFabricIsPlaceholder(e.target.checked)}
              className="accent-acid-lime"
            />
            Fabric is Placeholder
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={priceIsPlaceholder}
              onChange={(e) => setPriceIsPlaceholder(e.target.checked)}
              className="accent-acid-lime"
            />
            Price is Placeholder
          </label>
        </div>
      </div>

      <div>
        <label className="block font-mono text-xs text-zinc-400 mb-1">Description</label>
        <textarea
          rows={2}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className="w-full bg-charcoal border border-border-dark px-3 py-2 text-xs text-off-white resize-none"
        />
      </div>

      <button
        type="submit"
        disabled={saving}
        className="bg-acid-lime text-obsidian font-mono font-bold px-5 py-2 text-xs uppercase tracking-wider hover:bg-acid-lime-dark disabled:opacity-50"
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
    <tr className="border-b border-border-dark/60">
      <td className="px-4 py-2 font-mono text-zinc-300">{variant.sku}</td>
      <td className="px-4 py-2">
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
          className="w-24 bg-charcoal border border-border-dark px-2 py-1 font-mono text-off-white"
        />
      </td>
      <td className="px-4 py-2">
        <input
          type="number"
          min="0"
          value={stockQty}
          onChange={(e) => setStockQty(e.target.value)}
          onBlur={() => commit()}
          className="w-20 bg-charcoal border border-border-dark px-2 py-1 font-mono text-off-white"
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
            inStock ? "border-acid-lime text-acid-lime" : "border-red-700 text-red-400"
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
    <tr className="border-b border-border-dark/60">
      <td className="px-4 py-2 font-semibold">{row.fit.name}</td>
      <td className="px-4 py-2 font-mono font-bold">{row.size.code}</td>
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
            className="w-20 bg-charcoal border border-border-dark px-2 py-1 font-mono text-off-white"
          />
        </td>
      ))}
      <td className="px-4 py-2">
        <input
          type="checkbox"
          checked={isPlaceholder}
          onChange={(e) => setIsPlaceholder(e.target.checked)}
          className="accent-acid-lime"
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
          className="font-mono text-acid-lime hover:underline"
        >
          Save
        </button>
      </td>
    </tr>
  );
}
