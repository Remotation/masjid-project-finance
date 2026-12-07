/**
 * Pooled Postgres URL.
 *
 * Vercel's Neon integration for this project injects the pooled URL as
 * MPF_DATABASE_URL and MPF_POSTGRES_URL, not DATABASE_URL. Local setup and
 * other hosts still use DATABASE_URL or POSTGRES_URL.
 *
 * Unpooled URLs (*_UNPOOLED) are never read. Runtime queries, Drizzle, and
 * the migrate/seed scripts all go through this helper.
 */
const POOLED_DATABASE_URL_KEYS = [
  "DATABASE_URL",
  "MPF_DATABASE_URL",
  "MPF_POSTGRES_URL",
  "POSTGRES_URL",
] as const;

export function databaseUrl(): string | undefined {
  for (const key of POOLED_DATABASE_URL_KEYS) {
    const value = process.env[key]?.trim();
    if (value) return value;
  }
  return undefined;
}
