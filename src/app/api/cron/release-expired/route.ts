import { NextResponse } from "next/server";
import { errorBody } from "@/lib/errors";
import { hasDatabase } from "@/lib/db";
import { memoryStore } from "@/lib/memory-store";
import { cleanupExpiredReservations } from "@/lib/reservations";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret && request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json(
      { error: { code: "unauthorized", message: "Unauthorized." } },
      { status: 401 },
    );
  }

  try {
    if (!hasDatabase) {
      return NextResponse.json(memoryStore.cleanupExpired());
    }
    const result = await cleanupExpiredReservations();
    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json(errorBody(error), { status: 500 });
  }
}
