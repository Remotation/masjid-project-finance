import { ReportScreen } from "@/components/report-screen";
import { todayInKarachi } from "@/lib/dates";
import { describePeriod, formatGeneratedAt, parseReportFilters } from "@/lib/report-model";
import { filterLabel } from "@/lib/report-export";
import { parsePage } from "@/lib/paging";
import { headWiseReport } from "@/lib/reports";
import { listHeadChoices, listSubheadChoices, lookupChoice } from "@/lib/queries";

export const metadata = { title: "Expense report, head-wise" };

const BASIS =
  "This is a budget-versus-actual statement for the selected period. The budget is the head's assigned project budget, not a monthly slice. Spent, cleared, and not cleared count only the expenses in the period. Remaining is that budget minus the spending in this report. Cleared means the invoice is marked paid. A full-period (all time) report matches the remaining budget on the Heads page.";

export default async function HeadReportPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const today = todayInKarachi();
  const params = await searchParams;
  const filters = parseReportFilters(params, today);
  const [report, heads, subheads, donorName] = await Promise.all([
    headWiseReport(filters, { groupPage: parsePage(params.gpage), linePage: parsePage(params.lpage) }),
    listHeadChoices(),
    listSubheadChoices(),
    filters.donorId ? lookupChoice("donors", filters.donorId) : Promise.resolve(undefined),
  ]);
  const headName = heads.find((head) => head.id === filters.headId)?.name;
  const subheadName = subheads.find((subhead) => subhead.id === filters.subheadId)?.name;

  return (
    <ReportScreen
      kind="heads"
      title="Expense report, head-wise"
      basis={BASIS}
      filters={filters}
      today={today}
      periodLabel={describePeriod(filters.from, filters.to)}
      filterLabel={filterLabel(filters, { head: headName, subhead: subheadName, donor: donorName })}
      generatedAt={formatGeneratedAt()}
      report={report}
      assignedLabel="Budget"
      heads={heads}
      subheads={subheads}
      donorName={donorName}
      types={[]}
    />
  );
}
