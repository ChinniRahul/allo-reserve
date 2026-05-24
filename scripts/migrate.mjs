import { pool, runSqlFile } from "./db.mjs";

await runSqlFile("001_init.sql");
await pool.end();
console.log("Database migration complete.");
