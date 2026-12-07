import { existsSync, readFileSync } from "node:fs";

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

/**
 * Load a local env file when it exists. Does nothing on Vercel, where there
 * is no .env file and the platform already injected the variables. Existing
 * process environment wins, so a hosted URL is not replaced by a local file.
 */
export function loadEnvFile(path = ".env"): void {
  if (!existsSync(path)) return;
  const text = readFileSync(path, "utf8");
  for (const rawLine of text.split("\n")) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim().replace(/^export\s+/, "");
    if (!key || process.env[key] !== undefined) continue;
    let value = line.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    process.env[key] = value;
  }
}
