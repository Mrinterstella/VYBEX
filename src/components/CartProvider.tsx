"use client";

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import type { TShirtCustomConfig } from "@/lib/types";
import { sideHasPrintContent } from "@/lib/pricing";

const STORAGE_KEY = "vybex_bag_v1";

export interface CartItemView {
  id: string;
  serverItemId?: string;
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

interface CartServerMeta {
  shippingMinor?: number;
  totalMinor?: number;
  subtotalMinor?: number;
  currencyCode: string;
  currencySymbol: string;
}

interface CartApiPayload {
  items: CartItemView[];
  itemCount?: number;
  subtotalMinor?: number;
  shippingMinor?: number;
  totalMinor?: number;
  currencyCode?: string;
  currencySymbol?: string;
  createdItemId?: string;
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

export interface UpdateBagItemInput {
  itemId: string;
  variantId?: string;
  quantity: number;
  customConfig?: TShirtCustomConfig;
  frontPreviewDataUrl?: string | null;
  backPreviewDataUrl?: string | null;
  thumbnailDataUrl?: string | null;
  colorCode?: string;
  colorName?: string;
  fitCode?: string;
  fitName?: string;
  sizeCode?: string;
  sku?: string;
  unitPriceMinor?: number;
  rightsDeclared?: boolean;
}

interface CartContextValue {
  cart: CartState;
  loading: boolean;
  lastAddedAt: number;
  refreshCart: (forceServer?: boolean) => Promise<void>;
  addToBag: (input: AddToBagInput) => Promise<AddToBagResult>;
  updateItem: (input: UpdateBagItemInput) => Promise<AddToBagResult>;
  updateQuantity: (itemId: string, quantity: number) => Promise<void>;
  removeItem: (itemId: string) => Promise<void>;
  clearCart: () => Promise<void>;
}

const DEFAULT_META: CartServerMeta = {
  currencyCode: "INR",
  currencySymbol: "₹",
};

const emptyCart: CartState = {
  items: [],
  itemCount: 0,
  subtotalMinor: 0,
  shippingMinor: 0,
  totalMinor: 0,
  currencyCode: "INR",
  currencySymbol: "₹",
};

function computeCartState(items: CartItemView[], meta: CartServerMeta = DEFAULT_META): CartState {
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

  const shippingMinor =
    normalized.length === 0
      ? 0
      : typeof meta.shippingMinor === "number" && Number.isFinite(meta.shippingMinor)
        ? Math.max(0, meta.shippingMinor)
        : 0;

  return {
    items: normalized,
    itemCount,
    subtotalMinor,
    shippingMinor,
    totalMinor: subtotalMinor + shippingMinor,
    currencyCode: meta.currencyCode || "INR",
    currencySymbol: meta.currencySymbol || "₹",
  };
}

function extractMeta(data: CartApiPayload, fallback: CartServerMeta): CartServerMeta {
  return {
    shippingMinor:
      typeof data.shippingMinor === "number" ? data.shippingMinor : fallback.shippingMinor,
    currencyCode: data.currencyCode || fallback.currencyCode || "INR",
    currencySymbol: data.currencySymbol || fallback.currencySymbol || "₹",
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

function mergeServerItemsWithLocal(
  serverItems: CartItemView[],
  localItems: CartItemView[]
): CartItemView[] {
  const usedLocalIds = new Set<string>();

  return serverItems.map((serverItem) => {
    const serverKey = makeItemKey(serverItem);
    const localMatch =
      localItems.find(
        (local) =>
          !usedLocalIds.has(local.id) &&
          (local.serverItemId === serverItem.id || local.id === serverItem.id)
      ) ??
      localItems.find(
        (local) => !usedLocalIds.has(local.id) && makeItemKey(local) === serverKey
      );

    if (localMatch) {
      usedLocalIds.add(localMatch.id);
    }

    const frontPreview =
      serverItem.frontPreviewDataUrl ?? localMatch?.frontPreviewDataUrl ?? null;
    const backPreview =
      serverItem.backPreviewDataUrl ?? localMatch?.backPreviewDataUrl ?? null;
    const thumbnail =
      localMatch?.thumbnailDataUrl ??
      serverItem.thumbnailDataUrl ??
      frontPreview ??
      backPreview ??
      null;

    return {
      ...serverItem,
      id: serverItem.id,
      serverItemId: serverItem.id,
      frontPreviewDataUrl: frontPreview,
      backPreviewDataUrl: backPreview,
      thumbnailDataUrl: thumbnail,
    };
  });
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
        frontPreviewDataUrl:
          item.frontPreviewDataUrl && item.frontPreviewDataUrl.length < 40_000
            ? item.frontPreviewDataUrl
            : null,
        backPreviewDataUrl:
          item.backPreviewDataUrl && item.backPreviewDataUrl.length < 40_000
            ? item.backPreviewDataUrl
            : null,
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
  updateItem: async () => ({ ok: false, error: "Bag not initialized.", itemCount: 0 }),
  updateQuantity: async () => {},
  removeItem: async () => {},
  clearCart: async () => {},
});

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [cart, setCart] = useState<CartState>(emptyCart);
  const [loading, setLoading] = useState(true);
  const [lastAddedAt, setLastAddedAt] = useState(0);
  const metaRef = useRef<CartServerMeta>(DEFAULT_META);

  const commitLocal = useCallback(
    (items: CartItemView[], nextMeta?: CartServerMeta): CartState => {
      if (nextMeta) {
        metaRef.current = nextMeta;
      }
      const nextState = computeCartState(items, metaRef.current);
      setCart(nextState);
      writeStoredItems(nextState.items);
      return nextState;
    },
    []
  );

  const refreshCart = useCallback(
    async (forceServer = false) => {
      const localItems = readStoredItems();
      if (localItems.length > 0 && !forceServer) {
        setCart(computeCartState(localItems, metaRef.current));
        setLoading(false);
      }

      try {
        const res = await fetch("/api/cart", { cache: "no-store" });
        const json = await res.json();
        if (res.ok && json.ok && json.data && Array.isArray(json.data.items)) {
          const data = json.data as CartApiPayload;
          const nextMeta = extractMeta(data, metaRef.current);
          const serverItems = data.items;

          if (serverItems.length > 0) {
            const merged = mergeServerItemsWithLocal(serverItems, localItems);
            commitLocal(merged, nextMeta);
          } else {
            // Preserve local items if the server returned empty (e.g., dropped session cookie in iframe)
            metaRef.current = nextMeta;
            setCart(computeCartState(localItems, nextMeta));
          }
        } else {
          setCart(computeCartState(localItems, metaRef.current));
        }
      } catch {
        setCart(computeCartState(localItems, metaRef.current));
      } finally {
        setLoading(false);
      }
    },
    [commitLocal]
  );

  useEffect(() => {
    void refreshCart(false);

    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) {
        setCart(computeCartState(readStoredItems(), metaRef.current));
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
      const normalizedColorName = input.colorName || (isDark ? "BLACK" : "WHITE");
      const normalizedFitName =
        input.fitName || (fitCode.includes("over") ? "Oversized" : "Regular");

      const localId =
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : `bag_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

      const candidate: CartItemView = {
        id: localId,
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

      const upsertLocal = (itemToSave: CartItemView): CartItemView[] => {
        if (matchIdx >= 0) {
          return existingItems.map((item, idx) =>
            idx === matchIdx
              ? {
                  ...item,
                  id: itemToSave.id,
                  serverItemId: itemToSave.serverItemId ?? item.serverItemId,
                  quantity: Math.min(200, item.quantity + qty),
                  thumbnailDataUrl:
                    itemToSave.thumbnailDataUrl ?? item.thumbnailDataUrl ?? null,
                  frontPreviewDataUrl:
                    itemToSave.frontPreviewDataUrl ?? item.frontPreviewDataUrl ?? null,
                  backPreviewDataUrl:
                    itemToSave.backPreviewDataUrl ?? item.backPreviewDataUrl ?? null,
                }
              : item
          );
        }
        return [...existingItems, itemToSave];
      };

      try {
        const res = await fetch("/api/cart", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            productId: candidate.productId,
            variantId: candidate.variantId,
            quantity: candidate.quantity,
            customConfig: candidate.customConfig,
            frontPreviewDataUrl: candidate.frontPreviewDataUrl,
            backPreviewDataUrl: candidate.backPreviewDataUrl,
          }),
        });
        const json = await res.json().catch(() => null);

        if (!res.ok || !json?.ok || !json.data || !Array.isArray(json.data.items)) {
          return {
            ok: false,
            error: json?.error || "Could not add this item to your bag on the server.",
            itemCount: existingItems.reduce((s, i) => s + (Number(i.quantity) || 1), 0),
          };
        }

        const data = json.data as CartApiPayload;
        const nextMeta = extractMeta(data, metaRef.current);
        const createdItemId = data.createdItemId;
        const candidateWithServerId: CartItemView = createdItemId
          ? { ...candidate, id: createdItemId, serverItemId: createdItemId }
          : candidate;

        const previewPool = upsertLocal(candidateWithServerId);
        const merged = mergeServerItemsWithLocal(data.items, previewPool);

        const nextState = commitLocal(merged, nextMeta);
        setLastAddedAt(Date.now());
        return { ok: true, itemCount: nextState.itemCount };
      } catch {
        return {
          ok: false,
          error: "Network error while saving to your bag. Please try again.",
          itemCount: existingItems.reduce((s, i) => s + (Number(i.quantity) || 1), 0),
        };
      }
    },
    [commitLocal]
  );

  const updateItem = useCallback(
    async (input: UpdateBagItemInput): Promise<AddToBagResult> => {
      const currentItems = readStoredItems();
      const target = currentItems.find(
        (item) => item.id === input.itemId || item.serverItemId === input.itemId
      );
      const apiItemId = target?.serverItemId ?? target?.id ?? input.itemId;
      const clampedQty = Math.max(1, Math.min(200, Math.round(Number(input.quantity) || 1)));

      try {
        const res = await fetch("/api/cart", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            itemId: apiItemId,
            quantity: clampedQty,
            ...(input.variantId ? { variantId: input.variantId } : {}),
            ...(input.customConfig ? { customConfig: input.customConfig } : {}),
            ...(input.frontPreviewDataUrl !== undefined
              ? { frontPreviewDataUrl: input.frontPreviewDataUrl }
              : {}),
            ...(input.backPreviewDataUrl !== undefined
              ? { backPreviewDataUrl: input.backPreviewDataUrl }
              : {}),
          }),
        });
        const json = await res.json().catch(() => null);

        if (!res.ok || !json?.ok || !json.data || !Array.isArray(json.data.items)) {
          return {
            ok: false,
            error: json?.error || "Could not update this item in your bag.",
            itemCount: currentItems.reduce((s, i) => s + (Number(i.quantity) || 1), 0),
          };
        }

        const data = json.data as CartApiPayload;
        const nextMeta = extractMeta(data, metaRef.current);
        const patchedLocal = currentItems.map((item) => {
          if (item.id !== input.itemId && item.serverItemId !== input.itemId) return item;
          return {
            ...item,
            quantity: clampedQty,
            ...(input.variantId ? { variantId: input.variantId } : {}),
            ...(input.sku ? { sku: input.sku } : {}),
            ...(input.colorCode ? { colorCode: input.colorCode } : {}),
            ...(input.colorName ? { colorName: input.colorName } : {}),
            ...(input.fitCode ? { fitCode: input.fitCode } : {}),
            ...(input.fitName ? { fitName: input.fitName } : {}),
            ...(input.sizeCode ? { sizeCode: input.sizeCode } : {}),
            ...(input.unitPriceMinor !== undefined ? { unitPriceMinor: input.unitPriceMinor } : {}),
            ...(input.customConfig ? { customConfig: input.customConfig } : {}),
            ...(input.rightsDeclared !== undefined ? { rightsDeclared: input.rightsDeclared } : {}),
            ...(input.frontPreviewDataUrl !== undefined
              ? { frontPreviewDataUrl: input.frontPreviewDataUrl }
              : {}),
            ...(input.backPreviewDataUrl !== undefined
              ? { backPreviewDataUrl: input.backPreviewDataUrl }
              : {}),
            ...(input.thumbnailDataUrl !== undefined
              ? { thumbnailDataUrl: input.thumbnailDataUrl }
              : {}),
          };
        });
        const merged = mergeServerItemsWithLocal(data.items, patchedLocal);
        const nextState = commitLocal(merged, nextMeta);
        setLastAddedAt(Date.now());
        return { ok: true, itemCount: nextState.itemCount };
      } catch {
        return {
          ok: false,
          error: "Network error while updating your bag item. Please try again.",
          itemCount: currentItems.reduce((s, i) => s + (Number(i.quantity) || 1), 0),
        };
      }
    },
    [commitLocal]
  );

  const updateQuantity = useCallback(
    async (itemId: string, quantity: number) => {
      const clamped = Math.max(1, Math.min(200, Math.round(Number(quantity) || 1)));
      const currentItems = readStoredItems();
      const target = currentItems.find(
        (item) => item.id === itemId || item.serverItemId === itemId
      );
      const apiItemId = target?.serverItemId ?? target?.id ?? itemId;

      const nextItems = currentItems.map((item) =>
        item.id === itemId || item.serverItemId === itemId
          ? { ...item, quantity: clamped }
          : item
      );
      commitLocal(nextItems);

      try {
        const res = await fetch("/api/cart", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ itemId: apiItemId, quantity: clamped }),
        });
        const json = await res.json().catch(() => null);
        if (res.ok && json?.ok && json.data && Array.isArray(json.data.items)) {
          const data = json.data as CartApiPayload;
          const nextMeta = extractMeta(data, metaRef.current);
          if (data.items.length > 0) {
            commitLocal(mergeServerItemsWithLocal(data.items, nextItems), nextMeta);
          } else {
            metaRef.current = nextMeta;
            setCart(computeCartState(nextItems, nextMeta));
          }
        }
      } catch {
        // Keep optimistic local update
      }
    },
    [commitLocal]
  );

  const removeItem = useCallback(
    async (itemId: string) => {
      const currentItems = readStoredItems();
      const target = currentItems.find(
        (item) => item.id === itemId || item.serverItemId === itemId
      );
      const apiItemId = target?.serverItemId ?? target?.id ?? itemId;

      const nextItems = currentItems.filter(
        (item) => item.id !== itemId && item.serverItemId !== itemId
      );
      commitLocal(nextItems);

      try {
        const res = await fetch(`/api/cart?itemId=${encodeURIComponent(apiItemId)}`, {
          method: "DELETE",
        });
        const json = await res.json().catch(() => null);
        if (res.ok && json?.ok && json.data && Array.isArray(json.data.items)) {
          const data = json.data as CartApiPayload;
          const nextMeta = extractMeta(data, metaRef.current);
          metaRef.current = nextMeta;
          setCart(computeCartState(nextItems, nextMeta));
        }
      } catch {
        // Keep optimistic local update
      }
    },
    [commitLocal]
  );

  const clearCart = useCallback(async () => {
    commitLocal([], { ...metaRef.current, shippingMinor: 0 });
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
        updateItem,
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
