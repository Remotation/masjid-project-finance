import { ConfirmDelete } from "@/components/confirm-delete";
import { DataTools } from "@/components/data-tools";
import { Flash } from "@/components/flash";
import { Money } from "@/components/money";
import { PageHeader } from "@/components/page-header";
import { AddSubheadDialog, EditSubheadDialog } from "@/components/record-dialogs";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ListPager } from "@/components/list-pager";
import { deleteSubhead } from "@/lib/actions";
import { requireAdmin } from "@/lib/auth";
import { LIST_PAGE_SIZE, parsePage, searchTerm } from "@/lib/paging";
import { listSubheadPage } from "@/lib/queries";

export const metadata = { title: "Subheads" };

export default async function SubheadsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdmin();
  const params = await searchParams;
  const q = searchTerm(params.q);
  const result = await listSubheadPage({ page: parsePage(params.page), q, dir: "asc" });
  const subheads = result.rows;
  const listParams = new URLSearchParams();
  if (q) listParams.set("q", q);

  return (
    <div>
      <PageHeader
        eyebrow="Expense types"
        title="Subheads"
        lede="A subhead is the kind of work or invoice, such as Cement, Paint, or Plumbing. It is shared across every head so sponsors can see what the money paid for."
        action={<AddSubheadDialog />}
      />
      <Flash saved={one(params.saved)} error={one(params.error)} count={one(params.count)} />
      <DataTools entity="subheads" query={listParams.toString()} canImport />
      <form method="get" className="mb-4 flex flex-wrap items-end gap-3">
        <label className="grid gap-1 text-sm">
          <span className="font-medium">Search</span>
          <input name="q" defaultValue={q} placeholder="Subhead name" className="field min-w-52" />
        </label>
        <Button type="submit" variant="secondary">
          Search
        </Button>
      </form>

      <div className="rounded-xl border border-border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Subhead</TableHead>
              <TableHead>Expenses</TableHead>
              <TableHead>Spent</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {subheads.map((subhead) => (
              <TableRow key={subhead.id}>
                <TableCell className="font-medium">{subhead.name}</TableCell>
                <TableCell>{subhead.expenseCount.toLocaleString("en-PK")}</TableCell>
                <TableCell>
                  <Money paisa={subhead.spentPaisa} />
                </TableCell>
                <TableCell>
                  <div className="flex justify-end gap-2">
                    <EditSubheadDialog subhead={subhead} />
                    <ConfirmDelete
                      action={deleteSubhead}
                      id={subhead.id}
                      title={`Delete ${subhead.name}?`}
                      description="You can delete a subhead only when no expenses use it."
                    />
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      {subheads.length === 0 ? (
        <p className="mt-3 text-sm text-muted-foreground">No subheads match this search.</p>
      ) : null}
      <ListPager
        page={result.page}
        total={result.total}
        pageSize={LIST_PAGE_SIZE}
        query={listParams.toString()}
        pathname="/subheads"
      />
    </div>
  );
}

function one(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}
