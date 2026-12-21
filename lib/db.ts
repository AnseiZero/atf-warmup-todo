import postgres from "postgres";

// One pooled client per server instance (reused across hot reloads in dev).
const globalForDb = globalThis as unknown as { sql?: postgres.Sql };

function createClient() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  return postgres(url, {
    max: 5,
    idle_timeout: 20,
    // Neon's pooled endpoint (pgbouncer) does not support prepared statements.
    prepare: false,
    onnotice: () => {},
  });
}

export function db(): postgres.Sql {
  if (!globalForDb.sql) globalForDb.sql = createClient();
  return globalForDb.sql;
}
