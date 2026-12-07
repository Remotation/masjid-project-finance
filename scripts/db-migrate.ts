import { readFileSync } from "node:fs";
import pg from "pg";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL is required. Copy .env.example to .env and set it.");
  process.exit(1);
}

const sql = readFileSync(new URL("../drizzle/0000_init.sql", import.meta.url), "utf8");
const client = new pg.Client({ connectionString: url });

async function main() {
  await client.connect();
  try {
    await client.query("begin");
    await client.query(sql);
    await client.query("commit");
    console.log("Database schema is up to date.");
  } catch (error) {
    await client.query("rollback");
    console.error(error);
    process.exitCode = 1;
  } finally {
    await client.end();
  }
}

main();
