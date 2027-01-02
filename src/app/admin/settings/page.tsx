"use client";

import { useEffect, useState } from "react";

interface BusinessSettingsForm {
  brandName: string;
  legalEntityName: string;
  taxIdPlaceholder: string;
  whatsappNumber: string;
  supportEmail: string;
  supportPhone: string;
  businessAddress: string;
  currencyCode: string;
  currencySymbol: string;
  shippingFlatMinor: number;
  freeShippingThresholdMinor: number;
  dualSidePrintFeeMinor: number;
  shippingIsPlaceholder: boolean;
  paymentGatewayEnabled: boolean;
  paymentProviderName: string;
  enquiryDisclaimer: string;
}

interface ProductionSettingsForm {
  dtfRollWidthCm: number;
  rollSafeMarginCm: number;
  maxSinglePrintHeightCm: number;
  frontZoneWidthCm: number;
  frontZoneHeightCm: number;
  backZoneWidthCm: number;
  backZoneHeightCm: number;
  targetPrintDpi: number;
  minAcceptableDpi: number;
  recommendedDpi: number;
  mirrorOutputForFilm: boolean;
  blankGarmentCostMinor: number;
  dtfCostPerSqCmMinor: number;
  heatPressNotes: string;
  settingsArePlaceholder: boolean;
}

