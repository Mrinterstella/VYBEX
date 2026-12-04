import type { TShirtCustomConfig } from "@/lib/types";

export function formatMoney(
  amountMinor: number,
  currencySymbol = "₹",
  currencyCode = "INR"
): string {
  const major = amountMinor / 100;
  try {
    return new Intl.NumberFormat(currencyCode === "INR" ? "en-IN" : "en-US", {
      style: "currency",
      currency: currencyCode,
      maximumFractionDigits: major % 1 === 0 ? 0 : 2,
    }).format(major);
  } catch {
    return `${currencySymbol}${major.toFixed(major % 1 === 0 ? 0 : 2)}`;
  }
}

export function sideHasPrintContent(side?: TShirtCustomConfig["front"] | null): boolean {
  if (!side) return false;
  if (side.layers && side.layers.some((l) => l.visible)) return true;
  return side.artwork.sourceType !== "none" || (side.text.enabled && side.text.text.trim().length > 0);
}

export function calculateUnitPriceMinor(params: {
  basePriceMinor: number;
  variantOverrideMinor?: number | null;
  fitDeltaMinor: number;
  sizeDeltaMinor: number;
  dualSidePrintFeeMinor: number;
  customConfig: TShirtCustomConfig;
}): number {
  const base =
    params.variantOverrideMinor != null
      ? params.variantOverrideMinor
      : params.basePriceMinor + params.fitDeltaMinor + params.sizeDeltaMinor;

  const hasFront = sideHasPrintContent(params.customConfig.front);
  const hasBack = sideHasPrintContent(params.customConfig.back);
  const dualSideFee = hasFront && hasBack ? params.dualSidePrintFeeMinor : 0;
  return Math.max(0, base + dualSideFee);
}

export function calculateShippingMinor(params: {
  subtotalMinor: number;
  shippingFlatMinor: number;
  freeShippingThresholdMinor: number;
}): number {
  if (params.subtotalMinor <= 0) return 0;
  if (
    params.freeShippingThresholdMinor > 0 &&
    params.subtotalMinor >= params.freeShippingThresholdMinor
  ) {
    return 0;
  }
  return Math.max(0, params.shippingFlatMinor);
}

export interface WhatsAppOrderItemSummary {
  productName: string;
  fitName: string;
  colorName: string;
  sizeCode: string;
  quantity: number;
  lineTotalMinor: number;
  frontSummary: string;
  backSummary: string;
}

export function buildWhatsAppEnquiryPayload(params: {
  reference: string;
  brandName: string;
  whatsappNumber: string;
  currencySymbol: string;
  currencyCode: string;
  customerName: string;
  customerPhone: string;
  shippingAddress: string;
  city: string;
  state: string;
  postalCode: string;
  customerNotes?: string;
  items: WhatsAppOrderItemSummary[];
  subtotalMinor: number;
  shippingMinor: number;
  totalMinor: number;
}): { summaryText: string; whatsappUrl: string; whatsappConfigured: boolean } {
  const itemLines = params.items
    .map((item, idx) => {
      const customLine = `Front: ${item.frontSummary} | Back: ${item.backSummary}`;
      return `${idx + 1}. ${item.productName} (${item.fitName}, ${item.colorName}, Size ${item.sizeCode}) x${item.quantity} — ${formatMoney(item.lineTotalMinor, params.currencySymbol, params.currencyCode)}\n   ${customLine}`;
    })
    .join("\n");

  const summaryText = [
    `*${params.brandName} ORDER ENQUIRY*`,
    `Order Ref: *${params.reference}*`,
    ``,
    `*Items:*`,
    itemLines,
    ``,
    `Subtotal: ${formatMoney(params.subtotalMinor, params.currencySymbol, params.currencyCode)}`,
    `Shipping (configurable estimate): ${params.shippingMinor === 0 ? "FREE" : formatMoney(params.shippingMinor, params.currencySymbol, params.currencyCode)}`,
    `Estimated Total: *${formatMoney(params.totalMinor, params.currencySymbol, params.currencyCode)}*`,
    ``,
    `*Customer & Delivery:*`,
    `Name: ${params.customerName}`,
    `Phone: ${params.customerPhone}`,
    `Address: ${params.shippingAddress}, ${params.city}, ${params.state} ${params.postalCode}`,
    params.customerNotes ? `Notes: ${params.customerNotes}` : "",
    ``,
    `_Please confirm final artwork QC & pricing before payment._`,
  ]
    .filter(Boolean)
    .join("\n");

  const cleanDigits = params.whatsappNumber.replace(/[^\d]/g, "");
  const whatsappConfigured = cleanDigits.length >= 8;
  const whatsappUrl = whatsappConfigured
    ? `https://wa.me/${cleanDigits}?text=${encodeURIComponent(summaryText)}`
    : "";

  return { summaryText, whatsappUrl, whatsappConfigured };
}
