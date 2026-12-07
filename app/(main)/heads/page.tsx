import { AmountField } from "@/components/amount-field";
import { BudgetProgressBar } from "@/components/dashboard/budget-progress-bar";
import { ConfirmDelete } from "@/components/confirm-delete";
import { Flash } from "@/components/flash";
import { Money } from "@/components/money";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createHead, deleteHead, updateHead } from "@/lib/actions";
import { paisaToInput } from "@/lib/money";
import { listHeads } from "@/lib/queries";
import { cn } from "@/lib/utils";

export const metadata = { title: "Heads" };

export default async function HeadsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const saved = one(params.saved);
  const error = one(params.error);
  const heads = await listHeads();

  return (
    <div>
      <PageHeader
        eyebrow="Budget categories"
        title="Heads"
        lede="Each head has an assigned budget. Spending is the sum of expenses booked to that head. Remaining is the budget minus those expenses."
      />
      <Flash saved={saved} error={error} />

      <Card className="mb-6">
        <CardHeader>
          <CardTitle>Add a head</CardTitle>
        </CardHeader>
        <CardContent>
          <form action={createHead} className="grid gap-4 sm:grid-cols-[1fr_14rem_auto] sm:items-end">
            <div className="grid gap-2">
              <Label htmlFor="new-name">Name</Label>
              <Input id="new-name" name="name" required maxLength={120} className="h-11" placeholder="New head" />
            </div>
            <AmountField id="new-budget" name="budget" label="Assigned budget (PKR)" defaultValue="0" hint="Zero is fine until the committee sets a figure." />
            <Button type="submit" className="h-11">
              Add head
            </Button>
          </form>
        </CardContent>
      </Card>

      <div className="grid gap-4">
        {heads.map((head) => (
          <Card key={head.id}>
            <CardHeader className="gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle>{head.name}</CardTitle>
                {head.over ? <Badge variant="destructive">Over budget</Badge> : <Badge variant="secondary">Within budget</Badge>}
              </div>
              <BudgetProgressBar budgeted={head.budgetPaisa} actual={head.spentPaisa} label={head.name} />
              <p className={cn("text-sm", head.remainingPaisa < 0 && "font-medium text-red-700")}>
                Spent <Money paisa={head.spentPaisa} /> · Remaining <Money paisa={head.remainingPaisa} withShort />
              </p>
            </CardHeader>
            <CardContent className="grid gap-4 border-t border-border pt-4">
              <form action={updateHead} className="grid gap-4 sm:grid-cols-[1fr_14rem_auto] sm:items-end">
                <input type="hidden" name="id" value={head.id} />
                <div className="grid gap-2">
                  <Label htmlFor={`name-${head.id}`}>Name</Label>
                  <Input id={`name-${head.id}`} name="name" required defaultValue={head.name} maxLength={120} className="h-11" />
                </div>
                <AmountField
                  id={`budget-${head.id}`}
                  name="budget"
                  label="Assigned budget (PKR)"
                  defaultValue={paisaToInput(head.budgetPaisa)}
                />
                <Button type="submit" className="h-11">
                  Save head
                </Button>
              </form>
              <div>
                <ConfirmDelete
                  action={deleteHead}
                  id={head.id}
                  title={`Delete ${head.name}?`}
                  description="You can delete a head only when it has no expenses."
                />
              </div>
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
