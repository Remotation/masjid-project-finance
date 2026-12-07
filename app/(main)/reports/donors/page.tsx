import { ReportScreen } from "@/components/report-screen";
import { todayInKarachi } from "@/lib/dates";
import { describePeriod, formatGeneratedAt, parseReportFilters } from "@/lib/report-model";
import { filterLabel } from "@/lib/report-export";
import { donorWiseReport } from "@/lib/reports";
import { listDonorChoices, listDonorTypes, listHeadChoices } from "@/lib/queries";

export const metadata = { title: "Expense report, donor-wise" };

const BASIS =
  "This is a pledge statement for the selected period, in the same shape as an expenses-by-donor report. The pledge is the donor's commitment. Used, cleared, and not cleared count only the expenses funded by that donor in the period. Remaining is the pledge minus that spending. The category is In-kind donor or Asmaullah donor. An all-time report matches the used and remaining figures on the Donors page.";

export default async function DonorReportPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const today = todayInKarachi();
  const filters = parseReportFilters(await searchParams, today);
  const [report, heads, donors, types] = await Promise.all([
    donorWiseReport(filters),
    listHeadChoices(),
    listDonorChoices(),
    listDonorTypes(),
  ]);
  const headName = heads.find((head) => head.id === filters.headId)?.name;
  const donorName = donors.find((donor) => donor.id === filters.donorId)?.name;
  const typeName = types.find((type) => type.id === filters.donorTypeId)?.name;

  return (
    <ReportScreen
      kind="donors"
      title="Expense report, donor-wise"
      basis={BASIS}
      filters={filters}
      today={today}
      periodLabel={describePeriod(filters.from, filters.to)}
      filterLabel={filterLabel(filters, { head: headName, donor: donorName, type: typeName }, { includeCategory: true })}
      generatedAt={formatGeneratedAt()}
      groups={report.groups}
      grand={report.grand}
      assignedLabel="Pledged"
      heads={heads}
      donors={donors}
      types={types}
    />
  );
}
