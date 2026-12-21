import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { expenseFieldErrors, invoiceFileError } from "../lib/form-checks";

const valid = {
  headId: "11111111-1111-4111-8111-111111111111",
  donorId: "22222222-2222-4222-8222-222222222222",
  amount: "1,50,000",
  expenseDate: "2026-12-07",
  description: "Marble",
  vendor: "Karachi Stone",
  file: null,
};

describe("expense form checks", () => {
  it("accepts a complete expense", () => {
    assert.deepEqual(expenseFieldErrors(valid), {});
  });

  it("allows a blank subhead and rejects a malformed one", () => {
    assert.deepEqual(expenseFieldErrors({ ...valid, subheadId: "" }), {});
    assert.equal(
      expenseFieldErrors({ ...valid, subheadId: "paint" }).subheadId,
      "Choose a subhead, or leave it blank."
    );
  });

  it("requires a head, a donor, a positive amount, a date, and a description", () => {
    const errors = expenseFieldErrors({
      ...valid,
      headId: "",
      donorId: "",
      amount: "0",
      expenseDate: "07-12-2026",
      description: "  ",
    });
    assert.equal(errors.headId, "Choose a head.");
    assert.equal(errors.donorId, "Choose a donor.");
    assert.match(errors.amount, /greater than zero/);
    assert.equal(errors.expenseDate, "Choose a valid date.");
    assert.equal(errors.description, "Enter a description.");
  });

  it("rejects an oversized or wrong invoice before submit", () => {
    const big = new File([new Uint8Array(8 * 1024 * 1024 + 1)], "bill.pdf", { type: "application/pdf" });
    assert.match(invoiceFileError(big) ?? "", /8 MB/);
    const text = new File(["hello"], "notes.txt", { type: "text/plain" });
    assert.match(invoiceFileError(text) ?? "", /PDF/);
    const pdf = new File(["%PDF"], "bill.pdf", { type: "application/pdf" });
    assert.equal(invoiceFileError(pdf), null);
  });
});
