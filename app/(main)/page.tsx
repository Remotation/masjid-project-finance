import Link from "next/link";
import { BudgetProgressBar } from "@/components/dashboard/budget-progress-bar";
import { Money } from "@/components/money";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Flash } from "@/components/flash";
import { getDashboard } from "@/lib/queries";
import { cn } from "@/lib/utils";

export const metadata = { title: "Overview" };

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const data = await getDashboard();
  const overCount = data.heads.filter((head) => head.over).length;
  const settled = data.clearedPaisa + data.unclearedPaisa;
  const clearedPct = settled === 0 ? 0 : Math.round((data.clearedPaisa / settled) * 100);

  return (
    <div>
      <PageHeader
        eyebrow="Qutbi Masjid"
        title="Accounts overview"
        lede="Budgets, pledges, and spending for the renovation. Every amount is in Pakistani rupees."
        action={
          <Button asChild>
            <Link href="/expenses/new" prefetch={false}>Add expense</Link>
          </Button>
        }
      />
      <Flash saved={one(params.saved)} error={one(params.error)} count={one(params.count)} />

      {overCount > 0 ? (
        <p role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
          {overCount === 1 ? "1 head is over budget." : `${overCount} heads are over budget.`}
        </p>
      ) : null}

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <Stat label="Total budget" paisa={data.budgetPaisa} detail={`${data.heads.length} heads`} />
        <Stat label="Total spent" paisa={data.spentPaisa} detail={`${data.expenseCount} expenses`} warn={data.over} />
        <Stat label="Budget remaining" paisa={data.remainingPaisa} detail={data.over ? "Spending is above the combined budgets" : "Budget minus expenses"} warn={data.remainingPaisa < 0} />
        <Stat label="Total pledged" paisa={data.pledgedPaisa} detail={`${data.donorCount} donors`} />
        <Stat label="Pledge remaining" paisa={data.pledgeRemainingPaisa} detail="Pledged minus expenses funded by donors" warn={data.pledgeOver} />
        <Card className="gap-3 py-5">
          <CardHeader className="gap-1">
            <CardDescription>Cleared vs not cleared</CardDescription>
            <CardTitle className="font-display text-2xl tabular-nums">{clearedPct}% cleared</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-2 text-sm">
            <div className="h-2 overflow-hidden rounded-full bg-amber-200">
              <div className="h-full bg-primary" style={{ width: `${clearedPct}%` }} />
            </div>
            <p>
              Cleared (paid) <Money paisa={data.clearedPaisa} />
            </p>
            <p className="text-muted-foreground">
              Not cleared <Money paisa={data.unclearedPaisa} />
            </p>
          </CardContent>
        </Card>
      </section>

      <section className="mt-8">
        <div className="mb-3 flex items-end justify-between gap-3">
          <h2 className="font-display text-2xl">Heads</h2>
          <Link href="/heads" prefetch={false} className="text-sm font-medium text-primary underline-offset-4 hover:underline">
            All heads
          </Link>
        </div>
        <div className="grid gap-3 lg:grid-cols-2">
          {data.heads.map((head) => (
            <Card key={head.id} className="gap-4 py-5">
              <CardHeader className="gap-2">
                <div className="flex items-start justify-between gap-3">
                  <CardTitle className="text-base">{head.name}</CardTitle>
                  {head.over ? <Badge variant="destructive">Over budget</Badge> : null}
                </div>
              </CardHeader>
              <CardContent className="grid gap-3">
                <BudgetProgressBar budgeted={head.budgetPaisa} actual={head.spentPaisa} label={head.name} />
                <p className={cn("text-sm", head.remainingPaisa < 0 && "font-medium text-red-700")}>
                  Remaining <Money paisa={head.remainingPaisa} withShort />
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>
    </div>
  );
}

function one(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function Stat({
  label,
  paisa,
  detail,
  warn = false,
}: {
  label: string;
  paisa: number;
  detail: string;
  warn?: boolean;
}) {
  return (
    <Card className="gap-3 py-5">
      <CardHeader className="gap-1">
        <CardDescription>{label}</CardDescription>
        <CardTitle className={cn("font-display text-2xl", warn && "text-red-700")}>
          <Money paisa={paisa} withShort />
        </CardTitle>
      </CardHeader>
      <CardContent className="text-sm text-muted-foreground">{detail}</CardContent>
    </Card>
  );
}
