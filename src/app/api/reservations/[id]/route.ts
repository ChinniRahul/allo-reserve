import { NextResponse } from "next/server";
import { hasDatabase } from "@/lib/db";
import { ApiError, errorBody } from "@/lib/errors";
import { memoryStore } from "@/lib/memory-store";
import { fetchReservation } from "@/lib/reservations";

export const runtime = "nodejs";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    if (!hasDatabase) {
      return NextResponse.json({ reservation: memoryStore.getReservation(id) });
    }
    const reservation = await fetchReservation(id);
    return NextResponse.json({ reservation });
  } catch (error) {
    const status = error instanceof ApiError ? error.status : 500;
    return NextResponse.json(errorBody(error), { status });
  }
}
