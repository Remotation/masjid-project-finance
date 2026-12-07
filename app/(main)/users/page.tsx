import { DataTools } from "@/components/data-tools";
import { Flash } from "@/components/flash";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { isAppRole, roleLabel } from "@/lib/access";
import { requireAdmin } from "@/lib/auth";
import { listUsers } from "@/lib/queries";
import { createUser, updateUser } from "@/lib/user-actions";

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
  const accounts = await listUsers({
    role: role && isAppRole(role) ? role : undefined,
    active: active === "active" || active === "inactive" ? active : undefined,
  });

  return (
    <div>
      <PageHeader
        eyebrow="Access"
        title="Users"
        lede="Admins create every account. There is no public sign-up. Data entry can record expenses. Admins also manage heads, pledges, and users."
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
        <Button type="submit" variant="secondary">
          Filter
        </Button>
      </form>

      <Card className="mb-6">
        <CardHeader>
          <CardTitle>Create an account</CardTitle>
        </CardHeader>
        <CardContent>
          <form action={createUser} className="grid gap-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="grid gap-2">
                <Label htmlFor="new-name">Name</Label>
                <Input id="new-name" name="name" required maxLength={120} className="h-11" />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="new-username">Username</Label>
                <Input id="new-username" name="username" required autoComplete="off" className="h-11" />
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="grid gap-2">
                <Label htmlFor="new-email">Email (optional)</Label>
                <Input id="new-email" name="email" type="email" className="h-11" />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="new-role">Role</Label>
                <select id="new-role" name="role" required defaultValue="user" className="field">
                  <option value="user">Data entry</option>
                  <option value="admin">Admin</option>
                </select>
              </div>
            </div>
            <div className="grid gap-2 sm:max-w-sm">
              <Label htmlFor="new-password">Password</Label>
              <Input id="new-password" name="password" type="password" required minLength={8} autoComplete="new-password" className="h-11" />
              <p className="text-xs text-muted-foreground">At least 8 characters. Share it with them privately.</p>
            </div>
            <div>
              <Button type="submit">Create user</Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <div className="grid gap-4">
        {accounts.map((account) => (
          <Card key={account.id}>
            <CardHeader className="gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <CardTitle>{account.name}</CardTitle>
                <Badge variant={account.role === "admin" ? "default" : "secondary"}>{roleLabel(account.role)}</Badge>
                {account.active ? <Badge variant="outline">Active</Badge> : <Badge variant="destructive">Inactive</Badge>}
                {account.id === actor.id ? <Badge variant="outline">You</Badge> : null}
              </div>
              <p className="text-sm text-muted-foreground">
                {account.username}
                {account.email ? ` · ${account.email}` : ""}
              </p>
            </CardHeader>
            <CardContent className="border-t border-border pt-4">
              <form action={updateUser} className="grid gap-4">
                <input type="hidden" name="id" value={account.id} />
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="grid gap-2">
                    <Label htmlFor={`name-${account.id}`}>Name</Label>
                    <Input id={`name-${account.id}`} name="name" required defaultValue={account.name} className="h-11" />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor={`username-${account.id}`}>Username</Label>
                    <Input id={`username-${account.id}`} name="username" required defaultValue={account.username} className="h-11" />
                  </div>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="grid gap-2">
                    <Label htmlFor={`email-${account.id}`}>Email (optional)</Label>
                    <Input id={`email-${account.id}`} name="email" type="email" defaultValue={account.email ?? ""} className="h-11" />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor={`role-${account.id}`}>Role</Label>
                    <select id={`role-${account.id}`} name="role" defaultValue={account.role === "admin" ? "admin" : "user"} className="field">
                      <option value="user">Data entry</option>
                      <option value="admin">Admin</option>
                    </select>
                  </div>
                </div>
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" name="active" defaultChecked={account.active} className="size-4 accent-primary" />
                  Active — inactive accounts cannot sign in
                </label>
                <div className="grid gap-2 sm:max-w-sm">
                  <Label htmlFor={`password-${account.id}`}>Reset password</Label>
                  <Input id={`password-${account.id}`} name="newPassword" type="password" minLength={8} autoComplete="new-password" className="h-11" placeholder="Leave blank to keep the current password" />
                </div>
                <div>
                  <Button type="submit">Save user</Button>
                </div>
              </form>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

function one(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}
