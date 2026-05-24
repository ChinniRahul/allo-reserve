import { NextResponse } from "next/server";
import { hasDatabase } from "@/lib/db";
import { ApiError, errorBody } from "@/lib/errors";
import { memoryStore } from "@/lib/memory-store";
import { releaseReservation } from "@/lib/reservations";

export const runtime = "nodejs";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    if (!hasDatabase) {
      return NextResponse.json({ reservation: memoryStore.releaseReservation(id) });
    }
    const reservation = await releaseReservation(id);
    return NextResponse.json({ reservation });
  } catch (error) {
    const status = error instanceof ApiError ? error.status : 500;
    return NextResponse.json(errorBody(error), { status });
  }
}
