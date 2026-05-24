import { pool, runSqlFile } from "./db.mjs";

await pool.query("drop schema public cascade; create schema public;");
await runSqlFile("001_init.sql");
await runSqlFile("002_seed.sql");
await pool.end();
console.log("Database reset complete.");
