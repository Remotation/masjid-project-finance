import { DataTools } from "@/components/data-tools";
import { Flash } from "@/components/flash";
import { PageHeader } from "@/components/page-header";
import { AddUserDialog, EditUserDialog } from "@/components/record-dialogs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ListPager } from "@/components/list-pager";
import { isAppRole, roleLabel } from "@/lib/access";
import { requireAdmin } from "@/lib/auth";
import { LIST_PAGE_SIZE, parsePage, searchTerm } from "@/lib/paging";
import { listUserPage } from "@/lib/queries";

export const metadata = { title: "Users" };

export default async function UsersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const actor = await requireAdmin();
  const params = await searchParams;
  const role = one(params.role);
  const active = one(params.active);
  const query = new URLSearchParams();
  if (role && isAppRole(role)) query.set("role", role);
  if (active === "active" || active === "inactive") query.set("active", active);
  const q = searchTerm(params.q);
  if (q) query.set("q", q);
  const result = await listUserPage({
    page: parsePage(params.page),
    role: role && isAppRole(role) ? role : undefined,
    active: active === "active" || active === "inactive" ? active : undefined,
    q,
  });
  const accounts = result.rows;

  return (
    <div>
      <PageHeader
        eyebrow="Access"
        title="Users"
        lede="Admins create every account. There is no public sign-up."
        action={<AddUserDialog />}
      />
      <Flash saved={one(params.saved)} error={one(params.error)} count={one(params.count)} />
      <DataTools entity="users" query={query.toString()} canImport />
      <form method="get" className="mb-4 flex flex-wrap items-end gap-3">
        <label className="grid gap-1 text-sm">
          <span className="font-medium">Role</span>
          <select name="role" defaultValue={role && isAppRole(role) ? role : ""} className="field min-w-40">
            <option value="">All roles</option>
            <option value="admin">Admin</option>
            <option value="user">Data entry</option>
          </select>
        </label>
        <label className="grid gap-1 text-sm">
          <span className="font-medium">Status</span>
          <select name="active" defaultValue={active === "active" || active === "inactive" ? active : ""} className="field min-w-40">
            <option value="">Active and inactive</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </label>
        <label className="grid gap-1 text-sm">
          <span className="font-medium">Search</span>
          <input name="q" defaultValue={q} placeholder="Name or username" className="field min-w-52" />
        </label>
        <Button type="submit" variant="secondary">
          Filter
        </Button>
      </form>

      <div className="rounded-xl border border-border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Person</TableHead>
              <TableHead>Role</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {accounts.map((account) => (
              <TableRow key={account.id}>
                <TableCell>
                  <div className="font-medium">
                    {account.name} {account.id === actor.id ? <span className="text-muted-foreground">(you)</span> : null}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {account.username}
                    {account.email ? ` · ${account.email}` : ""}
                  </div>
                </TableCell>
                <TableCell>
                  <Badge variant={account.role === "admin" ? "default" : "secondary"}>{roleLabel(account.role)}</Badge>
                </TableCell>
                <TableCell>{account.active ? "Active" : "Inactive"}</TableCell>
                <TableCell className="text-right">
                  <EditUserDialog account={account} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <ListPager page={result.page} total={result.total} pageSize={LIST_PAGE_SIZE} query={query.toString()} pathname="/users" />
    </div>
  );
}

function one(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}
