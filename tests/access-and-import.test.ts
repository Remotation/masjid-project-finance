import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { canEnterExpenses, canExport, canImport, canManageBooks, canViewReports } from "../lib/access";
import { parseCsv, recordsFromGrid } from "../lib/csv";
import { validateRecords, type ImportContext } from "../lib/import-validate";
import { validatePasswordChange } from "../lib/passwords";
import { usernameError } from "../lib/usernames";

const context: ImportContext = {
  actorId: "admin-1",
  heads: [{ id: "head-masjid", name: "Masjid" }],
  donors: [{ id: "donor-1", name: "Fatima Trust" }],
  types: [
    { id: "type-inkind", name: "In-kind donor" },
    { id: "type-asmaullah", name: "Asmaullah donor" },
  ],
  users: [{ id: "admin-1", username: "hussainbotad", role: "admin", active: true }],
};

describe("roles", () => {
  it("lets data entry record expenses and nothing else", () => {
    assert.equal(canEnterExpenses("user"), true);
    assert.equal(canManageBooks("user"), false);
    assert.equal(canImport("user", "expenses"), true);
    assert.equal(canImport("user", "heads"), false);
    assert.equal(canImport("user", "donors"), false);
    assert.equal(canImport("user", "users"), false);
    assert.equal(canExport("user", "expenses"), true);
    assert.equal(canExport("user", "users"), false);
    assert.equal(canViewReports("user"), true);
  });

  it("gives admins the books and keeps donor logins out of data entry", () => {
    assert.equal(canManageBooks("admin"), true);
    assert.equal(canImport("admin", "users"), true);
    assert.equal(canEnterExpenses("donor"), false);
    assert.equal(canManageBooks("donor"), false);
    assert.equal(canViewReports("admin"), true);
    assert.equal(canViewReports("donor"), false);
  });
});

describe("usernames and passwords", () => {
  it("accepts the seeded admin username and an 8-digit password", () => {
    assert.equal(usernameError("hussainbotad"), null);
    assert.equal(usernameError("ab"), "Username must be 3–40 characters: letters, numbers, dots, underscores, or hyphens.");
    assert.equal(
      validatePasswordChange({
        current: "12345678",
        next: "87654321",
        confirm: "87654321",
        currentMatches: true,
      }),
      null
    );
    assert.match(
      validatePasswordChange({
        current: "12345678",
        next: "1234567",
        confirm: "1234567",
        currentMatches: true,
      }) ?? "",
      /at least 8/
    );
  });
});

describe("imports", () => {
  it("requires the donor type to be spelled exactly", () => {
    const [bad, good] = validateRecords(
      "donors",
      [
        { name: "New Donor", type: "asmaullah donor", pledged_rs: "1000" },
        { name: "Stone Gift", type: "In-kind donor", pledged_rs: "0" },
      ],
      context
    );
    assert.equal(bad.status, "error");
    assert.match(bad.message, /In-kind donor/);
    assert.equal(good.status, "ok");
    assert.equal(good.change && good.change.entity === "donors" && good.change.typeName, "In-kind donor");
  });

  it("matches expense head and donor by name and reports a missing name", () => {
    const rows = validateRecords(
      "expenses",
      [
        {
          date: "2026-12-07",
          head: "masjid",
          donor: "Fatima Trust",
          description: "Cement",
          vendor: "Yard",
          amount_rs: "1500",
          cleared: "no",
        },
        {
          date: "2026-12-07",
          head: "Missing Hall",
          donor: "Fatima Trust",
          description: "Paint",
          amount_rs: "10",
          cleared: "yes",
        },
      ],
      context
    );
    assert.equal(rows[0].status, "ok");
    assert.equal(rows[0].change && rows[0].change.entity === "expenses" && rows[0].change.headId, "head-masjid");
    assert.equal(rows[1].status, "error");
    assert.match(rows[1].message, /Missing Hall/);
  });

  it("parses quoted CSV cells", () => {
    const grid = parseCsv('name,notes\n"Masjid, main","line ""one"""\n');
    const [record] = recordsFromGrid(grid);
    assert.equal(record.name, "Masjid, main");
    assert.equal(record.notes, 'line "one"');
  });
});
