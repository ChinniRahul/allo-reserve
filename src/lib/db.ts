import pg from "pg";

const { Pool } = pg;

declare global {
  var alloPool: pg.Pool | undefined;
}

const connectionString = process.env.DATABASE_URL;

export const hasDatabase = Boolean(connectionString);

export const pool =
  globalThis.alloPool ??
  new Pool({
    connectionString: connectionString ?? "postgres://missing:missing@localhost:5432/missing",
    max: 10,
    ssl: connectionString?.includes("sslmode=require")
      ? { rejectUnauthorized: false }
      : undefined,
  });

if (process.env.NODE_ENV !== "production") {
  globalThis.alloPool = pool;
}

export type DbClient = pg.PoolClient;

export async function transaction<T>(fn: (client: DbClient) => Promise<T>) {
  const client = await pool.connect();

  try {
    await client.query("begin");
    const result = await fn(client);
    await client.query("commit");
    return result;
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    client.release();
  }
}
