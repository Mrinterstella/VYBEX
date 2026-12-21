"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import type { TShirtCustomConfig } from "@/lib/types";
import { sideHasPrintContent } from "@/lib/pricing";

const STORAGE_KEY = "vybex_bag_v1";

export interface CartItemView {
  id: string;
  productId: string;
  productSlug: string;
  productName: string;
  variantId: string;
  sku: string;
  colorCode: string;
  colorName: string;
  fitCode: string;
  fitName: string;
  sizeCode: string;
  quantity: number;
  unitPriceMinor: number;
  lineTotalMinor: number;
  customConfig: TShirtCustomConfig;
  frontPreviewDataUrl: string | null;
  backPreviewDataUrl: string | null;
  thumbnailDataUrl?: string | null;
  rightsDeclared: boolean;
}

export interface CartState {
  items: CartItemView[];
  itemCount: number;
  subtotalMinor: number;
  shippingMinor: number;
  totalMinor: number;
  currencyCode: string;
  currencySymbol: string;
}

export interface AddToBagInput {
  productId: string;
  productSlug?: string;
  productName: string;
  variantId: string;
  sku?: string;
  colorCode: string;
  colorName?: string;
  fitCode: string;
  fitName?: string;
  sizeCode: string;
  quantity?: number;
  unitPriceMinor?: number;
  customConfig: TShirtCustomConfig;
  frontPreviewDataUrl?: string | null;
  backPreviewDataUrl?: string | null;
  thumbnailDataUrl?: string | null;
  rightsDeclared?: boolean;
}

export interface AddToBagResult {
  ok: boolean;
  error?: string;
  itemCount: number;
}

interface CartContextValue {
  cart: CartState;
  loading: boolean;
  lastAddedAt: number;
  refreshCart: () => Promise<void>;
  addToBag: (input: AddToBagInput) => Promise<AddToBagResult>;
  updateQuantity: (itemId: string, quantity: number) => Promise<void>;
  removeItem: (itemId: string) => Promise<void>;
  clearCart: () => Promise<void>;
}

const emptyCart: CartState = {
  items: [],
  itemCount: 0,
  subtotalMinor: 0,
  shippingMinor: 0,
  totalMinor: 0,
  currencyCode: "INR",
  currencySymbol: "₹",
};

function computeCartState(items: CartItemView[]): CartState {
  let itemCount = 0;
  let subtotalMinor = 0;
  const normalized = items.map((item) => {
    const qty = Math.max(1, Math.min(200, Math.round(Number(item.quantity) || 1)));
    const unit = Math.max(0, Number(item.unitPriceMinor) || 0);
    const lineTotalMinor = unit * qty;
    itemCount += qty;
    subtotalMinor += lineTotalMinor;
    return {
      ...item,
      quantity: qty,
      unitPriceMinor: unit,
      lineTotalMinor,
    };
  });
  return {
    items: normalized,
    itemCount,
    subtotalMinor,
    shippingMinor: 0,
    totalMinor: subtotalMinor,
    currencyCode: "INR",
    currencySymbol: "₹",
  };
}

function stableConfigFingerprint(cfg: TShirtCustomConfig): string {
  try {
    const sideSummary = (side?: TShirtCustomConfig["front"]) => {
      if (!side) return null;
      const layers = (side.layers ?? []).map((l) => ({
        k: l.kind,
        s: l.surface,
        src: l.src ? (l.src.startsWith("data:") ? `data:${l.src.length}:${l.src.slice(-24)}` : l.src) : "",
        t: l.text ?? "",
        ff: l.fontFamily ?? "",
        fw: l.fontWeight ?? 400,
        th: l.thickness ?? 2,
        c: l.colorHex ?? "",
        x: Math.round(l.xPercent * 1000),
        y: Math.round(l.yPercent * 1000),
        w: Math.round(l.widthCm * 10),
        h: Math.round(l.heightCm * 10),
        r: Math.round(l.rotationDeg),
        fx: Boolean(l.flipX),
        fy: Boolean(l.flipY),
        v: l.visible !== false,
      }));
      return {
        art: side.artwork.sourceType,
        slug: side.artwork.designSlug ?? "",
        ax: Math.round(side.artwork.xPercent * 1000),
        ay: Math.round(side.artwork.yPercent * 1000),
        aw: Math.round(side.artwork.widthCm * 10),
        ah: Math.round(side.artwork.heightCm * 10),
        ar: Math.round(side.artwork.rotationDeg),
        te: side.text.enabled,
        tt: side.text.text.trim(),
        tf: side.text.fontFamily,
        tw: side.text.fontWeight,
        tth: side.text.thickness ?? 2,
        tc: side.text.colorHex,
        tx: Math.round(side.text.xPercent * 1000),
        ty: Math.round(side.text.yPercent * 1000),
        tr: Math.round(side.text.rotationDeg),
        layers,
      };
    };
    return JSON.stringify({
      f: sideSummary(cfg.front),
      b: sideSummary(cfg.back),
      l: sideSummary(cfg.leftSleeve),
      r: sideSummary(cfg.rightSleeve),
    });
  } catch {
    return String(Date.now());
  }
}

