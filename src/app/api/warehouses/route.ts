import { NextResponse } from "next/server";
import { pool } from "@/lib/db";
import { errorBody } from "@/lib/errors";

export const runtime = "nodejs";

export async function GET() {
  try {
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
