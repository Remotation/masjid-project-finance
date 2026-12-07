/**
 * Local-only volume data for timing pages and reports.
 * Refuses any host that is not localhost. Never run this against Neon or Vercel.
 *
 * Inserts about 50 heads, 2,000 donors, 50,000 expenses over three years, and 15 users.
 * Re-running deletes only rows this script created (names starting with "Bench ").
 */
import bcrypt from "bcryptjs";
import pg from "pg";
import { databaseUrl, loadEnvFile } from "../lib/database-url";

loadEnvFile();

const HEADS = 50;
const DONORS = 2_000;
const EXPENSES = 50_000;
const USERS = 15;

function refuseRemote(): string {
  if (process.env.VERCEL) {
    console.error("Refusing to load volume data on Vercel.");
    process.exit(1);
  }
  const url = databaseUrl();
  if (!url) {
    console.error("No local database URL.");
    process.exit(1);
  }
  const host = new URL(url).hostname;
  if (host !== "localhost" && host !== "127.0.0.1") {
    console.error(`Refusing to load volume data on ${host}. This script is local only.`);
    process.exit(1);
  }
  return url;
}

function pad(value: number, width: number): string {
  return String(value).padStart(width, "0");
}

function dateInRange(index: number): string {
  const start = Date.UTC(2023, 11, 8);
  const end = Date.UTC(2026, 11, 7);
  const at = start + Math.floor(((end - start) * index) / EXPENSES);
  return new Date(at).toISOString().slice(0, 10);
}

async function insertBatches(
  client: pg.Client,
  sql: string,
  rows: unknown[][],
  columns: number,
  batchSize: number
) {
  for (let offset = 0; offset < rows.length; offset += batchSize) {
    const slice = rows.slice(offset, offset + batchSize);
    const values: string[] = [];
    const params: unknown[] = [];
    let n = 1;
    for (const row of slice) {
      const slots: string[] = [];
      for (let column = 0; column < columns; column += 1) {
        slots.push(`$${n}`);
        params.push(row[column]);
        n += 1;
      }
      values.push(`(${slots.join(",")})`);
    }
    await client.query(`${sql} VALUES ${values.join(",")}`, params);
  }
}

async function main() {
  const url = refuseRemote();
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  const started = Date.now();
  try {
    const existing = await client.query(`select count(*)::int as count from heads where name like 'Bench head %'`);
    if (existing.rows[0].count >= HEADS && !process.argv.includes("--refresh")) {
      const expenses = await client.query(
        `select count(*)::int as count from expenses e join heads h on h.id = e.head_id where h.name like 'Bench head %'`
      );
      console.log(`Volume data already present (${expenses.rows[0].count} bench expenses). Pass --refresh to rebuild.`);
      return;
    }

    await client.query("begin");
    await client.query(
      `delete from expenses where head_id in (select id from heads where name like 'Bench head %')`
    );
    await client.query(`delete from donors where name like 'Bench donor %'`);
    await client.query(`delete from heads where name like 'Bench head %'`);
    await client.query(`delete from users where username like 'bench%'`);

    const types = await client.query(`select id, name from donor_types order by sort_order, name`);
    if (types.rows.length === 0) {
      throw new Error("Seed the donor types first (npm run db:seed).");
    }

    const headRows = Array.from({ length: HEADS }, (_, index) => [
      `Bench head ${pad(index + 1, 2)}`,
      (index + 1) * 5_000_000 * 100,
      index + 20,
    ]);
    await insertBatches(
      client,
      `insert into heads (name, budget_paisa, sort_order)`,
      headRows,
      3,
      50
    );
    const headIds = (
      await client.query(`select id from heads where name like 'Bench head %' order by sort_order, name`)
    ).rows.map((row) => row.id as string);

    const donorRows = Array.from({ length: DONORS }, (_, index) => [
      `Bench donor ${pad(index + 1, 4)}`,
      types.rows[index % types.rows.length].id,
      (50_000 + (index % 400) * 1_000) * 100,
    ]);
    await insertBatches(
      client,
      `insert into donors (name, donor_type_id, pledged_paisa)`,
      donorRows,
      3,
      500
    );
    const donorIds = (
      await client.query(`select id from donors where name like 'Bench donor %' order by name`)
    ).rows.map((row) => row.id as string);

    const expenseRows: unknown[][] = [];
    for (let index = 0; index < EXPENSES; index += 1) {
      expenseRows.push([
        headIds[index % headIds.length],
        donorIds[index % donorIds.length],
        (1_000 + (index % 250) * 500) * 100,
        dateInRange(index),
        `Bench expense ${pad(index + 1, 5)}`,
        index % 10 < 7,
      ]);
    }
    await insertBatches(
      client,
      `insert into expenses (head_id, donor_id, amount_paisa, expense_date, description, cleared)`,
      expenseRows,
      6,
      1_000
    );

    const passwordHash = await bcrypt.hash(`bench-${Date.now()}-local-only`, 8);
    const userRows = Array.from({ length: USERS }, (_, index) => [
      `Bench clerk ${pad(index + 1, 2)}`,
      `bench${pad(index + 1, 2)}`,
      passwordHash,
      "user",
      true,
    ]);
    await insertBatches(
      client,
      `insert into users (name, username, password_hash, role, active)`,
      userRows,
      5,
      USERS
    );

    await client.query("commit");
    const seconds = ((Date.now() - started) / 1000).toFixed(1);
    console.log(
      `Loaded ${HEADS} heads, ${DONORS} donors, ${EXPENSES} expenses, and ${USERS} users on localhost in ${seconds}s.`
    );
  } catch (error) {
    await client.query("rollback").catch(() => undefined);
    throw error;
  } finally {
    await client.end();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
