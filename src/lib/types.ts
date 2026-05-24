export type Warehouse = {
  id: string;
  code: string;
  name: string;
  city: string;
};

export type ProductStock = Warehouse & {
  totalUnits: number;
  reservedUnits: number;
  availableUnits: number;
};

export type Product = {
  id: string;
  sku: string;
  name: string;
  description: string;
  priceCents: number;
  stock: ProductStock[];
};

export type ReservationStatus = "pending" | "confirmed" | "released";

export type Reservation = {
  id: string;
  productId: string;
  productName: string;
  productSku: string;
  warehouseId: string;
  warehouseName: string;
  warehouseCode: string;
  quantity: number;
  status: ReservationStatus;
  expiresAt: string;
  createdAt: string;
  confirmedAt: string | null;
  releasedAt: string | null;
};