export default function AdminSettingsPage() {
  const [business, setBusiness] = useState<BusinessSettingsForm | null>(null);
  const [production, setProduction] = useState<ProductionSettingsForm | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch("/api/admin/settings", { cache: "no-store" });
        const json = await res.json();
        if (res.ok && json.ok && json.data) {
          setBusiness(json.data.business);
          setProduction(json.data.production);
        }
      } catch {
        setError("Failed to load settings.");
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!business || !production) return;
    setSaving(true);
    setMessage(null);
    setError(null);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ business, production }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json.error || "Could not save settings");
      }
      setBusiness(json.data.business);
      setProduction(json.data.production);
      setMessage("Business and DTF production settings saved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save settings.");
    } finally {
      setSaving(false);
    }
  }

  if (loading || !business || !production) {
    return (
      <div className="p-8 font-mono text-xs text-vx-muted">
        {loading ? "Loading settings…" : "Settings record not initialized."}
      </div>
    );
  }

  return (
    <form onSubmit={handleSave} className="p-6 sm:p-8 space-y-6 max-w-5xl text-vx-text">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-vx-divider pb-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-vx-heading">
            Business &amp; DTF Production Settings
          </h1>
          <p className="font-mono text-xs text-vx-muted mt-1">
            Configure WhatsApp enquiry phone, shipping rates, tax/legal identity, DTF roll width, and print zones.
          </p>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="bg-vx-accent text-vx-accent-ink font-mono font-bold px-6 py-2.5 text-xs uppercase tracking-wider hover:opacity-95 disabled:opacity-50"
        >
          {saving ? "Saving…" : "Save All Settings"}
        </button>
      </div>

      {message && (
        <div className="bg-vx-surface-elevated border border-vx-accent text-vx-heading px-4 py-2.5 font-mono text-xs font-bold">
          {message}
        </div>
      )}
      {error && (
        <div className="bg-red-500/10 border border-red-500/60 text-red-700 dark:text-red-300 px-4 py-2.5 text-xs">
          {error}
        </div>
      )}

      {/* Business & Contact */}
      <div className="bg-vx-surface border border-vx-divider p-6 space-y-4">
        <h2 className="font-mono text-xs uppercase tracking-wider text-vx-accent font-bold">
          1. Business Identity, WhatsApp &amp; Pricing
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <Field label="Brand Name" value={business.brandName} onChange={(v) => setBusiness({ ...business, brandName: v })} />
          <Field label="Legal Entity Name" value={business.legalEntityName} onChange={(v) => setBusiness({ ...business, legalEntityName: v })} />
          <Field label="Tax / GST ID" value={business.taxIdPlaceholder} onChange={(v) => setBusiness({ ...business, taxIdPlaceholder: v })} />
          <Field
            label="WhatsApp Enquiry Number (with country code, e.g. 9198...)"
            value={business.whatsappNumber}
            onChange={(v) => setBusiness({ ...business, whatsappNumber: v })}
          />
          <Field label="Support Email" value={business.supportEmail} onChange={(v) => setBusiness({ ...business, supportEmail: v })} />
          <Field label="Support Phone" value={business.supportPhone} onChange={(v) => setBusiness({ ...business, supportPhone: v })} />
          <Field label="Currency Code" value={business.currencyCode} onChange={(v) => setBusiness({ ...business, currencyCode: v })} />
          <Field label="Currency Symbol" value={business.currencySymbol} onChange={(v) => setBusiness({ ...business, currencySymbol: v })} />
          <NumField label="Flat Shipping (Minor units, e.g. paise)" value={business.shippingFlatMinor} onChange={(v) => setBusiness({ ...business, shippingFlatMinor: v })} integer />
          <NumField label="Free Shipping Threshold (Minor units)" value={business.freeShippingThresholdMinor} onChange={(v) => setBusiness({ ...business, freeShippingThresholdMinor: v })} integer />
          <NumField label="Dual-Side Print Surcharge (Minor units)" value={business.dualSidePrintFeeMinor} onChange={(v) => setBusiness({ ...business, dualSidePrintFeeMinor: v })} integer />
          <Field label="Payment Phase Status Label" value={business.paymentProviderName} onChange={(v) => setBusiness({ ...business, paymentProviderName: v })} />
        </div>
        <div className="space-y-3 text-xs">
          <Field label="Business Address" value={business.businessAddress} onChange={(v) => setBusiness({ ...business, businessAddress: v })} />
          <Field label="Checkout Enquiry Disclaimer" value={business.enquiryDisclaimer} onChange={(v) => setBusiness({ ...business, enquiryDisclaimer: v })} />
        </div>
        <div className="flex flex-wrap gap-6 text-xs font-mono pt-2 text-vx-text">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={business.shippingIsPlaceholder}
              onChange={(e) => setBusiness({ ...business, shippingIsPlaceholder: e.target.checked })}
              className="accent-vx-accent"
            />
            Shipping Charges Are Placeholder
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={business.paymentGatewayEnabled}
              onChange={(e) => setBusiness({ ...business, paymentGatewayEnabled: e.target.checked })}
              className="accent-vx-accent"
            />
            Online Payment Gateway Enabled (Future Phase)
          </label>
        </div>
      </div>

      {/* DTF Roll Production */}
      <div className="bg-vx-surface border border-vx-divider p-6 space-y-4">
        <h2 className="font-mono text-xs uppercase tracking-wider text-vx-accent font-bold">
          2. Roll-Based DTF Production &amp; Cost Parameters
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
          <NumField label="DTF Roll Width (cm)" value={production.dtfRollWidthCm} onChange={(v) => setProduction({ ...production, dtfRollWidthCm: v })} />
          <NumField label="Roll Safe Margin per Side (cm)" value={production.rollSafeMarginCm} onChange={(v) => setProduction({ ...production, rollSafeMarginCm: v })} />
          <NumField label="Max Single Print Height (cm)" value={production.maxSinglePrintHeightCm} onChange={(v) => setProduction({ ...production, maxSinglePrintHeightCm: v })} />
          <NumField label="Front Print Zone Width (cm)" value={production.frontZoneWidthCm} onChange={(v) => setProduction({ ...production, frontZoneWidthCm: v })} />
          <NumField label="Front Print Zone Height (cm)" value={production.frontZoneHeightCm} onChange={(v) => setProduction({ ...production, frontZoneHeightCm: v })} />
          <NumField label="Back Print Zone Width (cm)" value={production.backZoneWidthCm} onChange={(v) => setProduction({ ...production, backZoneWidthCm: v })} />
          <NumField label="Back Print Zone Height (cm)" value={production.backZoneHeightCm} onChange={(v) => setProduction({ ...production, backZoneHeightCm: v })} />
          <NumField label="Target Export DPI" value={production.targetPrintDpi} onChange={(v) => setProduction({ ...production, targetPrintDpi: v })} integer />
          <NumField label="Minimum Acceptable DPI" value={production.minAcceptableDpi} onChange={(v) => setProduction({ ...production, minAcceptableDpi: v })} integer />
          <NumField label="Recommended DPI" value={production.recommendedDpi} onChange={(v) => setProduction({ ...production, recommendedDpi: v })} integer />
          <NumField label="Blank Garment Cost (Minor units)" value={production.blankGarmentCostMinor} onChange={(v) => setProduction({ ...production, blankGarmentCostMinor: v })} integer />
          <NumField label="DTF Film/Ink Cost per cm² (Minor)" value={production.dtfCostPerSqCmMinor} onChange={(v) => setProduction({ ...production, dtfCostPerSqCmMinor: v })} />
        </div>

        <div className="text-xs">
          <label className="block font-mono text-vx-muted mb-1">
            Heat Press / Film Supplier Notes (Do not invent unverified parameters)
          </label>
          <textarea
            rows={2}
            value={production.heatPressNotes}
            onChange={(e) => setProduction({ ...production, heatPressNotes: e.target.value })}
            className="w-full bg-vx-surface-elevated border border-vx-input-border px-3 py-2 text-vx-text resize-none"
          />
        </div>

        <div className="flex flex-wrap gap-6 text-xs font-mono pt-2 text-vx-text">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={production.mirrorOutputForFilm}
              onChange={(e) => setProduction({ ...production, mirrorOutputForFilm: e.target.checked })}
              className="accent-vx-accent"
            />
            Mirror DTF PNG Output Horizontally for Transfer Film
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={production.settingsArePlaceholder}
              onChange={(e) => setProduction({ ...production, settingsArePlaceholder: e.target.checked })}
              className="accent-vx-accent"
            />
            Production Settings Are Placeholder
          </label>
        </div>
      </div>
    </form>
  );
}

function Field({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (val: string) => void;
}) {
  return (
    <div>
      <label className="block font-mono text-vx-muted mb-1">{label}</label>
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full bg-vx-surface-elevated border border-vx-input-border px-3 py-2 text-vx-text focus:outline-none focus:border-vx-accent"
      />
    </div>
  );
}

function NumField({
  label,
  value,
  onChange,
  integer = false,
}: {
  label: string;
  value: number;
  onChange: (val: number) => void;
  integer?: boolean;
}) {
  return (
    <div>
      <label className="block font-mono text-vx-muted mb-1">{label}</label>
      <input
        type="number"
        step={integer ? "1" : "0.1"}
        value={Number.isFinite(value) ? value : 0}
        onChange={(e) => {
          const parsed = integer
            ? parseInt(e.target.value || "0", 10)
            : parseFloat(e.target.value || "0");
          onChange(Number.isFinite(parsed) ? parsed : 0);
        }}
        className="w-full bg-vx-surface-elevated border border-vx-input-border px-3 py-2 text-vx-text font-mono tabular-nums focus:outline-none focus:border-vx-accent"
      />
    </div>
  );
}
