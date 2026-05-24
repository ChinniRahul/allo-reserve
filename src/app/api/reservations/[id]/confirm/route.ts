import { NextResponse } from "next/server";
import { hasDatabase, pool, transaction } from "@/lib/db";
import { ApiError, errorBody } from "@/lib/errors";
import {
  findIdempotentResponse,
  requestHash,
  storeIdempotentResponse,
} from "@/lib/idempotency";
import { confirmReservation } from "@/lib/reservations";
import { memoryStore } from "@/lib/memory-store";

export const runtime = "nodejs";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const path = `/api/reservations/${id}/confirm`;
  const idempotencyKey = request.headers.get("Idempotency-Key");

  try {
    if (!hasDatabase) {
      return NextResponse.json({ reservation: memoryStore.confirmReservation(id) });
    }

    const hash = requestHash({ id });
    const stored = await transaction((client) =>
      findIdempotentResponse(client, idempotencyKey, "POST", path, hash),
    );
    if (stored) {
      return NextResponse.json(stored.responseBody, { status: stored.statusCode });
    }

    const reservation = await confirmReservation(id);
    const responseBody = { reservation };
    await transaction((client) =>
      storeIdempotentResponse(client, idempotencyKey, "POST", path, 200, responseBody),
    );

    return NextResponse.json(responseBody);
  } catch (error) {
    const status = error instanceof ApiError ? error.status : 500;
    const body = errorBody(error);
    if (idempotencyKey && status !== 409) {
      await pool
        .query(
          `update idempotency_keys
           set status_code = $4, response_body = $5
           where key = $1 and method = $2 and path = $3 and status_code is null`,
          [idempotencyKey, "POST", path, status, body],
        )
        .catch(() => undefined);
    }
    return NextResponse.json(body, { status });
  }
}
