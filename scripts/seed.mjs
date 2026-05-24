import { pool, runSqlFile } from "./db.mjs";

await runSqlFile("002_seed.sql");
await pool.end();
console.log("Seed data loaded.");
