import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { databaseUrl } from "../lib/database-url";

const KEYS = [
  "DATABASE_URL",
  "MPF_DATABASE_URL",
  "MPF_POSTGRES_URL",
  "POSTGRES_URL",
  "DATABASE_URL_UNPOOLED",
  "MPF_DATABASE_URL_UNPOOLED",
  "MPF_POSTGRES_URL_UNPOOLED",
  "POSTGRES_URL_UNPOOLED",
] as const;

const saved = new Map<string, string | undefined>();

function setEnv(values: Partial<Record<(typeof KEYS)[number], string>>) {
  for (const key of KEYS) {
    if (!saved.has(key)) saved.set(key, process.env[key]);
    delete process.env[key];
  }
  for (const [key, value] of Object.entries(values)) {
    process.env[key] = value;
  }
}

afterEach(() => {
  for (const [key, value] of saved) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  saved.clear();
});

describe("databaseUrl", () => {
  it("prefers DATABASE_URL, then the Neon MPF names, then POSTGRES_URL", () => {
    setEnv({
      DATABASE_URL: "postgres://database",
      MPF_DATABASE_URL: "postgres://mpf-database",
      MPF_POSTGRES_URL: "postgres://mpf-postgres",
      POSTGRES_URL: "postgres://postgres",
    });
    assert.equal(databaseUrl(), "postgres://database");

    setEnv({
      MPF_DATABASE_URL: "postgres://mpf-database",
      MPF_POSTGRES_URL: "postgres://mpf-postgres",
      POSTGRES_URL: "postgres://postgres",
    });
    assert.equal(databaseUrl(), "postgres://mpf-database");

    setEnv({
      MPF_POSTGRES_URL: "postgres://mpf-postgres",
      POSTGRES_URL: "postgres://postgres",
    });
    assert.equal(databaseUrl(), "postgres://mpf-postgres");

    setEnv({ POSTGRES_URL: "postgres://postgres" });
    assert.equal(databaseUrl(), "postgres://postgres");
  });

  it("skips blank values and never reads an unpooled URL", () => {
    setEnv({
      DATABASE_URL: "   ",
      MPF_DATABASE_URL: "",
      DATABASE_URL_UNPOOLED: "postgres://unpooled",
      MPF_DATABASE_URL_UNPOOLED: "postgres://mpf-unpooled",
      POSTGRES_URL_UNPOOLED: "postgres://postgres-unpooled",
      POSTGRES_URL: "postgres://pooled",
    });
    assert.equal(databaseUrl(), "postgres://pooled");

    setEnv({
      DATABASE_URL_UNPOOLED: "postgres://unpooled",
      MPF_POSTGRES_URL_UNPOOLED: "postgres://mpf-unpooled",
    });
    assert.equal(databaseUrl(), undefined);
  });
});
