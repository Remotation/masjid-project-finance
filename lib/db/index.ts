import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import { databaseUrl } from "../database-url";
import * as schema from "./schema";

/**
 * Postgres pool. Adapted from Dubbl's lib/db/index.ts.
 * A single pool is reused across hot reloads in development.
 *
 * Stays on node-postgres rather than @neondatabase/serverless. The HTTP driver
 * cannot run the import transaction, and the WebSocket pool does not connect
 * to local Postgres. Vercel already uses the pooled Neon URL in sin1, next to
 * the database. Navigation no longer looks the user up, which was the slow part.
 */
const globalForPg = globalThis as unknown as { masjidPool?: pg.Pool; masjidPoolUrl?: string };

function getPool() {
  const connectionString = databaseUrl();
  if (!globalForPg.masjidPool || globalForPg.masjidPoolUrl !== connectionString) {
    const previous = globalForPg.masjidPool;
    globalForPg.masjidPoolUrl = connectionString;
    globalForPg.masjidPool = new pg.Pool({
      connectionString,
      max: 3,
      idleTimeoutMillis: 10_000,
      connectionTimeoutMillis: 10_000,
      allowExitOnIdle: true,
    });
    globalForPg.masjidPool.on("error", (err) => {
      console.error("Unexpected pool client error:", err.message);
    });
    if (previous) void previous.end().catch(() => undefined);
  }
  return globalForPg.masjidPool;
}

// The URL is read on the first query, after scripts have loaded .env.
const lazyPool = new Proxy({} as pg.Pool, {
  get(_target, property, receiver) {
    const pool = getPool();
    const value = Reflect.get(pool, property, receiver);
    return typeof value === "function" ? value.bind(pool) : value;
  },
});

export const db = drizzle(lazyPool, { schema });
