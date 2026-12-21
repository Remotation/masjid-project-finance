const SAVED: Record<string, string> = {
  head: "Head saved. Budgets on the overview use this amount.",
  subhead: "Subhead saved. Expenses and reports use this name.",
  donor: "Donor saved. Pledged, donated, and remaining are up to date.",
  expense: "Expense saved. It is counted against the head budget and the donor pledge.",
  cleared: "Invoice status updated.",
  deleted: "Deleted.",
  password: "Password changed.",
  user: "User saved.",
};

export function Flash({
  saved,
  error,
  count,
}: {
  saved?: string;
  error?: string;
  count?: string;
}) {
  if (error) {
    return (
      <p role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
        {error}
      </p>
    );
  }
  if (saved === "imported") {
    const imported = Number(count);
    const amount = Number.isFinite(imported) ? `${imported} valid ${imported === 1 ? "row" : "rows"}` : "the valid rows";
    return (
      <p role="status" className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-950">
        Imported {amount}. Rows with errors were skipped.
      </p>
    );
  }
  if (saved && SAVED[saved]) {
    return (
      <p role="status" className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-950">
        {SAVED[saved]}
      </p>
    );
  }
  return null;
}
