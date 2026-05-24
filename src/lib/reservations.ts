import type { DbClient } from "./db";
import { transaction } from "./db";
import { ApiError } from "./errors";
import type { CreateReservationInput } from "./validation";

const DEFAULT_TTL_SECONDS = 10 * 60;

function ttlSeconds() {
  const configured = Number(process.env.RESERVATION_TTL_SECONDS);
  return Number.isFinite(configured) && configured > 0
    ? configured
    : DEFAULT_TTL_SECONDS;
}

function mapReservation(row: Record<string, unknown>) {
  return {
    id: String(row.id),
    productId: String(row.product_id),
    productName: String(row.product_name),
    productSku: String(row.product_sku),
    warehouseId: String(row.warehouse_id),
    warehouseName: String(row.warehouse_name),
    warehouseCode: String(row.warehouse_code),
    quantity: Number(row.quantity),
    status: row.status,
    expiresAt: new Date(String(row.expires_at)).toISOString(),
    createdAt: new Date(String(row.created_at)).toISOString(),
    confirmedAt: row.confirmed_at ? new Date(String(row.confirmed_at)).toISOString() : null,
    releasedAt: row.released_at ? new Date(String(row.released_at)).toISOString() : null,
  };
}

async function getReservation(client: DbClient, id: string, lock = false) {
  const result = await client.query(
    `select r.*,
            p.name as product_name,
            p.sku as product_sku,
            w.name as warehouse_name,
            w.code as warehouse_code
     from reservations r
     join products p on p.id = r.product_id
     join warehouses w on w.id = r.warehouse_id
     where r.id = $1
     ${lock ? "for update of r" : ""}`,
    [id],
  );

  if (result.rowCount === 0) {
    throw new ApiError(404, "reservation_not_found", "Reservation not found.");
  }

  return result.rows[0];
}

async function releaseExpiredForStock(
  client: DbClient,
  productId: string,
  warehouseId: string,
) {
  const expired = await client.query(
    `update reservations
     set status = 'released',
         released_at = now()
     where product_id = $1
       and warehouse_id = $2
       and status = 'pending'
       and expires_at <= now()
     returning quantity`,
    [productId, warehouseId],
  );

  const released = expired.rows.reduce(
    (sum, row) => sum + Number(row.quantity),
    0,
  );

  if (released > 0) {
    await client.query(
      `update stock_levels
       set reserved_units = greatest(0, reserved_units - $3)
       where product_id = $1 and warehouse_id = $2`,
      [productId, warehouseId, released],
    );
  }
}

export async function cleanupExpiredReservations() {
  return transaction(async (client) => {
    const expired = await client.query(
      `select product_id, warehouse_id, sum(quantity)::int as quantity
       from reservations
       where status = 'pending' and expires_at <= now()
       group by product_id, warehouse_id`,
    );

    for (const row of expired.rows) {
      await client.query(
        `select 1 from stock_levels
         where product_id = $1 and warehouse_id = $2
         for update`,
        [row.product_id, row.warehouse_id],
      );
      await releaseExpiredForStock(client, row.product_id, row.warehouse_id);
    }

    return { releasedGroups: expired.rowCount ?? 0 };
  });
}

