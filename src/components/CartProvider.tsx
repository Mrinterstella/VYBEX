"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import type { TShirtCustomConfig } from "@/lib/types";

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

interface CartContextValue {
  cart: CartState;
  loading: boolean;
  refreshCart: () => Promise<void>;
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

const CartContext = createContext<CartContextValue>({
  cart: emptyCart,
  loading: false,
  refreshCart: async () => {},
  updateQuantity: async () => {},
  removeItem: async () => {},
  clearCart: async () => {},
});

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [cart, setCart] = useState<CartState>(emptyCart);
  const [loading, setLoading] = useState(true);

  const refreshCart = useCallback(async () => {
    try {
      const res = await fetch("/api/cart", { cache: "no-store" });
      const json = await res.json();
      if (json.ok && json.data) {
        setCart(json.data);
      }
    } catch {
      // keep existing state on transient error
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshCart();
  }, [refreshCart]);

  const updateQuantity = useCallback(async (itemId: string, quantity: number) => {
    const res = await fetch("/api/cart", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ itemId, quantity }),
    });
    const json = await res.json();
    if (json.ok && json.data) setCart(json.data);
  }, []);

  const removeItem = useCallback(async (itemId: string) => {
    const res = await fetch(`/api/cart?itemId=${encodeURIComponent(itemId)}`, {
      method: "DELETE",
    });
    const json = await res.json();
    if (json.ok && json.data) setCart(json.data);
  }, []);

  const clearCart = useCallback(async () => {
    const res = await fetch("/api/cart", { method: "DELETE" });
    const json = await res.json();
    if (json.ok && json.data) setCart(json.data);
  }, []);

  return (
    <CartContext.Provider
      value={{ cart, loading, refreshCart, updateQuantity, removeItem, clearCart }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  return useContext(CartContext);
}
