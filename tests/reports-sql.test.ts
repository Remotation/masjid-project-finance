import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { eq } from "drizzle-orm";
import { loadEnvFile } from "../lib/database-url";
import { db } from "../lib/db";
import { donorTypes, donors, expenses, heads, subheads } from "../lib/db/schema";
import { donorWiseReport, headWiseReport } from "../lib/reports";
import type { ReportFilters } from "../lib/report-model";

loadEnvFile();

const december: ReportFilters = {
  preset: "custom",
  from: "2026-12-01",
  to: "2026-12-31",
  status: "all",
};

describe("report aggregation queries", () => {
  it("sums a period in SQL, splits cleared, and leaves remaining as budget minus that spend", async () => {
    const stamp = `${Date.now()}-${Math.random().toString(16).slice(2)}`;
    const [type] = await db
      .insert(donorTypes)
      .values({ name: `Report type ${stamp}`, sortOrder: 99 })
      .returning({ id: donorTypes.id });
    const [head] = await db
      .insert(heads)
      .values({ name: `Report head ${stamp}`, budgetPaisa: 100_000, sortOrder: 99 })
      .returning({ id: heads.id });
    const [idleHead] = await db
      .insert(heads)
      .values({ name: `Report idle ${stamp}`, budgetPaisa: 50_000, sortOrder: 100 })
      .returning({ id: heads.id });
    const [donor] = await db
      .insert(donors)
      .values({ name: `Report donor ${stamp}`, donorTypeId: type.id, pledgedPaisa: 80_000 })
      .returning({ id: donors.id });
    const [subhead] = await db
      .insert(subheads)
      .values({ name: `Report subhead ${stamp}` })
      .returning({ id: subheads.id });

    try {
      await db.insert(expenses).values([
        {
          headId: head.id,
          donorId: donor.id,
          amountPaisa: 10_000,
          expenseDate: "2026-11-15",
          description: "Before the period",
          cleared: true,
        },
        {
          headId: head.id,
          donorId: donor.id,
          amountPaisa: 20_000,
          expenseDate: "2026-12-02",
          description: "Cleared in December",
          subheadId: subhead.id,
          cleared: true,
        },
        {
          headId: head.id,
          donorId: donor.id,
          amountPaisa: 5_000,
          expenseDate: "2026-12-20",
          description: "Not cleared in December",
          cleared: false,
        },
      ]);

      const filtered = await headWiseReport({ ...december, headId: head.id });
      assert.equal(filtered.groups.length, 1);
      const group = filtered.groups[0];
      assert.equal(group.spentPaisa, 25_000);
      assert.equal(group.clearedPaisa, 20_000);
      assert.equal(group.unclearedPaisa, 5_000);
      assert.equal(group.clearedPaisa + group.unclearedPaisa, group.spentPaisa);
      assert.equal(group.remainingPaisa, 75_000);
      assert.equal(group.lines.length, 2);
      assert.equal(
        group.lines.reduce((sum, line) => sum + line.amountPaisa, 0),
        group.spentPaisa
      );
      assert.equal(filtered.grand.spentPaisa, group.spentPaisa);
      assert.ok(group.lines.every((line) => line.date >= "2026-12-01" && line.date <= "2026-12-31"));

      const clearedOnly = await headWiseReport({ ...december, headId: head.id, status: "cleared" });
      assert.equal(clearedOnly.groups[0].spentPaisa, 20_000);
      assert.equal(clearedOnly.groups[0].unclearedPaisa, 0);
      assert.equal(clearedOnly.groups[0].lines.length, 1);

      const withIdle = await headWiseReport({ ...december, headId: idleHead.id });
      assert.equal(withIdle.groups.length, 1);
      assert.equal(withIdle.groups[0].spentPaisa, 0);
      assert.equal(withIdle.groups[0].remainingPaisa, 50_000);
      assert.equal(withIdle.groups[0].lines.length, 0);

      const donorsReport = await donorWiseReport({ ...december, donorId: donor.id });
      assert.equal(donorsReport.groups.length, 1);
      const pledge = donorsReport.groups[0];
      assert.equal(pledge.category, `Report type ${stamp}`);
      assert.equal(pledge.assignedPaisa, 80_000);
      assert.equal(pledge.spentPaisa, 25_000);
      assert.equal(pledge.clearedPaisa, 20_000);
      assert.equal(pledge.unclearedPaisa, 5_000);
      assert.equal(pledge.remainingPaisa, 55_000);
      assert.equal(pledge.lines.length, 2);

      const allTime = await headWiseReport({ preset: "all", status: "all", headId: head.id });
      assert.equal(allTime.groups[0].spentPaisa, 35_000);
      assert.equal(allTime.groups[0].remainingPaisa, 65_000);
      assert.equal(allTime.groups[0].lines.length, 3);

      const bySubhead = await headWiseReport({ ...december, headId: head.id, subheadId: subhead.id });
      assert.equal(bySubhead.groups.length, 1);
      assert.equal(bySubhead.groups[0].spentPaisa, 20_000);
      assert.equal(bySubhead.groups[0].lines.length, 1);
      assert.equal(bySubhead.groups[0].lines[0]?.subheadName, `Report subhead ${stamp}`);

      const donorBySubhead = await donorWiseReport({ ...december, donorId: donor.id, subheadId: subhead.id });
      assert.equal(donorBySubhead.groups[0].spentPaisa, 20_000);
      assert.equal(donorBySubhead.groups[0].lines[0]?.subheadName, `Report subhead ${stamp}`);
    } finally {
      await db.delete(expenses).where(eq(expenses.donorId, donor.id));
      await db.delete(donors).where(eq(donors.id, donor.id));
      await db.delete(heads).where(eq(heads.id, head.id));
      await db.delete(heads).where(eq(heads.id, idleHead.id));
      await db.delete(subheads).where(eq(subheads.id, subhead.id));
      await db.delete(donorTypes).where(eq(donorTypes.id, type.id));
    }
  });
});
