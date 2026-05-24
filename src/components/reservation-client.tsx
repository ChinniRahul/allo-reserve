"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, ArrowLeft, CheckCircle2, Loader2, TimerReset, XCircle } from "lucide-react";
import type { Reservation } from "@/lib/types";
import { apiFetch } from "./api";
import LogoutButton from "./logout-button";
import ThemeToggle from "./theme-toggle";

type ReservationResponse = {
  reservation: Reservation;
};

export default function ReservationClient({ reservationId }: { reservationId: string }) {
  const router = useRouter();
  const [reservation, setReservation] = useState<Reservation | null>(null);
  const [loading, setLoading] = useState(true);
  const [action, setAction] = useState<"confirm" | "cancel" | null>(null);
  const [message, setMessage] = useState<{ type: "error" | "success"; text: string } | null>(null);
  const [now, setNow] = useState(Date.now());

  async function loadReservation() {
    try {
      const response = await apiFetch<ReservationResponse>(`/api/reservations/${reservationId}`, {
        cache: "no-store",
      });
      setReservation(response.reservation);
    } catch (error) {
      setMessage({
        type: "error",
        text: error instanceof Error ? error.message : "Unable to load reservation.",
      });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadReservation();
  }, [reservationId]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const remainingMs = useMemo(() => {
    if (!reservation || reservation.status !== "pending") return 0;
    return Math.max(0, new Date(reservation.expiresAt).getTime() - now);
  }, [now, reservation]);

  const countdown = useMemo(() => {
    const totalSeconds = Math.ceil(remainingMs / 1000);
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${minutes}:${seconds.toString().padStart(2, "0")}`;
  }, [remainingMs]);

  async function perform(endpoint: "confirm" | "release") {
    const nextAction = endpoint === "confirm" ? "confirm" : "cancel";
    setAction(nextAction);
    setMessage(null);

    try {
      const response = await apiFetch<ReservationResponse>(
        `/api/reservations/${reservationId}/${endpoint}`,
        {
          method: "POST",
          headers:
            endpoint === "confirm"
              ? { "Idempotency-Key": crypto.randomUUID() }
              : undefined,
        },
      );
      setReservation(response.reservation);
      setMessage({
        type: "success",
        text:
          endpoint === "confirm"
            ? "Purchase confirmed. Stock has been permanently decremented."
            : "Reservation cancelled. Stock is available again.",
      });
      router.refresh();
    } catch (error) {
      setMessage({
        type: "error",
        text: error instanceof Error ? error.message : "Action failed.",
      });
      await loadReservation();
    } finally {
      setAction(null);
    }
  }

  return (
    <main className="checkoutShell">
      <div className="checkoutTopbar">
        <Link className="backLink" href="/">
          <ArrowLeft size={16} />
          Inventory
        </Link>
        <div className="topActions">
          <LogoutButton />
          <ThemeToggle />
        </div>
      </div>

      {message ? (
        <div className={`notice ${message.type}`}>
          {message.type === "error" ? <AlertTriangle size={18} /> : <CheckCircle2 size={18} />}
          <span>{message.text}</span>
        </div>
      ) : null}

      {loading ? (
        <div className="loadingPanel">
          <Loader2 className="spin" size={24} />
          Loading reservation
        </div>
      ) : reservation ? (
        <section className="checkoutPanel">
          <div className={`statusBadge ${reservation.status}`}>
            {reservation.status === "pending" ? <TimerReset size={16} /> : null}
            {reservation.status === "confirmed" ? <CheckCircle2 size={16} /> : null}
            {reservation.status === "released" ? <XCircle size={16} /> : null}
            {reservation.status}
          </div>
          <h1>{reservation.productName}</h1>
          <p className="lede">
            {reservation.quantity} unit{reservation.quantity === 1 ? "" : "s"} reserved from{" "}
            {reservation.warehouseName} ({reservation.warehouseCode}).
          </p>

          <div className="countdownBox">
            <span>Expires in</span>
            <strong>{reservation.status === "pending" ? countdown : "0:00"}</strong>
          </div>

          <dl className="detailsGrid">
            <div>
              <dt>Reservation ID</dt>
              <dd>{reservation.id}</dd>
            </div>
            <div>
              <dt>SKU</dt>
              <dd>{reservation.productSku}</dd>
            </div>
            <div>
              <dt>Expires at</dt>
              <dd>{new Date(reservation.expiresAt).toLocaleString()}</dd>
            </div>
          </dl>

          <div className="actions">
            <button
              className="primary"
              disabled={reservation.status !== "pending" || action !== null}
              onClick={() => void perform("confirm")}
            >
              {action === "confirm" ? <Loader2 className="spin" size={16} /> : "Confirm purchase"}
            </button>
            <button
              className="secondary"
              disabled={reservation.status !== "pending" || action !== null}
              onClick={() => void perform("release")}
            >
              {action === "cancel" ? <Loader2 className="spin" size={16} /> : "Cancel"}
            </button>
          </div>
        </section>
      ) : null}
    </main>
  );
}
