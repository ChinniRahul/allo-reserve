import { NextResponse } from "next/server";
import { hasDatabase, pool } from "@/lib/db";
import { errorBody } from "@/lib/errors";
import { memoryStore } from "@/lib/memory-store";

export const runtime = "nodejs";

export async function GET() {
  try {
    if (!hasDatabase) {
      return NextResponse.json({ warehouses: memoryStore.listWarehouses() });
    }

    const result = await pool.query(
      `select id, code, name, city
       from warehouses
       order by code`,
    );

    return NextResponse.json({ warehouses: result.rows });
  } catch (error) {
    return NextResponse.json(errorBody(error), { status: 500 });
  }
}
