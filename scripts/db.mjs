import fs from "node:fs/promises";
import path from "node:path";
import pg from "pg";

const { Pool } = pg;

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  console.error("DATABASE_URL is required.");
  process.exit(1);
}

export const pool = new Pool({
  connectionString,
  ssl: connectionString.includes("sslmode=require")
    ? { rejectUnauthorized: false }
    : undefined,
});

export async function runSqlFile(fileName) {
  const sqlPath = path.join(process.cwd(), "sql", fileName);
  const sql = await fs.readFile(sqlPath, "utf8");
  await pool.query(sql);
}
