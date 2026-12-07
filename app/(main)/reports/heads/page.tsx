import { ReportScreen } from "@/components/report-screen";
import { todayInKarachi } from "@/lib/dates";
import { describePeriod, formatGeneratedAt, parseReportFilters } from "@/lib/report-model";
import { filterLabel } from "@/lib/report-export";
import { headWiseReport } from "@/lib/reports";
import { listDonorChoices, listHeadChoices } from "@/lib/queries";

export const metadata = { title: "Expense report, head-wise" };

const BASIS =
  "This is a budget-versus-actual statement for the selected period. The budget is the head's assigned project budget, not a monthly slice. Spent, cleared, and not cleared count only the expenses in the period. Remaining is that budget minus the spending in this report. Cleared means the invoice is marked paid. A full-period (all time) report matches the remaining budget on the Heads page.";

export default async function HeadReportPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const today = todayInKarachi();
  const filters = parseReportFilters(await searchParams, today);
  const [report, heads, donors] = await Promise.all([headWiseReport(filters), listHeadChoices(), listDonorChoices()]);
  const headName = heads.find((head) => head.id === filters.headId)?.name;
  const donorName = donors.find((donor) => donor.id === filters.donorId)?.name;

  return (
    <ReportScreen
      kind="heads"
      title="Expense report, head-wise"
      basis={BASIS}
      filters={filters}
      today={today}
      periodLabel={describePeriod(filters.from, filters.to)}
      filterLabel={filterLabel(filters, { head: headName, donor: donorName })}
      generatedAt={formatGeneratedAt()}
      groups={report.groups}
      grand={report.grand}
      assignedLabel="Budget"
      heads={heads}
      donors={donors}
      types={[]}
    />
  );
}
