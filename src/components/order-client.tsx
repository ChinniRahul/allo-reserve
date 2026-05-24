"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowLeft, CheckCircle2, ReceiptText } from "lucide-react";
import CartButton from "./cart-button";
import { formatCurrency } from "./api";
import LogoutButton from "./logout-button";
import ThemeToggle from "./theme-toggle";
import { findOrder, type OrderRecord } from "@/lib/orders";

export default function OrderClient({ orderId }: { orderId: string }) {
  const [order, setOrder] = useState<OrderRecord | null>(null);

  useEffect(() => {
    setOrder(findOrder(orderId));
  }, [orderId]);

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
        {order ? (
          <>
            <div className="receiptHero">
              <CheckCircle2 size={34} />
              <div>
                <p className="eyebrow">Order confirmed</p>
                <h1>Payment successful</h1>
              </div>
            </div>
            <div className="receiptMeta">
              <div>
                <span>Order ID</span>
                <strong>{order.id}</strong>
              </div>
              <div>
                <span>Paid with</span>
                <strong>{order.payment.label}</strong>
              </div>
              <div>
                <span>Total</span>
                <strong>{formatCurrency(order.subtotalCents)}</strong>
              </div>
            </div>

            <div className="receiptList">
              <h2>
                <ReceiptText size={18} />
                Items
              </h2>
              {order.items.map((item) => (
                <div className="receiptLine" key={`${item.productId}:${item.warehouseId}`}>
                  <div>
                    <strong>{item.productName}</strong>
                    <span>
                      {item.quantity} from {item.warehouseName} ({item.warehouseCode})
                    </span>
                  </div>
                  <strong>{formatCurrency(item.priceCents * item.quantity)}</strong>
                </div>
              ))}
            </div>

            <div className="receiptList">
              <h2>Reservations confirmed</h2>
              {order.reservations.map((reservation) => (
                <div className="receiptLine" key={reservation.id}>
                  <div>
                    <strong>{reservation.productName}</strong>
                    <span>
                      {reservation.quantity} unit{reservation.quantity === 1 ? "" : "s"} in{" "}
                      {reservation.warehouseCode}
                    </span>
                  </div>
                  <code>{reservation.id}</code>
                </div>
              ))}
            </div>
          </>
        ) : (
          <div className="emptyState">
            <strong>Order not found.</strong>
            <Link href="/">Back to inventory</Link>
          </div>
        )}
      </section>
    </main>
  );
}
