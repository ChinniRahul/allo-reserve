import { NextResponse } from "next/server";
import { hasDatabase, pool, transaction } from "@/lib/db";
import { ApiError, errorBody } from "@/lib/errors";
import {
  findIdempotentResponse,
  requestHash,
  storeIdempotentResponse,
} from "@/lib/idempotency";
import { createReservationSchema } from "@/lib/validation";
import { createReservation } from "@/lib/reservations";
import { memoryStore } from "@/lib/memory-store";

export const runtime = "nodejs";

export async function POST(request: Request) {
  let idempotencyKey: string | null = null;
  const path = "/api/reservations";

  try {
    const body = await request.json();
    const parsed = createReservationSchema.safeParse(body);
    if (!parsed.success) {
      throw new ApiError(400, "invalid_request", parsed.error.issues[0]?.message ?? "Invalid request.");
    }

    if (!hasDatabase) {
      return NextResponse.json(
        { reservation: memoryStore.createReservation(parsed.data) },
        { status: 201 },
      );
    }

    idempotencyKey = request.headers.get("Idempotency-Key");
    const hash = requestHash(parsed.data);
    const stored = await transaction((client) =>
      findIdempotentResponse(client, idempotencyKey, "POST", path, hash),
    );
    if (stored) {
      return NextResponse.json(stored.responseBody, { status: stored.statusCode });
    }

    const reservation = await createReservation(parsed.data);
    const responseBody = { reservation };
    await transaction((client) =>
      storeIdempotentResponse(client, idempotencyKey, "POST", path, 201, responseBody),
    );

    return NextResponse.json(responseBody, { status: 201 });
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
