"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowLeft, CheckCircle2, CreditCard, Landmark, Loader2, Smartphone } from "lucide-react";
import { useRouter } from "next/navigation";
import { apiFetch, formatCurrency } from "./api";
import CartButton from "./cart-button";
import { useCart } from "./cart-provider";
import LogoutButton from "./logout-button";
import ThemeToggle from "./theme-toggle";

type ReservationResponse = {
  reservation: {
    id: string;
    productName: string;
    warehouseCode: string;
    quantity: number;
  };
};

type PaymentMethod = "upi" | "card" | "wallet";

const paymentOptions: Array<{
  id: PaymentMethod;
  label: string;
  icon: React.ReactNode;
}> = [
  { id: "upi", label: "UPI", icon: <Smartphone size={18} /> },
  { id: "card", label: "Card", icon: <CreditCard size={18} /> },
  { id: "wallet", label: "Wallet", icon: <Landmark size={18} /> },
];

export default function CheckoutClient() {
  const router = useRouter();
  const { items, subtotalCents, clearCart } = useCart();
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("upi");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ type: "error" | "success"; text: string } | null>(null);

  async function payNow() {
    setBusy(true);
    setMessage(null);

    try {
      if (items.length === 0) {
        throw new Error("Your cart is empty.");
      }

      const reservations: ReservationResponse["reservation"][] = [];
      for (const item of items) {
        const created = await apiFetch<ReservationResponse>("/api/reservations", {
          method: "POST",
          headers: { "Idempotency-Key": crypto.randomUUID() },
          body: JSON.stringify({
            productId: item.productId,
            warehouseId: item.warehouseId,
            quantity: item.quantity,
          }),
        });
        reservations.push(created.reservation);
      }

      for (const reservation of reservations) {
        await apiFetch<ReservationResponse>(`/api/reservations/${reservation.id}/confirm`, {
          method: "POST",
          headers: { "Idempotency-Key": crypto.randomUUID() },
        });
      }

      clearCart();
      setMessage({
        type: "success",
        text: `Payment via ${paymentMethod.toUpperCase()} completed. ${reservations.length} reservation${reservations.length === 1 ? "" : "s"} confirmed.`,
      });
      router.refresh();
    } catch (error) {
      setMessage({
        type: "error",
        text: error instanceof Error ? error.message : "Checkout failed.",
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="checkoutShell">
      <div className="checkoutTopbar">
        <Link className="backLink" href="/cart">
          <ArrowLeft size={16} />
          Cart
        </Link>
        <div className="topActions">
          <CartButton />
          <LogoutButton />
          <ThemeToggle />
        </div>
      </div>

      <section className="checkoutPanel">
        <h1>Checkout</h1>
        <p className="lede">Stock is reserved first, then confirmed after the simulated payment succeeds.</p>

        {message ? (
          <div className={`notice ${message.type}`}>
            <CheckCircle2 size={18} />
            <span>{message.text}</span>
          </div>
        ) : null}

        <div className="cartSummary checkoutTotal">
          <span>Total payable</span>
          <strong>{formatCurrency(subtotalCents)}</strong>
        </div>

        <div className="paymentGrid">
          {paymentOptions.map((option) => (
            <button
              key={option.id}
              className={paymentMethod === option.id ? "paymentOption selected" : "paymentOption"}
              onClick={() => setPaymentMethod(option.id)}
            >
              {option.icon}
              {option.label}
            </button>
          ))}
        </div>

        <button className="primary checkoutButton" disabled={busy || items.length === 0} onClick={() => void payNow()}>
          {busy ? <Loader2 className="spin" size={17} /> : "Pay and confirm order"}
        </button>

        {items.length === 0 ? (
          <p className="loginNote">Your cart is empty. Add products before checkout.</p>
        ) : null}
      </section>
    </main>
  );
}
