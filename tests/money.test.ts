import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { budgetPosition, pledgePosition } from "../lib/finance";
import {
  CRORE_RUPEES,
  decimalToCents,
  formatPkrFromPaisa,
  formatPkrShortFromPaisa,
  groupLakhCrore,
  parseRupeesToPaisa,
  sumCents,
} from "../lib/money";

describe("Pakistani rupee formatting", () => {
  it("groups crores and lakhs", () => {
    assert.equal(groupLakhCrore("20000000"), "2,00,00,000");
    assert.equal(groupLakhCrore("30000000"), "3,00,00,000");
    assert.equal(groupLakhCrore("150000"), "1,50,000");
    assert.equal(groupLakhCrore("999"), "999");
  });

  it("formats the seeded renovation budgets", () => {
    const masjid = decimalToCents(String(2 * CRORE_RUPEES));
    const jamaat = decimalToCents(String(3 * CRORE_RUPEES));
    assert.equal(formatPkrFromPaisa(masjid), "Rs 2,00,00,000");
    assert.equal(formatPkrShortFromPaisa(masjid), "2 Cr");
    assert.equal(formatPkrFromPaisa(jamaat), "Rs 3,00,00,000");
    assert.equal(formatPkrShortFromPaisa(jamaat), "3 Cr");
  });

  it("keeps paisa and signs", () => {
    assert.equal(formatPkrFromPaisa(250050), "Rs 2,500.50");
    assert.equal(formatPkrFromPaisa(-15000000), "-Rs 1,50,000");
    assert.equal(formatPkrShortFromPaisa(15000000), "1.5 L");
    assert.equal(formatPkrShortFromPaisa(250050), "Rs 2,500.50");
  });

  it("parses Indian commas and rejects words", () => {
    const parsed = parseRupeesToPaisa("Rs 2,00,00,000");
    assert.equal(parsed.ok && parsed.paisa, 2000000000);
    const words = parseRupeesToPaisa("2 Cr");
    assert.equal(words.ok, false);
    const zero = parseRupeesToPaisa("0", { allowZero: false });
    assert.equal(zero.ok, false);
  });
});

describe("budget and pledge balances", () => {
  it("subtracts expenses from the head budget", () => {
    const position = budgetPosition(2000000000, 50000000);
    assert.equal(position.remainingPaisa, 1950000000);
    assert.equal(position.over, false);
    assert.equal(budgetPosition(0, 100).over, true);
    assert.equal(budgetPosition(0, 0).over, false);
  });

  it("tracks what is left of a pledge", () => {
    const position = pledgePosition(sumCents([10000000, 5000000]), 12000000);
    assert.equal(position.remainingPaisa, 3000000);
    assert.equal(pledgePosition(100, 250).over, true);
  });
});
