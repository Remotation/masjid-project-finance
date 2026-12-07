import { readdirSync, readFileSync } from "node:fs";
import pg from "pg";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL is required. Copy .env.example to .env and set it.");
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
