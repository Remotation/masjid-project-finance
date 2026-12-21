import { ReportScreen } from "@/components/report-screen";
import { todayInKarachi } from "@/lib/dates";
import { describePeriod, formatGeneratedAt, parseReportFilters } from "@/lib/report-model";
import { filterLabel } from "@/lib/report-export";
import { parsePage } from "@/lib/paging";
import { donorWiseReport } from "@/lib/reports";
import { listDonorTypes, listHeadChoices, listSubheadChoices, lookupChoice } from "@/lib/queries";

export const metadata = { title: "Expense report, donor-wise" };

const BASIS =
  "This is a pledge statement for the selected period, in the same shape as an expenses-by-donor report. The pledge is the donor's commitment. Donated, cleared, and not cleared count only the expenses funded by that donor in the period. Remaining is the pledge minus that amount. The category is In-kind donor or Asmaullah donor. An all-time report matches the donated and remaining figures on the Donors page.";

export default async function DonorReportPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const today = todayInKarachi();
  const params = await searchParams;
  const filters = parseReportFilters(params, today);
  const [report, heads, subheads, donorName, types] = await Promise.all([
    donorWiseReport(filters, { groupPage: parsePage(params.gpage), linePage: parsePage(params.lpage) }),
    listHeadChoices(),
    listSubheadChoices(),
    filters.donorId ? lookupChoice("donors", filters.donorId) : Promise.resolve(undefined),
    listDonorTypes(),
  ]);
  const headName = heads.find((head) => head.id === filters.headId)?.name;
  const subheadName = subheads.find((subhead) => subhead.id === filters.subheadId)?.name;
  const typeName = types.find((type) => type.id === filters.donorTypeId)?.name;

  return (
    <ReportScreen
      kind="donors"
      title="Expense report, donor-wise"
      basis={BASIS}
      filters={filters}
      today={today}
      periodLabel={describePeriod(filters.from, filters.to)}
      filterLabel={filterLabel(
        filters,
        { head: headName, subhead: subheadName, donor: donorName, type: typeName },
        { includeCategory: true }
      )}
      generatedAt={formatGeneratedAt()}
      report={report}
      assignedLabel="Pledged"
      activityLabel="Donated"
      heads={heads}
      subheads={subheads}
      donorName={donorName}
      types={types}
    />
  );
}