function makeItemKey(item: Pick<CartItemView, "productId" | "colorCode" | "fitCode" | "sizeCode" | "customConfig">): string {
  return [
    item.productId,
    item.colorCode.trim().toLowerCase(),
    item.fitCode.trim().toLowerCase(),
    item.sizeCode.trim().toUpperCase(),
    stableConfigFingerprint(item.customConfig),
  ].join("::");
}

function readStoredItems(): CartItemView[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (x): x is CartItemView =>
        x && typeof x === "object" && typeof x.id === "string" && typeof x.productId === "string"
    );
  } catch {
    return [];
  }
}

function writeStoredItems(items: CartItemView[]): boolean {
  if (typeof window === "undefined") return true;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    return true;
  } catch {
    // Quota exceeded — strip large base64 preview URLs while preserving design config & compact thumbnail
    try {
      const compact = items.map((item) => ({
        ...item,
        frontPreviewDataUrl: null,
        backPreviewDataUrl: null,
        thumbnailDataUrl:
          item.thumbnailDataUrl && item.thumbnailDataUrl.length < 40_000
            ? item.thumbnailDataUrl
            : null,
      }));
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(compact));
      return true;
    } catch {
      return false;
    }
  }
}

const CartContext = createContext<CartContextValue>({
  cart: emptyCart,
  loading: false,
  lastAddedAt: 0,
  refreshCart: async () => {},
  addToBag: async () => ({ ok: false, error: "Bag not initialized.", itemCount: 0 }),
  updateQuantity: async () => {},
  removeItem: async () => {},
  clearCart: async () => {},
});

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [cart, setCart] = useState<CartState>(emptyCart);
  const [loading, setLoading] = useState(true);
  const [lastAddedAt, setLastAddedAt] = useState(0);

  const commitLocal = useCallback((items: CartItemView[]): CartState => {
    const nextState = computeCartState(items);
    setCart(nextState);
    writeStoredItems(nextState.items);
    return nextState;
  }, []);

  const refreshCart = useCallback(async () => {
    const localItems = readStoredItems();
    if (localItems.length > 0) {
      setCart(computeCartState(localItems));
      setLoading(false);
      return;
    }

    try {
      const res = await fetch("/api/cart", { cache: "no-store" });
      const json = await res.json();
      if (json.ok && json.data && Array.isArray(json.data.items) && json.data.items.length > 0) {
        const merged = json.data.items as CartItemView[];
        commitLocal(merged);
      } else {
        setCart(computeCartState(localItems));
      }
    } catch {
      setCart(computeCartState(localItems));
    } finally {
      setLoading(false);
    }
  }, [commitLocal]);

  useEffect(() => {
    const initial = readStoredItems();
    if (initial.length > 0) {
      setCart(computeCartState(initial));
      setLoading(false);
    } else {
      void refreshCart();
    }

    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) {
        setCart(computeCartState(readStoredItems()));
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [refreshCart]);

  const addToBag = useCallback(
    async (input: AddToBagInput): Promise<AddToBagResult> => {
      const colorCode = (input.colorCode || "").trim().toLowerCase();
      const sizeCode = (input.sizeCode || "").trim().toUpperCase();
      const fitCode = (input.fitCode || "regular").trim().toLowerCase();

      if (!colorCode || !sizeCode) {
        return {
          ok: false,
          error: "Please select a colour and size before adding to your bag.",
          itemCount: readStoredItems().reduce((s, i) => s + (Number(i.quantity) || 1), 0),
        };
      }

      const qty = Math.max(1, Math.min(200, Math.round(Number(input.quantity) || 1)));
      const hasArtwork =
        sideHasPrintContent(input.customConfig.front) ||
        sideHasPrintContent(input.customConfig.back) ||
        Boolean(input.customConfig.leftSleeve && sideHasPrintContent(input.customConfig.leftSleeve)) ||
        Boolean(input.customConfig.rightSleeve && sideHasPrintContent(input.customConfig.rightSleeve));

      const isDark = colorCode.includes("black") || colorCode === "dark";
      const normalizedColorName =
        input.colorName || (isDark ? "BLACK" : "WHITE");
      const normalizedFitName =
        input.fitName || (fitCode.includes("over") ? "Oversized" : "Regular");

      const candidate: CartItemView = {
        id:
          typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
            ? crypto.randomUUID()
            : `bag_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        productId: input.productId,
        productSlug: input.productSlug || "",
        productName: input.productName || "VYBEX Custom Tee",
        variantId: input.variantId,
        sku: input.sku || `VYBEX-${isDark ? "BLK" : "WHT"}-${sizeCode}`,
        colorCode: isDark ? "black" : "white",
        colorName: normalizedColorName,
        fitCode: fitCode.includes("over") ? "oversized" : "regular",
        fitName: normalizedFitName,
        sizeCode,
        quantity: qty,
        unitPriceMinor: Math.max(0, Number(input.unitPriceMinor) || 0),
        lineTotalMinor: Math.max(0, Number(input.unitPriceMinor) || 0) * qty,
        customConfig: input.customConfig,
        frontPreviewDataUrl: input.frontPreviewDataUrl ?? input.thumbnailDataUrl ?? null,
        backPreviewDataUrl: input.backPreviewDataUrl ?? null,
        thumbnailDataUrl: input.thumbnailDataUrl ?? input.frontPreviewDataUrl ?? null,
        rightsDeclared: input.rightsDeclared ?? hasArtwork,
      };

      const existingItems = readStoredItems();
      const targetKey = makeItemKey(candidate);
      const matchIdx = existingItems.findIndex((item) => makeItemKey(item) === targetKey);

      let nextItems: CartItemView[];
      if (matchIdx >= 0) {
        nextItems = existingItems.map((item, idx) =>
          idx === matchIdx
            ? {
                ...item,
                quantity: Math.min(200, item.quantity + qty),
                thumbnailDataUrl: candidate.thumbnailDataUrl ?? item.thumbnailDataUrl ?? null,
                frontPreviewDataUrl:
                  candidate.frontPreviewDataUrl ?? item.frontPreviewDataUrl ?? null,
                backPreviewDataUrl:
                  candidate.backPreviewDataUrl ?? item.backPreviewDataUrl ?? null,
              }
            : item
        );
      } else {
        nextItems = [...existingItems, candidate];
      }

      const nextState = commitLocal(nextItems);
      setLastAddedAt(Date.now());

      // Best-effort background sync to server API (does not block or clobber local bag if iframe drops cookies)
      void fetch("/api/cart", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: candidate.productId,
          variantId: candidate.variantId,
          quantity: candidate.quantity,
          customConfig: candidate.customConfig,
          frontPreviewDataUrl: null,
          backPreviewDataUrl: null,
        }),
      }).catch(() => {});

      return { ok: true, itemCount: nextState.itemCount };
    },
    [commitLocal]
  );

  const updateQuantity = useCallback(
    async (itemId: string, quantity: number) => {
      const clamped = Math.max(1, Math.min(200, Math.round(Number(quantity) || 1)));
      const nextItems = readStoredItems().map((item) =>
        item.id === itemId ? { ...item, quantity: clamped } : item
      );
      commitLocal(nextItems);

      void fetch("/api/cart", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ itemId, quantity: clamped }),
      }).catch(() => {});
    },
    [commitLocal]
  );

  const removeItem = useCallback(
    async (itemId: string) => {
      const nextItems = readStoredItems().filter((item) => item.id !== itemId);
      commitLocal(nextItems);

      void fetch(`/api/cart?itemId=${encodeURIComponent(itemId)}`, {
        method: "DELETE",
      }).catch(() => {});
    },
    [commitLocal]
  );

  const clearCart = useCallback(async () => {
    commitLocal([]);
    void fetch("/api/cart", { method: "DELETE" }).catch(() => {});
  }, [commitLocal]);

  return (
    <CartContext.Provider
      value={{
        cart,
        loading,
        lastAddedAt,
        refreshCart,
        addToBag,
        updateQuantity,
        removeItem,
        clearCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  return useContext(CartContext);
}
