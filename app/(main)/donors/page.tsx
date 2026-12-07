import { AmountField } from "@/components/amount-field";
import { ConfirmDelete } from "@/components/confirm-delete";
import { Flash } from "@/components/flash";
import { Money } from "@/components/money";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { DataTools } from "@/components/data-tools";
import { createDonor, deleteDonor, updateDonor } from "@/lib/actions";
import { requireUser } from "@/lib/auth";
import { isUuid } from "@/lib/filters";
import { paisaToInput } from "@/lib/money";
import { listDonorTypes, listDonors } from "@/lib/queries";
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
  const [donors, types] = await Promise.all([listDonors(selectedType), listDonorTypes()]);

  return (
    <div>
      <PageHeader
        eyebrow="Pledges"
        title="Donors"
        lede="A pledge is the amount a donor promises. Used is every expense funded by that donor, cleared or not. Remaining is the pledge minus used."
      />
      <Flash saved={one(params.saved)} error={one(params.error)} count={one(params.count)} />
      <DataTools entity="donors" query={selectedType ? `type=${selectedType}` : ""} canImport={admin} />
      <form method="get" className="mb-4 flex flex-wrap items-end gap-3">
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

      {admin ? <Card className="mb-6">
        <CardHeader>
          <CardTitle>Add a donor</CardTitle>
        </CardHeader>
        <CardContent>
          <form action={createDonor} className="grid gap-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="grid gap-2">
                <Label htmlFor="donor-name">Name</Label>
                <Input id="donor-name" name="name" required maxLength={120} className="h-11" />
              </div>
              <AmountField id="donor-pledged" name="pledged" label="Pledged amount (PKR)" defaultValue="0" />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="donor-type">Donor type</Label>
              <select id="donor-type" name="donorTypeId" required defaultValue="" className="field">
                <option value="" disabled>
                  Select a type
                </option>
                {types.map((type) => (
                  <option key={type.id} value={type.id}>
                    {type.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="grid gap-2">
                <Label htmlFor="donor-phone">Phone</Label>
                <Input id="donor-phone" name="phone" maxLength={40} className="h-11" autoComplete="tel" />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="donor-email">Email</Label>
                <Input id="donor-email" name="email" type="email" maxLength={160} className="h-11" autoComplete="email" />
              </div>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="donor-notes">Notes</Label>
              <Textarea id="donor-notes" name="notes" maxLength={1000} placeholder="Optional contact notes" />
            </div>
            <div>
              <Button type="submit">Save donor</Button>
            </div>
          </form>
        </CardContent>
      </Card> : null}

      {donors.length === 0 ? (
        <p className="text-sm text-muted-foreground">No donors yet. Add the first pledge above.</p>
      ) : (
        <div className="grid gap-4">
          {donors.map((donor) => (
            <Card key={donor.id}>
              <CardHeader className="gap-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <CardTitle>{donor.name}</CardTitle>
                    <p className="mt-1 text-sm font-medium text-primary">{donor.donorTypeName}</p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {[donor.phone, donor.email].filter(Boolean).join(" · ") || "No contact details"}
                    </p>
                  </div>
                  {donor.over ? <Badge variant="destructive">Over pledge</Badge> : null}
                </div>
                <dl className="grid grid-cols-3 gap-2 text-sm">
                  <div>
                    <dt className="text-muted-foreground">Pledged</dt>
                    <dd className="font-medium">
                      <Money paisa={donor.pledgedPaisa} withShort />
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Used</dt>
                    <dd className="font-medium">
                      <Money paisa={donor.spentPaisa} />
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Remaining</dt>
                    <dd className={cn("font-medium", donor.remainingPaisa < 0 && "text-red-700")}>
                      <Money paisa={donor.remainingPaisa} withShort />
                    </dd>
                  </div>
                </dl>
              </CardHeader>
              {admin ? <CardContent className="border-t border-border pt-4">
                <details>
                  <summary className="cursor-pointer text-sm font-medium text-primary">Edit donor</summary>
                  <form action={updateDonor} className="mt-4 grid gap-4">
                    <input type="hidden" name="id" value={donor.id} />
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="grid gap-2">
                        <Label htmlFor={`name-${donor.id}`}>Name</Label>
                        <Input id={`name-${donor.id}`} name="name" required defaultValue={donor.name} maxLength={120} className="h-11" />
                      </div>
                      <AmountField
                        id={`pledged-${donor.id}`}
                        name="pledged"
                        label="Pledged amount (PKR)"
                        defaultValue={paisaToInput(donor.pledgedPaisa)}
                      />
                    </div>
                    <div className="grid gap-2">
                      <Label htmlFor={`type-${donor.id}`}>Donor type</Label>
                      <select id={`type-${donor.id}`} name="donorTypeId" required defaultValue={donor.donorTypeId} className="field">
                        {types.map((type) => (
                          <option key={type.id} value={type.id}>
                            {type.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="grid gap-2">
                        <Label htmlFor={`phone-${donor.id}`}>Phone</Label>
                        <Input id={`phone-${donor.id}`} name="phone" defaultValue={donor.phone ?? ""} maxLength={40} className="h-11" />
                      </div>
                      <div className="grid gap-2">
                        <Label htmlFor={`email-${donor.id}`}>Email</Label>
                        <Input id={`email-${donor.id}`} name="email" type="email" defaultValue={donor.email ?? ""} maxLength={160} className="h-11" />
                      </div>
                    </div>
                    <div className="grid gap-2">
                      <Label htmlFor={`notes-${donor.id}`}>Notes</Label>
                      <Textarea id={`notes-${donor.id}`} name="notes" defaultValue={donor.notes ?? ""} maxLength={1000} />
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Button type="submit">Save changes</Button>
                    </div>
                  </form>
                  <div className="mt-3">
                    <ConfirmDelete
                      action={deleteDonor}
                      id={donor.id}
                      title={`Delete ${donor.name}?`}
                      description="A donor who already funds expenses cannot be deleted until those expenses are removed."
                    />
                  </div>
                </details>
              </CardContent> : null}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

function one(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}
