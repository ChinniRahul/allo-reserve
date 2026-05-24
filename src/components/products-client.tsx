"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, CheckCircle2, Loader2, PackageCheck, RefreshCw, ShoppingBag, ShoppingCart } from "lucide-react";
import type { Product } from "@/lib/types";
import { apiFetch, formatCurrency } from "./api";
import CartButton from "./cart-button";
import { useCart } from "./cart-provider";
import LogoutButton from "./logout-button";
import ThemeToggle from "./theme-toggle";

type ProductsResponse = {
  products: Product[];
};

type ReserveState = {
  productId: string;
  warehouseId: string;
  quantity: number;
};

const productImages: Record<string, string> = {
  "ALLO-TEE-001": "/products/recovery-tee.svg",
  "ALLO-BTL-002": "/products/steel-bottle.svg",
  "ALLO-KIT-003": "/products/care-kit.svg",
  "ALLO-JRN-004": "/products/wellness-journal.svg",
  "ALLO-MSK-005": "/products/sleep-mask.svg",
  "ALLO-ORG-006": "/products/travel-organizer.svg",
};

export default function ProductsClient() {
  const router = useRouter();
  const { addItem } = useCart();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [reserving, setReserving] = useState<string | null>(null);
  const [message, setMessage] = useState<{ type: "error" | "success"; text: string } | null>(null);
  const [quantities, setQuantities] = useState<Record<string, number>>({});

  async function loadProducts(background = false) {
    if (background) setRefreshing(true);
    else setLoading(true);
    try {
      const response = await apiFetch<ProductsResponse>("/api/products", { cache: "no-store" });
      setProducts(response.products);
    } catch (error) {
      setMessage({
        type: "error",
        text: error instanceof Error ? error.message : "Unable to load products.",
      });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  useEffect(() => {
    void loadProducts();
  }, []);

  const totalAvailable = useMemo(
    () =>
      products.reduce(
        (sum, product) =>
          sum + product.stock.reduce((inner, stock) => inner + stock.availableUnits, 0),
        0,
      ),
    [products],
  );

  async function reserve({ productId, warehouseId, quantity }: ReserveState) {
    const key = `${productId}:${warehouseId}`;
    setReserving(key);
    setMessage(null);

    try {
      const response = await apiFetch<{ reservation: { id: string } }>("/api/reservations", {
        method: "POST",
        headers: {
          "Idempotency-Key": crypto.randomUUID(),
        },
        body: JSON.stringify({ productId, warehouseId, quantity }),
      });
      setMessage({ type: "success", text: "Inventory reserved. Taking you to checkout." });
      router.push(`/reservations/${response.reservation.id}`);
      router.refresh();
    } catch (error) {
      setMessage({
        type: "error",
        text: error instanceof Error ? error.message : "Reservation failed.",
      });
      await loadProducts(true);
    } finally {
      setReserving(null);
    }
  }

  function cartItemFor(
    product: Product,
    stock: Product["stock"][number],
    quantity: number,
  ) {
    return {
      productId: product.id,
      productName: product.name,
      productSku: product.sku,
      warehouseId: stock.id,
      warehouseCode: stock.code,
      warehouseName: stock.name,
      quantity,
      priceCents: product.priceCents,
    };
  }

  return (
    <main className="shell">
      <header className="topbar">
        <div>
          <p className="eyebrow">Allo Reserve</p>
          <h1>Checkout-safe inventory holds</h1>
          <p className="lede">
            Reserve stock at warehouse level, confirm after payment, or release it when checkout is cancelled.
          </p>
        </div>
        <div className="topActions">
          <CartButton />
          <LogoutButton />
          <ThemeToggle />
          <button className="iconButton" onClick={() => void loadProducts(true)} aria-label="Refresh stock">
            {refreshing ? <Loader2 className="spin" size={18} /> : <RefreshCw size={18} />}
          </button>
        </div>
      </header>

      <section className="statsRow">
        <div>
          <span className="statLabel">Products</span>
          <strong>{products.length}</strong>
        </div>
        <div>
          <span className="statLabel">Available units</span>
          <strong>{totalAvailable}</strong>
        </div>
        <div>
          <span className="statLabel">Hold window</span>
          <strong>10 min</strong>
        </div>
      </section>

      {message ? (
        <div className={`notice ${message.type}`}>
          {message.type === "error" ? <AlertTriangle size={18} /> : <CheckCircle2 size={18} />}
          <span>{message.text}</span>
        </div>
      ) : null}

      {loading ? (
        <div className="loadingPanel">
          <Loader2 className="spin" size={24} />
          Loading inventory
        </div>
      ) : (
        <section className="productGrid">
          {products.map((product) => (
            <article className="productCard" key={product.id}>
              <div className="productImageWrap">
                <img
                  src={productImages[product.sku] ?? "/products/care-kit.svg"}
                  alt={product.name}
                  className="productImage"
                />
              </div>
              <div className="productHeader">
                <div className="productIcon">
                  <ShoppingBag size={22} />
                </div>
                <div>
                  <h2>{product.name}</h2>
                  <p>{product.sku}</p>
                </div>
              </div>
              <p className="description">{product.description}</p>
              <div className="price">{formatCurrency(product.priceCents)}</div>

              <div className="stockList">
                {product.stock.map((stock) => {
                  const key = `${product.id}:${stock.id}`;
                  const quantity = quantities[key] ?? 1;
                  const disabled = stock.availableUnits <= 0 || reserving === key;

                  return (
                    <div className="stockRow" key={stock.id}>
                      <div>
                        <strong>{stock.code}</strong>
                        <span>{stock.city}</span>
                      </div>
                      <div className="availability">
                        <PackageCheck size={16} />
                        {stock.availableUnits} / {stock.totalUnits}
                      </div>
                      <input
                        aria-label={`Quantity for ${product.name} in ${stock.code}`}
                        min={1}
                        max={Math.max(1, stock.availableUnits)}
                        type="number"
                        value={quantity}
                        disabled={stock.availableUnits <= 0}
                        onChange={(event) =>
                          setQuantities((current) => ({
                            ...current,
                            [key]: Math.max(1, Number(event.target.value)),
                          }))
                        }
                      />
                      <button
                        disabled={disabled}
                        onClick={() =>
                          void reserve({
                            productId: product.id,
                            warehouseId: stock.id,
                            quantity,
                          })
                        }
                      >
                        {reserving === key ? <Loader2 className="spin" size={16} /> : "Reserve"}
                      </button>
                      <button
                        className="secondary addCartButton"
                        disabled={stock.availableUnits <= 0}
                        onClick={() => {
                          addItem(cartItemFor(product, stock, quantity));
                          setMessage({ type: "success", text: "Added to cart." });
                        }}
                      >
                        <ShoppingCart size={16} />
                        Cart
                      </button>
                      <button
                        className="buyNowButton"
                        disabled={stock.availableUnits <= 0}
                        onClick={() => {
                          addItem(cartItemFor(product, stock, quantity));
                          router.push("/checkout");
                        }}
                      >
                        Pay
                      </button>
                    </div>
                  );
                })}
              </div>
            </article>
          ))}
        </section>
      )}
    </main>
  );
}
