import { ConfirmDelete } from "@/components/confirm-delete";
import { DataTools } from "@/components/data-tools";
import { Flash } from "@/components/flash";
import { Money } from "@/components/money";
import { PageHeader } from "@/components/page-header";
import { AddDonorDialog, EditDonorDialog } from "@/components/record-dialogs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ListPager } from "@/components/list-pager";
import { deleteDonor } from "@/lib/actions";
import { requireUser } from "@/lib/auth";
import { isUuid } from "@/lib/filters";
import { LIST_PAGE_SIZE, parsePage, searchTerm, sortDir } from "@/lib/paging";
import { listDonorPage, listDonorTypes } from "@/lib/queries";
import { cn } from "@/lib/utils";

export const metadata = { title: "Donors" };

export default async function DonorsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireUser();
  const admin = user.role === "admin";
  const params = await searchParams;
  const typeId = one(params.type);
  const selectedType = typeId && isUuid(typeId) ? typeId : undefined;
  const q = searchTerm(params.q);
  const sort = one(params.sort) === "pledged" ? "pledged" : "name";
  const dir = one(params.dir) === "desc" || one(params.sort) === "name" ? sortDir(params.dir) : sortDir(params.dir);
  const [result, types] = await Promise.all([
    listDonorPage({ page: parsePage(params.page), typeId: selectedType, q, sort, dir: sort === "name" && !one(params.dir) ? "asc" : dir }),
    listDonorTypes(),
  ]);
  const donors = result.rows;
  const listParams = new URLSearchParams();
  if (selectedType) listParams.set("type", selectedType);
  if (q) listParams.set("q", q);
  if (sort !== "name") listParams.set("sort", sort);
  if ((sort === "name" ? "asc" : "desc") !== (sort === "name" && !one(params.dir) ? "asc" : dir)) listParams.set("dir", sort === "name" && !one(params.dir) ? "asc" : dir);

  return (
    <div>
      <PageHeader
        eyebrow="Pledges"
        title="Donors"
        lede="A pledge is the amount a donor promises. Donated is every expense funded by that donor. Names are unique."
        action={admin ? <AddDonorDialog types={types} /> : null}
      />
      <Flash saved={one(params.saved)} error={one(params.error)} count={one(params.count)} />
      <DataTools entity="donors" query={listParams.toString()} canImport={admin} />
      <form method="get" className="mb-4 flex flex-wrap items-end gap-3">
        <label className="grid gap-1 text-sm">
          <span className="font-medium">Search</span>
          <input name="q" defaultValue={q} placeholder="Donor name" className="field min-w-52" />
        </label>
        <label className="grid gap-1 text-sm">
          <span className="font-medium">Donor type</span>
          <select name="type" defaultValue={selectedType ?? ""} className="field min-w-52">
            <option value="">All types</option>
            {types.map((type) => (
              <option key={type.id} value={type.id}>
                {type.name}
              </option>
            ))}
          </select>
        </label>
        <Button type="submit" variant="secondary">
          Filter
        </Button>
      </form>
      {!admin ? (
        <p className="mb-4 rounded-lg border border-border bg-card px-3 py-2 text-sm text-muted-foreground">
          You can view pledges and choose a donor when you record an expense. Only an admin can add or edit donors.
        </p>
      ) : null}

      <div className="rounded-xl border border-border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Donor</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Pledged</TableHead>
              <TableHead>Donated</TableHead>
              <TableHead>Remaining</TableHead>
              {admin ? <TableHead className="text-right">Actions</TableHead> : null}
            </TableRow>
          </TableHeader>
          <TableBody>
            {donors.length === 0 ? (
              <TableRow>
                <TableCell colSpan={admin ? 6 : 5} className="text-muted-foreground">
                  No donors match this filter.
                </TableCell>
              </TableRow>
            ) : (
              donors.map((donor) => (
                <TableRow key={donor.id}>
                  <TableCell>
                    <div className="font-medium">{donor.name}</div>
                    <div className="text-xs text-muted-foreground">
                      {[donor.phone, donor.email].filter(Boolean).join(" · ") || "No contact details"}
                    </div>
                  </TableCell>
                  <TableCell>{donor.donorTypeName}</TableCell>
                  <TableCell>
                    <Money paisa={donor.pledgedPaisa} withShort />
                  </TableCell>
                  <TableCell>
                    <Money paisa={donor.spentPaisa} />
                  </TableCell>
                  <TableCell className={cn(donor.remainingPaisa < 0 && "font-medium text-red-700")}>
                    <Money paisa={donor.remainingPaisa} withShort />
                    {donor.over ? <Badge variant="destructive">Over pledge</Badge> : null}
                  </TableCell>
                  {admin ? (
                    <TableCell>
                      <div className="flex justify-end gap-2">
                        <EditDonorDialog donor={donor} types={types} />
                        <ConfirmDelete
                          action={deleteDonor}
                          id={donor.id}
                          title={`Delete ${donor.name}?`}
                          description="A donor who already funds expenses cannot be deleted until those expenses are removed."
                        />
                      </div>
                    </TableCell>
                  ) : null}
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
      <ListPager page={result.page} total={result.total} pageSize={LIST_PAGE_SIZE} query={listParams.toString()} pathname="/donors" />
    </div>
  );
}

function one(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}
