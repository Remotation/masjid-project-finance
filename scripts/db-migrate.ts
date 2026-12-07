import { readdirSync, readFileSync } from "node:fs";
import pg from "pg";
import { databaseUrl, loadEnvFile } from "../lib/database-url";

loadEnvFile();

const url = databaseUrl();
if (!url) {
  console.error(
    "A pooled Postgres URL is required. Set DATABASE_URL, or MPF_DATABASE_URL / MPF_POSTGRES_URL (Neon on Vercel), or POSTGRES_URL."
  );
  process.exit(1);
}

const directory = new URL("../drizzle/", import.meta.url);
const files = readdirSync(directory)
  .filter((name) => name.endsWith(".sql"))
  .sort();
const client = new pg.Client({ connectionString: url });

async function main() {
  await client.connect();
  try {
    for (const file of files) {
      const sql = readFileSync(new URL(file, directory), "utf8");
      await client.query("begin");
      try {
        await client.query(sql);
        await client.query("commit");
        console.log(`Applied ${file}.`);
      } catch (error) {
        await client.query("rollback");
        throw error;
      }
    }
    console.log("Database schema is up to date.");
  } catch (error) {
    console.error(error);
    process.exitCode = 1;
  } finally {
    await client.end();
  }
}

main();
