import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata = { title: "Reports" };

export default function ReportsPage() {
  return (
    <div>
      <PageHeader
        eyebrow="Statements"
        title="Reports"
        lede="Two expense statements for the renovation. Each one keeps the filters in the address, so a link can be bookmarked or shared. Print makes a PDF from the browser."
      />
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardDescription>Budget vs actual, by head</CardDescription>
            <CardTitle className="font-display text-2xl">Expense report, head-wise</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3 text-sm leading-6 text-muted-foreground">
            <p>
              Each head shows its assigned budget, what was spent in the period, how much of that is cleared, and what remains. The lines under a head are the individual expenses.
            </p>
            <Link href="/reports/heads" prefetch={false} className="font-medium text-primary underline-offset-4 hover:underline">
              Open the head-wise report
            </Link>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardDescription>Pledge vs donated, by donor</CardDescription>
            <CardTitle className="font-display text-2xl">Expense report, donor-wise</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3 text-sm leading-6 text-muted-foreground">
            <p>
              Each donor shows their category, the pledge, what they have donated in the period, cleared against not cleared, and the pledge still remaining. Filter by In-kind or Asmaullah.
            </p>
            <Link href="/reports/donors" prefetch={false} className="font-medium text-primary underline-offset-4 hover:underline">
              Open the donor-wise report
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
