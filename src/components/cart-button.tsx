"use client";

import Link from "next/link";
import { ShoppingCart } from "lucide-react";
import { useCart } from "./cart-provider";

export default function CartButton() {
  const { count } = useCart();

  return (
    <Link className="cartButton" href="/cart" aria-label={`Cart with ${count} items`}>
      <ShoppingCart size={18} />
      <span>Cart</span>
      <strong>{count}</strong>
    </Link>
  );
}
