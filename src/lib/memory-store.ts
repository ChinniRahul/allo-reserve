import { ApiError } from "./errors";
import type { Product, Reservation, Warehouse } from "./types";
import type { CreateReservationInput } from "./validation";

const now = () => new Date();
const ttlSeconds = () => Number(process.env.RESERVATION_TTL_SECONDS ?? 600);

const warehouses: Warehouse[] = [
  { id: "11111111-1111-4111-8111-111111111111", code: "BLR", name: "Bengaluru Fulfillment", city: "Bengaluru" },
  { id: "22222222-2222-4222-8222-222222222222", code: "MUM", name: "Mumbai West Hub", city: "Mumbai" },
  { id: "33333333-3333-4333-8333-333333333333", code: "DEL", name: "Delhi North Hub", city: "Delhi" },
];

const products: Product[] = [
  {
    id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
    sku: "ALLO-TEE-001",
    name: "Everyday Recovery Tee",
    description: "Breathable cotton tee for post-work comfort.",
    priceCents: 129900,
    stock: [],
  },
  {
    id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
    sku: "ALLO-BTL-002",
    name: "Hydration Steel Bottle",
    description: "Insulated bottle for clinics, travel, and long shifts.",
    priceCents: 89900,
    stock: [],
  },
  {
    id: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
    sku: "ALLO-KIT-003",
    name: "Care Essentials Kit",
    description: "Compact bundle for first-time customers.",
    priceCents: 249900,
    stock: [],
  },
  {
    id: "dddddddd-dddd-4ddd-8ddd-dddddddddddd",
    sku: "ALLO-JRN-004",
    name: "Wellness Check-in Journal",
    description: "Guided daily pages for habits, mood, and recovery notes.",
    priceCents: 69900,
    stock: [],
  },
  {
    id: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee",
    sku: "ALLO-MSK-005",
    name: "Restful Sleep Mask",
    description: "Soft blackout mask for travel, rest, and overnight recovery.",
    priceCents: 54900,
    stock: [],
  },
  {
    id: "ffffffff-ffff-4fff-8fff-ffffffffffff",
    sku: "ALLO-ORG-006",
    name: "Travel Care Organizer",
    description: "Pocketed organizer for care kits, bottles, and essentials.",
    priceCents: 159900,
    stock: [],
  },
];

const totals = new Map<string, { totalUnits: number; reservedUnits: number }>([
  ["aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa:11111111-1111-4111-8111-111111111111", { totalUnits: 8, reservedUnits: 0 }],
  ["aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa:22222222-2222-4222-8222-222222222222", { totalUnits: 4, reservedUnits: 0 }],
  ["aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa:33333333-3333-4333-8333-333333333333", { totalUnits: 2, reservedUnits: 0 }],
  ["bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb:11111111-1111-4111-8111-111111111111", { totalUnits: 5, reservedUnits: 0 }],
  ["bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb:22222222-2222-4222-8222-222222222222", { totalUnits: 7, reservedUnits: 0 }],
  ["bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb:33333333-3333-4333-8333-333333333333", { totalUnits: 1, reservedUnits: 0 }],
  ["cccccccc-cccc-4ccc-8ccc-cccccccccccc:11111111-1111-4111-8111-111111111111", { totalUnits: 3, reservedUnits: 0 }],
  ["cccccccc-cccc-4ccc-8ccc-cccccccccccc:22222222-2222-4222-8222-222222222222", { totalUnits: 2, reservedUnits: 0 }],
  ["cccccccc-cccc-4ccc-8ccc-cccccccccccc:33333333-3333-4333-8333-333333333333", { totalUnits: 5, reservedUnits: 0 }],
  ["dddddddd-dddd-4ddd-8ddd-dddddddddddd:11111111-1111-4111-8111-111111111111", { totalUnits: 6, reservedUnits: 0 }],
  ["dddddddd-dddd-4ddd-8ddd-dddddddddddd:22222222-2222-4222-8222-222222222222", { totalUnits: 3, reservedUnits: 0 }],
  ["dddddddd-dddd-4ddd-8ddd-dddddddddddd:33333333-3333-4333-8333-333333333333", { totalUnits: 4, reservedUnits: 0 }],
  ["eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee:11111111-1111-4111-8111-111111111111", { totalUnits: 4, reservedUnits: 0 }],
  ["eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee:22222222-2222-4222-8222-222222222222", { totalUnits: 6, reservedUnits: 0 }],
  ["eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee:33333333-3333-4333-8333-333333333333", { totalUnits: 2, reservedUnits: 0 }],
  ["ffffffff-ffff-4fff-8fff-ffffffffffff:11111111-1111-4111-8111-111111111111", { totalUnits: 2, reservedUnits: 0 }],
  ["ffffffff-ffff-4fff-8fff-ffffffffffff:22222222-2222-4222-8222-222222222222", { totalUnits: 3, reservedUnits: 0 }],
  ["ffffffff-ffff-4fff-8fff-ffffffffffff:33333333-3333-4333-8333-333333333333", { totalUnits: 4, reservedUnits: 0 }],
]);

