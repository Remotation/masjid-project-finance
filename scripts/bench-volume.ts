/**
 * Times the hot ledger queries on the local volume data.
 * Refuses any host that is not localhost.
 */
import pg from "pg";
import { databaseUrl, loadEnvFile } from "../lib/database-url";

loadEnvFile();

function connectionString(): string {
  if (process.env.VERCEL) {
    console.error("Refusing to benchmark on Vercel.");
    process.exit(1);
  }
  const url = databaseUrl();
  if (!url) {
    console.error("No database URL.");
    process.exit(1);
  }
  const host = new URL(url).hostname;
  if (host !== "localhost" && host !== "127.0.0.1") {
    console.error(`Refusing to benchmark ${host}.`);
    process.exit(1);
  }
  return url;
}

const QUERIES: { name: string; sql: string; explain?: boolean }[] = [
  { name: "count expenses", sql: "select count(*) from expenses" },
  {
    name: "dashboard totals",
    sql: `select
      coalesce((select sum(budget_paisa) from heads), 0),
      coalesce((select sum(pledged_paisa) from donors), 0),
      coalesce((select sum(amount_paisa) from expenses), 0),
      coalesce((select sum(amount_paisa) from expenses where cleared), 0),
      (select count(*) from expenses)`,
  },
  {
    name: "head rollup",
    sql: `select h.id, coalesce(sum(e.amount_paisa), 0)
      from heads h left join expenses e on e.head_id = h.id
      group by h.id`,
  },
  {
    name: "donor rollup",
    sql: `select d.id, coalesce(sum(e.amount_paisa), 0)
      from donors d left join expenses e on e.donor_id = d.id
      group by d.id`,
  },
  {
    name: "expense list page",
    sql: `select e.id from expenses e
      join heads h on h.id = e.head_id
      join donors d on d.id = e.donor_id
      order by e.expense_date desc, e.id desc
      limit 50`,
  },
  {
    name: "expense list unbounded ids",
    sql: "select id from expenses order by expense_date desc",
  },
  {
    name: "head report this year",
    sql: `select h.id,
        coalesce(sum(e.amount_paisa), 0),
        coalesce(sum(e.amount_paisa) filter (where e.cleared), 0)
      from heads h
      left join expenses e on e.head_id = h.id and e.expense_date >= '2026-01-01' and e.expense_date <= '2026-12-31'
      group by h.id`,
  },
  {
    name: "donor report this year",
    sql: `select d.id, coalesce(sum(e.amount_paisa), 0)
      from donors d
      left join expenses e on e.donor_id = d.id and e.expense_date >= '2026-01-01' and e.expense_date <= '2026-12-31'
      group by d.id`,
  },
  {
    name: "donor name search page",
    sql: `select id from donors where name ilike '%donor 12%' escape '\\' order by name limit 50`,
  },
  {
    name: "full expense join (old list)",
    sql: `select e.id, e.amount_paisa, e.expense_date, e.description, e.vendor, e.cleared, h.name, d.name, dt.name
      from expenses e
      join heads h on h.id = e.head_id
      join donors d on d.id = e.donor_id
      join donor_types dt on dt.id = d.donor_type_id
      order by e.expense_date desc`,
  },
  {
    name: "full donor aggregate (old list)",
    sql: `select d.id, d.name, d.pledged_paisa, coalesce(sum(e.amount_paisa), 0)
      from donors d
      left join expenses e on e.donor_id = d.id
      group by d.id
      order by d.name`,
  },
];

async function main() {
  const label = process.argv[2] ?? "run";
  const client = new pg.Client({ connectionString: connectionString() });
  await client.connect();
  console.log(`# ${label}`);
  try {
    for (const query of QUERIES) {
      const started = performance.now();
      const result = await client.query(query.sql);
      const ms = performance.now() - started;
      console.log(`${ms.toFixed(1).padStart(8)} ms  ${query.name}  rows=${result.rowCount}`);
    }
    const explained = await client.query(
      `explain (analyze, buffers) select h.id, coalesce(sum(e.amount_paisa), 0)
        from heads h
        left join expenses e on e.head_id = h.id and e.expense_date >= '2026-01-01' and e.expense_date <= '2026-12-31'
        group by h.id`
    );
    console.log("\n# explain head report this year");
    for (const row of explained.rows) console.log(row["QUERY PLAN"]);
  } finally {
    await client.end();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
