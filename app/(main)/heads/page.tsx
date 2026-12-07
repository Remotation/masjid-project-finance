import { BudgetProgressBar } from "@/components/dashboard/budget-progress-bar";
import { ConfirmDelete } from "@/components/confirm-delete";
import { DataTools } from "@/components/data-tools";
import { Flash } from "@/components/flash";
import { Money } from "@/components/money";
import { PageHeader } from "@/components/page-header";
import { AddHeadDialog, EditHeadDialog } from "@/components/record-dialogs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ListPager } from "@/components/list-pager";
import { deleteHead } from "@/lib/actions";
import { requireUser } from "@/lib/auth";
import { LIST_PAGE_SIZE, parsePage, searchTerm } from "@/lib/paging";
import { listHeadPage } from "@/lib/queries";
import { cn } from "@/lib/utils";

export const metadata = { title: "Heads" };

export default async function HeadsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireUser();
  const admin = user.role === "admin";
  const params = await searchParams;
  const q = searchTerm(params.q);
  const result = await listHeadPage({ page: parsePage(params.page), q, sort: "name", dir: "asc" });
  const heads = result.rows;
  const listParams = new URLSearchParams();
  if (q) listParams.set("q", q);

  return (
    <div>
      <PageHeader
        eyebrow="Budget categories"
        title="Heads"
        lede="Each head has an assigned budget. Spending is the sum of expenses booked to that head. Remaining is the budget minus those expenses."
        action={admin ? <AddHeadDialog /> : null}
      />
      <Flash saved={one(params.saved)} error={one(params.error)} count={one(params.count)} />
      <DataTools entity="heads" query={listParams.toString()} canImport={admin} />
      <form method="get" className="mb-4 flex flex-wrap items-end gap-3">
        <label className="grid gap-1 text-sm">
          <span className="font-medium">Search</span>
          <input name="q" defaultValue={q} placeholder="Head name" className="field min-w-52" />
        </label>
        <Button type="submit" variant="secondary">
          Search
        </Button>
      </form>
      {!admin ? (
        <p className="mb-4 rounded-lg border border-border bg-card px-3 py-2 text-sm text-muted-foreground">
          You can view heads and record expenses against them. Only an admin can add heads or change budgets.
        </p>
      ) : null}

      <div className="rounded-xl border border-border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Head</TableHead>
              <TableHead>Budget</TableHead>
              <TableHead>Spent</TableHead>
              <TableHead>Remaining</TableHead>
              {admin ? <TableHead className="text-right">Actions</TableHead> : null}
            </TableRow>
          </TableHeader>
          <TableBody>
            {heads.map((head) => (
              <TableRow key={head.id}>
                <TableCell>
                  <div className="grid gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium">{head.name}</span>
                      {head.over ? <Badge variant="destructive">Over budget</Badge> : null}
                    </div>
                    <BudgetProgressBar budgeted={head.budgetPaisa} actual={head.spentPaisa} label={head.name} compact />
                  </div>
                </TableCell>
                <TableCell>
                  <Money paisa={head.budgetPaisa} withShort />
                </TableCell>
                <TableCell>
                  <Money paisa={head.spentPaisa} />
                </TableCell>
                <TableCell className={cn(head.remainingPaisa < 0 && "font-medium text-red-700")}>
                  <Money paisa={head.remainingPaisa} withShort />
                </TableCell>
                {admin ? (
                  <TableCell>
                    <div className="flex justify-end gap-2">
                      <EditHeadDialog head={head} />
                      <ConfirmDelete
                        action={deleteHead}
                        id={head.id}
                        title={`Delete ${head.name}?`}
                        description="You can delete a head only when it has no expenses."
                      />
                    </div>
                  </TableCell>
                ) : null}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <ListPager page={result.page} total={result.total} pageSize={LIST_PAGE_SIZE} query={listParams.toString()} pathname="/heads" />
    </div>
  );
}

function one(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}
