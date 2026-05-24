"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";

export type CartItem = {
  productId: string;
  productName: string;
  productSku: string;
  warehouseId: string;
  warehouseCode: string;
  warehouseName: string;
  quantity: number;
  priceCents: number;
};

type CartContextValue = {
  items: CartItem[];
  count: number;
  subtotalCents: number;
  addItem: (item: CartItem) => void;
  updateQuantity: (key: string, quantity: number) => void;
  removeItem: (key: string) => void;
  clearCart: () => void;
  itemKey: (item: Pick<CartItem, "productId" | "warehouseId">) => string;
};

const CartContext = createContext<CartContextValue | null>(null);
const STORAGE_KEY = "allo-cart";

function keyFor(item: Pick<CartItem, "productId" | "warehouseId">) {
  return `${item.productId}:${item.warehouseId}`;
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);

  useEffect(() => {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored) {
      setItems(JSON.parse(stored) as CartItem[]);
    }
  }, []);

  useEffect(() => {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  }, [items]);

  const value = useMemo<CartContextValue>(() => {
    const subtotalCents = items.reduce(
      (sum, item) => sum + item.priceCents * item.quantity,
      0,
    );

    return {
      items,
      count: items.reduce((sum, item) => sum + item.quantity, 0),
      subtotalCents,
      itemKey: keyFor,
      addItem(nextItem) {
        setItems((current) => {
          const key = keyFor(nextItem);
          const existing = current.find((item) => keyFor(item) === key);
          if (!existing) return [...current, nextItem];
          return current.map((item) =>
            keyFor(item) === key
              ? { ...item, quantity: item.quantity + nextItem.quantity }
              : item,
          );
        });
      },
      updateQuantity(key, quantity) {
        setItems((current) =>
          current.map((item) =>
            keyFor(item) === key ? { ...item, quantity: Math.max(1, quantity) } : item,
          ),
        );
      },
      removeItem(key) {
        setItems((current) => current.filter((item) => keyFor(item) !== key));
      },
      clearCart() {
        setItems([]);
      },
    };
  }, [items]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error("useCart must be used inside CartProvider.");
  }
  return context;
}
