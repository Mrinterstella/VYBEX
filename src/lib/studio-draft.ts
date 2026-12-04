import type { TShirtCustomConfig } from "@/lib/types";

export const STUDIO_DRAFT_KEY = "vybex_studio_draft";

export interface StudioReviewDraft {
  productId: string;
  productSlug: string;
  productName: string;
  variantId: string;
  sku: string;
  colorCode: string;
  colorName: string;
  isDark: boolean;
  fitCode: "regular" | "oversized";
  fitName: string;
  sizeCode: string;
  quantity: number;
  unitPriceMinor: number;
  currencySymbol: string;
  currencyCode: string;
  customConfig: TShirtCustomConfig;
  frontPreviewDataUrl?: string | null;
  backPreviewDataUrl?: string | null;
}
