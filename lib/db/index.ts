import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import { databaseUrl } from "../database-url";
import * as schema from "./schema";

/**
 * Postgres pool. Adapted from Dubbl's lib/db/index.ts.
 * A single pool is reused across hot reloads in development.
 */
const globalForPg = globalThis as unknown as { masjidPool?: pg.Pool };

function getPool() {
  if (!globalForPg.masjidPool) {
    globalForPg.masjidPool = new pg.Pool({
      connectionString: databaseUrl(),
      max: 3,
      idleTimeoutMillis: 20_000,
      connectionTimeoutMillis: 10_000,
    });
    globalForPg.masjidPool.on("error", (err) => {
      console.error("Unexpected pool client error:", err.message);
    });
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
