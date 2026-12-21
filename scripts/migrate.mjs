// Applies db/schema.sql to the database in DATABASE_URL.
// Usage: DATABASE_URL=postgres://... npm run db:migrate   (or put it in .env.local)
// `npm run build` runs this with --if-configured, so each deploy brings the schema up to date
// (the schema is idempotent) and a build without a database configured still succeeds.
import { readFileSync } from "node:fs";
import postgres from "postgres";
import { loadEnv } from "./env.mjs";

loadEnv();
if (!process.env.DATABASE_URL) {
  if (process.argv.includes("--if-configured")) {
    console.warn("DATABASE_URL not set; skipping schema migration.");
    process.exit(0);
  }
  console.error("DATABASE_URL is not set (see .env.example).");
  process.exit(1);
}
const sql = postgres(process.env.DATABASE_URL, { max: 1, onnotice: () => {} });
const schema = readFileSync(new URL("../db/schema.sql", import.meta.url), "utf8");
await sql.unsafe(schema);
await sql.end();
console.log("Schema applied.");
