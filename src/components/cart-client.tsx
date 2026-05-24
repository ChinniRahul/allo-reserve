"use client";

import Link from "next/link";
import { ArrowLeft, Minus, Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { formatCurrency } from "./api";
import CartButton from "./cart-button";
import { useCart } from "./cart-provider";
import LogoutButton from "./logout-button";
import ThemeToggle from "./theme-toggle";

export default function CartClient() {
  const router = useRouter();
  const { items, subtotalCents, itemKey, updateQuantity, removeItem } = useCart();

  return (
    <main className="checkoutShell">
      <div className="checkoutTopbar">
        <Link className="backLink" href="/">
          <ArrowLeft size={16} />
          Inventory
        </Link>
        <div className="topActions">
          <CartButton />
          <LogoutButton />
          <ThemeToggle />
        </div>
      </div>

      <section className="checkoutPanel">
        <h1>Your cart</h1>
        <p className="lede">Review warehouse-level items before reserving stock for checkout.</p>

        {items.length === 0 ? (
          <div className="emptyState">
            <strong>Your cart is empty.</strong>
            <Link href="/">Add products</Link>
          </div>
        ) : (
          <>
            <div className="cartList">
              {items.map((item) => {
                const key = itemKey(item);
                return (
                  <div className="cartLine" key={key}>
                    <div>
                      <strong>{item.productName}</strong>
                      <span>
                        {item.productSku} from {item.warehouseName} ({item.warehouseCode})
                      </span>
                    </div>
                    <div className="quantityStepper">
                      <button
                        aria-label="Decrease quantity"
                        onClick={() => updateQuantity(key, item.quantity - 1)}
                        disabled={item.quantity <= 1}
                      >
                        <Minus size={15} />
                      </button>
                      <span>{item.quantity}</span>
                      <button
                        aria-label="Increase quantity"
                        onClick={() => updateQuantity(key, item.quantity + 1)}
                      >
                        <Plus size={15} />
                      </button>
                    </div>
                    <strong>{formatCurrency(item.priceCents * item.quantity)}</strong>
                    <button
                      className="dangerIcon"
                      aria-label="Remove item"
                      onClick={() => removeItem(key)}
                    >
                      <Trash2 size={17} />
                    </button>
                  </div>
                );
              })}
            </div>
            <div className="cartSummary">
              <span>Subtotal</span>
              <strong>{formatCurrency(subtotalCents)}</strong>
            </div>
            <button className="primary checkoutButton" onClick={() => router.push("/checkout")}>
              Checkout
            </button>
          </>
        )}
      </section>
    </main>
  );
}
