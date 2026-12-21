import Link from "next/link";
import { ConfirmDelete } from "@/components/confirm-delete";
import { Flash } from "@/components/flash";
import { Money } from "@/components/money";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { SubmitButton } from "@/components/submit-button";
import { Button } from "@/components/ui/button";
import { DataTools } from "@/components/data-tools";
import { ListPager } from "@/components/list-pager";
import { RecordPicker } from "@/components/record-picker";
import { deleteExpense, toggleCleared } from "@/lib/actions";
import { formatDisplayDate } from "@/lib/dates";
import { filtersToQuery, parseExpenseFilters } from "@/lib/filters";
import { LIST_PAGE_SIZE, parsePage, searchTerm, sortDir } from "@/lib/paging";
import { listExpensePage, listHeadChoices, listSubheadChoices, lookupChoice } from "@/lib/queries";

export const metadata = { title: "Expenses" };

export default async function ExpensesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const filters = parseExpenseFilters(params);
  const q = searchTerm(params.q);
  const sort = one(params.sort) === "amount" ? "amount" : "date";
  const dir = sortDir(params.dir);
  const [result, heads, subheads, donorName] = await Promise.all([
    listExpensePage(filters, { page: parsePage(params.page), q, sort, dir }),
    listHeadChoices(),
    listSubheadChoices(),
    filters.donorId ? lookupChoice("donors", filters.donorId) : Promise.resolve(undefined),
  ]);
  const rows = result.rows;
  const query = filtersToQuery(filters);
  const listParams = new URLSearchParams(query);
  if (q) listParams.set("q", q);
  if (sort !== "date") listParams.set("sort", sort);
  if (dir !== "desc") listParams.set("dir", dir);
  const returnTo = listParams.toString() ? `/expenses?${listParams.toString()}` : "/expenses";

  return (
    <div>
      <PageHeader
        eyebrow="Ledger"
        title="Expenses"
        lede="Each expense is charged to one head, can be tagged with a subhead, and is funded by one donor. Clearing an invoice marks it paid. It still counts against the budget and the pledge either way."
        action={
          <Button asChild>
            <Link href="/expenses/new" prefetch={false}>Add expense</Link>
          </Button>
        }
      />
      <Flash saved={one(params.saved)} error={one(params.error)} count={one(params.count)} />
      <DataTools entity="expenses" query={query} canImport />

      <form method="get" className="mb-4 grid gap-3 rounded-xl border border-border bg-card p-4 sm:grid-cols-2 lg:grid-cols-3">
        <label className="grid gap-1 text-sm">
          <span className="font-medium">Head</span>
          <select name="head" defaultValue={filters.headId ?? ""} className="field">
            <option value="">All heads</option>
            {heads.map((head) => (
              <option key={head.id} value={head.id}>
                {head.name}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1 text-sm">
          <span className="font-medium">Subhead</span>
          <select name="subhead" defaultValue={filters.subheadId ?? ""} className="field">
            <option value="">All subheads</option>
            {subheads.map((subhead) => (
              <option key={subhead.id} value={subhead.id}>
                {subhead.name}
              </option>
            ))}
          </select>
        </label>
        <RecordPicker name="donor" kind="donors" label="Donor" initialId={filters.donorId ?? ""} initialName={donorName ?? ""} />
        <label className="grid gap-1 text-sm">
          <span className="font-medium">Search</span>
          <input name="q" defaultValue={q} placeholder="Description or vendor" className="field" />
        </label>
        <label className="grid gap-1 text-sm">
          <span className="font-medium">Sort</span>
          <select name="sort" defaultValue={sort} className="field">
            <option value="date">Date</option>
            <option value="amount">Amount</option>
          </select>
        </label>
        <label className="grid gap-1 text-sm">
          <span className="font-medium">Invoice status</span>
          <select name="cleared" defaultValue={filters.cleared ?? ""} className="field">
            <option value="">Cleared and not cleared</option>
            <option value="cleared">Cleared (paid)</option>
            <option value="uncleared">Not cleared</option>
          </select>
        </label>
        <label className="grid gap-1 text-sm">
          <span className="font-medium">From</span>
          <input type="date" name="from" defaultValue={filters.from ?? ""} className="field" />
        </label>
        <label className="grid gap-1 text-sm">
          <span className="font-medium">To</span>
          <input type="date" name="to" defaultValue={filters.to ?? ""} className="field" />
        </label>
        <div className="flex flex-wrap items-end gap-2">
          <Button type="submit" variant="secondary">
            Apply filters
          </Button>
          <Button variant="outline" asChild>
            <Link href="/expenses" prefetch={false}>Clear</Link>
          </Button>
        </div>
      </form>

      <p className="mb-3 text-sm text-muted-foreground">{result.total.toLocaleString("en-PK")} expenses match.</p>

      {rows.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border px-4 py-10 text-center text-sm text-muted-foreground">
          No expenses match these filters.
        </p>
      ) : (
        <ul className="grid gap-3">
          {rows.map((row) => (
            <li key={row.id} className="rounded-xl border border-border bg-card p-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-medium">{row.description}</p>
                    {row.cleared ? <Badge>Cleared</Badge> : <Badge variant="outline">Not cleared</Badge>}
                  </div>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {formatDisplayDate(row.expenseDate)}
                    {row.vendor ? ` · ${row.vendor}` : ""} · {row.headName}
                    {row.subheadName ? ` · ${row.subheadName}` : ""} · {row.donorName} ({row.donorTypeName})
                  </p>
                  {row.invoiceName ? (
                    <p className="mt-2 text-sm">
                      <a className="font-medium text-primary underline-offset-4 hover:underline" href={`/api/invoices/${row.id}`} target="_blank" rel="noreferrer">
                        View invoice
                      </a>
                      <span className="text-muted-foreground"> · </span>
                      <a className="text-primary underline-offset-4 hover:underline" href={`/api/invoices/${row.id}?download=1`}>
                        Download
                      </a>
                    </p>
                  ) : (
                    <p className="mt-2 text-sm text-muted-foreground">No invoice file</p>
                  )}
                </div>
                <p className="font-display text-xl">
                  <Money paisa={row.amountPaisa} />
                </p>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <form action={toggleCleared}>
                  <input type="hidden" name="id" value={row.id} />
                  <input type="hidden" name="returnTo" value={returnTo} />
                  <SubmitButton size="sm" variant={row.cleared ? "secondary" : "default"} pendingLabel="Updating...">
                    {row.cleared ? "Mark not cleared" : "Mark cleared"}
                  </SubmitButton>
                </form>
                <Button size="sm" variant="outline" asChild>
                  <Link href={`/expenses/${row.id}`} prefetch={false}>Edit</Link>
                </Button>
                <ConfirmDelete
                  action={deleteExpense}
                  id={row.id}
                  title="Delete this expense?"
                  description="The amount comes back onto the head budget and the donor pledge. The invoice file is removed too."
                />
              </div>
            </li>
          ))}
        </ul>
      )}
      <ListPager page={result.page} total={result.total} pageSize={LIST_PAGE_SIZE} query={listParams.toString()} pathname="/expenses" />
    </div>
  );
}

function one(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}