const reservations = new Map<string, Reservation>();

function stockKey(productId: string, warehouseId: string) {
  return `${productId}:${warehouseId}`;
}

function cleanupExpired() {
  for (const reservation of reservations.values()) {
    if (reservation.status !== "pending") continue;
    if (new Date(reservation.expiresAt).getTime() > Date.now()) continue;
    const stock = totals.get(stockKey(reservation.productId, reservation.warehouseId));
    if (stock) stock.reservedUnits = Math.max(0, stock.reservedUnits - reservation.quantity);
    reservation.status = "released";
    reservation.releasedAt = now().toISOString();
  }
}

function hydrateProducts(): Product[] {
  cleanupExpired();
  return products.map((product) => ({
    ...product,
    stock: warehouses.map((warehouse) => {
      const stock = totals.get(stockKey(product.id, warehouse.id)) ?? { totalUnits: 0, reservedUnits: 0 };
      return {
        ...warehouse,
        totalUnits: stock.totalUnits,
        reservedUnits: stock.reservedUnits,
        availableUnits: stock.totalUnits - stock.reservedUnits,
      };
    }),
  }));
}

function mapReservation(input: Reservation) {
  cleanupExpired();
  return reservations.get(input.id) ?? input;
}

export const memoryStore = {
  listProducts() {
    return hydrateProducts();
  },
  listWarehouses() {
    return warehouses;
  },
  createReservation(input: CreateReservationInput) {
    cleanupExpired();
    const product = products.find((item) => item.id === input.productId);
    const warehouse = warehouses.find((item) => item.id === input.warehouseId);
    const stock = totals.get(stockKey(input.productId, input.warehouseId));
    if (!product || !warehouse || !stock) {
      throw new ApiError(404, "stock_not_found", "No stock exists for that product and warehouse.");
    }
    const available = stock.totalUnits - stock.reservedUnits;
    if (available < input.quantity) {
      throw new ApiError(409, "insufficient_stock", `Only ${available} units available in this warehouse.`);
    }
    stock.reservedUnits += input.quantity;
    const createdAt = now();
    const reservation: Reservation = {
      id: crypto.randomUUID(),
      productId: product.id,
      productName: product.name,
      productSku: product.sku,
      warehouseId: warehouse.id,
      warehouseName: warehouse.name,
      warehouseCode: warehouse.code,
      quantity: input.quantity,
      status: "pending",
      expiresAt: new Date(createdAt.getTime() + ttlSeconds() * 1000).toISOString(),
      createdAt: createdAt.toISOString(),
      confirmedAt: null,
      releasedAt: null,
    };
    reservations.set(reservation.id, reservation);
    return reservation;
  },
  getReservation(id: string) {
    cleanupExpired();
    const reservation = reservations.get(id);
    if (!reservation) throw new ApiError(404, "reservation_not_found", "Reservation not found.");
    return mapReservation(reservation);
  },
  confirmReservation(id: string) {
    cleanupExpired();
    const reservation = this.getReservation(id);
    if (reservation.status === "confirmed") return reservation;
    if (reservation.status === "released") {
      throw new ApiError(410, "reservation_expired", "This reservation expired. Please reserve again.");
    }
    if (new Date(reservation.expiresAt).getTime() <= Date.now()) {
      this.releaseReservation(id);
      throw new ApiError(410, "reservation_expired", "This reservation expired. Please reserve again.");
    }
    const stock = totals.get(stockKey(reservation.productId, reservation.warehouseId));
    if (stock) {
      stock.totalUnits -= reservation.quantity;
      stock.reservedUnits -= reservation.quantity;
    }
    reservation.status = "confirmed";
    reservation.confirmedAt = now().toISOString();
    return reservation;
  },
  releaseReservation(id: string) {
    const reservation = this.getReservation(id);
    if (reservation.status === "released") return reservation;
    if (reservation.status === "confirmed") {
      throw new ApiError(409, "reservation_confirmed", "Confirmed reservations cannot be released.");
    }
    const stock = totals.get(stockKey(reservation.productId, reservation.warehouseId));
    if (stock) stock.reservedUnits = Math.max(0, stock.reservedUnits - reservation.quantity);
    reservation.status = "released";
    reservation.releasedAt = now().toISOString();
    return reservation;
  },
  cleanupExpired() {
    cleanupExpired();
    return { releasedGroups: 0 };
  },
};
