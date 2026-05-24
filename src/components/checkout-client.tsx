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
import { saveOrder } from "@/lib/orders";

type ReservationResponse = {
  reservation: {
    id: string;
    productName: string;
    warehouseCode: string;
    quantity: number;
  };
};

type PaymentMethod = "upi" | "card" | "wallet";
type UpiApp = "gpay" | "phonepe" | "paytm" | "bhim";
type CardType = "debit" | "credit";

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
  const [upiApp, setUpiApp] = useState<UpiApp>("gpay");
  const [cardType, setCardType] = useState<CardType>("debit");
  const [cardDetails, setCardDetails] = useState({
    name: "",
    number: "",
    expiry: "",
    cvv: "",
  });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ type: "error" | "success"; text: string } | null>(null);

  async function payNow() {
    setBusy(true);
    setMessage(null);

    try {
      if (items.length === 0) {
        throw new Error("Your cart is empty.");
      }

      if (paymentMethod === "card") {
        if (!cardDetails.name || !cardDetails.number || !cardDetails.expiry || !cardDetails.cvv) {
          throw new Error("Enter complete card details before paying.");
        }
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

      const orderId = `ORD-${Date.now().toString(36).toUpperCase()}`;
      saveOrder({
        id: orderId,
        createdAt: new Date().toISOString(),
        items,
        reservations,
        subtotalCents,
        payment: {
          method: paymentMethod,
          label:
            paymentMethod === "upi"
              ? `UPI - ${upiApp.toUpperCase()}`
              : paymentMethod === "card"
                ? `${cardType === "debit" ? "Debit" : "Credit"} card`
                : "Wallet",
        },
      });
      clearCart();
      setMessage({
        type: "success",
        text: `Payment via ${paymentMethod.toUpperCase()} completed. ${reservations.length} reservation${reservations.length === 1 ? "" : "s"} confirmed.`,
      });
      router.push(`/orders/${orderId}`);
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

        {paymentMethod === "upi" ? (
          <div className="paymentDetails">
            <h2>Choose UPI app</h2>
            <div className="upiGrid">
              {[
                ["gpay", "Google Pay"],
                ["phonepe", "PhonePe"],
                ["paytm", "Paytm"],
                ["bhim", "BHIM"],
              ].map(([id, label]) => (
                <button
                  key={id}
                  className={upiApp === id ? "upiApp selected" : "upiApp"}
                  onClick={() => setUpiApp(id as UpiApp)}
                >
                  <span>{label.slice(0, 1)}</span>
                  {label}
                </button>
              ))}
            </div>
            <label className="fieldLabel">
              UPI ID
              <input placeholder="name@upi" />
            </label>
          </div>
        ) : null}

        {paymentMethod === "card" ? (
          <div className="paymentDetails">
            <h2>Card payment</h2>
            <div className="segmented">
              <button
                className={cardType === "debit" ? "selected" : ""}
                onClick={() => setCardType("debit")}
              >
                Debit card
              </button>
              <button
                className={cardType === "credit" ? "selected" : ""}
                onClick={() => setCardType("credit")}
              >
                Credit card
              </button>
            </div>
            <div className="cardFields">
              <label className="fieldLabel">
                Name on card
                <input
                  value={cardDetails.name}
                  onChange={(event) =>
                    setCardDetails((current) => ({ ...current, name: event.target.value }))
                  }
                  placeholder="Card holder name"
                />
              </label>
              <label className="fieldLabel">
                Card number
                <input
                  inputMode="numeric"
                  value={cardDetails.number}
                  onChange={(event) =>
                    setCardDetails((current) => ({ ...current, number: event.target.value }))
                  }
                  placeholder="1234 5678 9012 3456"
                />
              </label>
              <label className="fieldLabel">
                Expiry
                <input
                  value={cardDetails.expiry}
                  onChange={(event) =>
                    setCardDetails((current) => ({ ...current, expiry: event.target.value }))
                  }
                  placeholder="MM/YY"
                />
              </label>
              <label className="fieldLabel">
                CVV
                <input
                  inputMode="numeric"
                  value={cardDetails.cvv}
                  onChange={(event) =>
                    setCardDetails((current) => ({ ...current, cvv: event.target.value }))
                  }
                  placeholder="123"
                  type="password"
                />
              </label>
            </div>
            <p className="loginNote">Using {cardType} card for this simulated payment.</p>
          </div>
        ) : null}

        {paymentMethod === "wallet" ? (
          <div className="paymentDetails">
            <h2>Wallet</h2>
            <p className="loginNote">Wallet payment will simulate a successful redirect confirmation.</p>
          </div>
        ) : null}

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
