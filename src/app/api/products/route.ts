import { NextResponse } from "next/server";
import { hasDatabase, pool } from "@/lib/db";
import { errorBody } from "@/lib/errors";
import { memoryStore } from "@/lib/memory-store";
import { cleanupExpiredReservations } from "@/lib/reservations";

export const runtime = "nodejs";

export async function GET() {
  try {
    if (!hasDatabase) {
      return NextResponse.json({ products: memoryStore.listProducts() });
    }

    await cleanupExpiredReservations();
    const result = await pool.query(
      `select p.id,
              p.sku,
              p.name,
              p.description,
              p.price_cents,
              coalesce(
                json_agg(
                  json_build_object(
                    'id', w.id,
                    'code', w.code,
                    'name', w.name,
                    'city', w.city,
                    'totalUnits', s.total_units,
                    'reservedUnits', s.reserved_units,
                    'availableUnits', s.total_units - s.reserved_units
                  )
                  order by w.code
                ) filter (where w.id is not null),
                '[]'::json
              ) as stock
       from products p
       left join stock_levels s on s.product_id = p.id
       left join warehouses w on w.id = s.warehouse_id
       group by p.id
       order by p.name`,
    );

    return NextResponse.json({
      products: result.rows.map((row) => ({
        id: row.id,
        sku: row.sku,
        name: row.name,
        description: row.description,
        priceCents: Number(row.price_cents),
        stock: row.stock,
      })),
    });
  } catch (error) {
    return NextResponse.json(errorBody(error), { status: 500 });
  }
}
