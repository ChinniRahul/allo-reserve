import crypto from "node:crypto";
import type { DbClient } from "./db";
import { ApiError } from "./errors";

type StoredResponse = {
  statusCode: number;
  responseBody: unknown;
};

export function requestHash(body: unknown) {
  return crypto.createHash("sha256").update(JSON.stringify(body ?? {})).digest("hex");
}

export async function findIdempotentResponse(
  client: DbClient,
  key: string | null,
  method: string,
  path: string,
  hash: string,
): Promise<StoredResponse | null> {
  if (!key) return null;

  const inserted = await client.query(
    `insert into idempotency_keys (key, method, path, request_hash)
     values ($1, $2, $3, $4)
     on conflict do nothing
     returning key`,
    [key, method, path, hash],
  );

  if ((inserted.rowCount ?? 0) > 0) {
    return null;
  }

  const existing = await client.query(
    `select request_hash, status_code, response_body
     from idempotency_keys
     where key = $1 and method = $2 and path = $3`,
    [key, method, path],
  );

  const row = existing.rows[0];
  if (row.request_hash !== hash) {
    throw new ApiError(
      409,
      "idempotency_key_conflict",
      "This Idempotency-Key was already used with a different request body.",
    );
  }

  if (row.status_code === null) {
    throw new ApiError(
      409,
      "idempotency_in_progress",
      "A request with this Idempotency-Key is already in progress.",
    );
  }

  return {
    statusCode: Number(row.status_code),
    responseBody: row.response_body,
  };
}

export async function storeIdempotentResponse(
  client: DbClient,
  key: string | null,
  method: string,
  path: string,
  statusCode: number,
  body: unknown,
) {
  if (!key) return;

  await client.query(
    `update idempotency_keys
     set status_code = $4, response_body = $5
     where key = $1 and method = $2 and path = $3`,
    [key, method, path, statusCode, body],
  );
}