export async function createReservation(input: CreateReservationInput) {
  return transaction(async (client) => {
    const stock = await client.query(
      `select total_units, reserved_units
       from stock_levels
       where product_id = $1 and warehouse_id = $2
       for update`,
      [input.productId, input.warehouseId],
    );

    if (stock.rowCount === 0) {
      throw new ApiError(404, "stock_not_found", "No stock exists for that product and warehouse.");
    }

    await releaseExpiredForStock(client, input.productId, input.warehouseId);

    const refreshed = await client.query(
      `select total_units, reserved_units
       from stock_levels
       where product_id = $1 and warehouse_id = $2`,
      [input.productId, input.warehouseId],
    );
    const row = refreshed.rows[0];
    const available = Number(row.total_units) - Number(row.reserved_units);

    if (available < input.quantity) {
      throw new ApiError(
        409,
        "insufficient_stock",
        `Only ${available} unit${available === 1 ? "" : "s"} available in this warehouse.`,
      );
    }

    await client.query(
      `update stock_levels
       set reserved_units = reserved_units + $3
       where product_id = $1 and warehouse_id = $2`,
      [input.productId, input.warehouseId, input.quantity],
    );

    const reservation = await client.query(
      `insert into reservations (product_id, warehouse_id, quantity, expires_at)
       values ($1, $2, $3, now() + ($4 || ' seconds')::interval)
       returning id`,
      [input.productId, input.warehouseId, input.quantity, ttlSeconds()],
    );

    return mapReservation(
      await getReservation(client, reservation.rows[0].id),
    );
  });
}

export async function confirmReservation(id: string) {
  return transaction(async (client) => {
    const reservation = await getReservation(client, id, true);

    if (reservation.status === "confirmed") {
      return mapReservation(reservation);
    }

    if (reservation.status === "released") {
      throw new ApiError(409, "reservation_released", "This reservation was already released.");
    }

    await client.query(
      `select 1 from stock_levels
       where product_id = $1 and warehouse_id = $2
       for update`,
      [reservation.product_id, reservation.warehouse_id],
    );

    if (new Date(reservation.expires_at).getTime() <= Date.now()) {
      await client.query(
        `update reservations
         set status = 'released', released_at = now()
         where id = $1`,
        [id],
      );
      await client.query(
        `update stock_levels
         set reserved_units = greatest(0, reserved_units - $3)
         where product_id = $1 and warehouse_id = $2`,
        [reservation.product_id, reservation.warehouse_id, reservation.quantity],
      );
      throw new ApiError(410, "reservation_expired", "This reservation expired. Please reserve again.");
    }

    await client.query(
      `update stock_levels
       set total_units = total_units - $3,
           reserved_units = reserved_units - $3
       where product_id = $1 and warehouse_id = $2`,
      [reservation.product_id, reservation.warehouse_id, reservation.quantity],
    );
    await client.query(
      `update reservations
       set status = 'confirmed', confirmed_at = now()
       where id = $1`,
      [id],
    );

    return mapReservation(await getReservation(client, id));
  });
}

export async function releaseReservation(id: string) {
  return transaction(async (client) => {
    const reservation = await getReservation(client, id, true);

    if (reservation.status === "released") {
      return mapReservation(reservation);
    }

    if (reservation.status === "confirmed") {
      throw new ApiError(409, "reservation_confirmed", "Confirmed reservations cannot be released.");
    }

    await client.query(
      `select 1 from stock_levels
       where product_id = $1 and warehouse_id = $2
       for update`,
      [reservation.product_id, reservation.warehouse_id],
    );
    await client.query(
      `update reservations
       set status = 'released', released_at = now()
       where id = $1`,
      [id],
    );
    await client.query(
      `update stock_levels
       set reserved_units = greatest(0, reserved_units - $3)
       where product_id = $1 and warehouse_id = $2`,
      [reservation.product_id, reservation.warehouse_id, reservation.quantity],
    );

    return mapReservation(await getReservation(client, id));
  });
}

export async function fetchReservation(id: string) {
  return transaction(async (client) => {
    const reservation = await getReservation(client, id);

    if (
      reservation.status === "pending" &&
      new Date(reservation.expires_at).getTime() <= Date.now()
    ) {
      await client.query(
        `select 1 from stock_levels
         where product_id = $1 and warehouse_id = $2
         for update`,
        [reservation.product_id, reservation.warehouse_id],
      );
      await releaseExpiredForStock(client, reservation.product_id, reservation.warehouse_id);
      return mapReservation(await getReservation(client, id));
    }

    return mapReservation(reservation);
  });
}
