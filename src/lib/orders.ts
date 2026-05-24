import type { CartItem } from "@/components/cart-provider";

export type OrderPayment = {
  method: "upi" | "card" | "wallet";
  label: string;
};

export type OrderReservation = {
  id: string;
  productName: string;
  warehouseCode: string;
  quantity: number;
};

export type OrderRecord = {
  id: string;
  createdAt: string;
  items: CartItem[];
  reservations: OrderReservation[];
  subtotalCents: number;
  payment: OrderPayment;
};

const STORAGE_KEY = "allo-orders";

export function loadOrders(): OrderRecord[] {
  if (typeof window === "undefined") return [];
  const stored = window.localStorage.getItem(STORAGE_KEY);
  return stored ? (JSON.parse(stored) as OrderRecord[]) : [];
}

export function saveOrder(order: OrderRecord) {
  const orders = loadOrders();
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify([order, ...orders]));
}

export function findOrder(id: string) {
  return loadOrders().find((order) => order.id === id) ?? null;
}
