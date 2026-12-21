import Image from "next/image";
import Link from "next/link";
import { ListPager } from "@/components/list-pager";
import { PrintButton } from "@/components/print-button";
import { RecordPicker } from "@/components/record-picker";
import { Money } from "@/components/money";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDisplayDate } from "@/lib/dates";
import {
  describePeriod,
  filtersForPreset,
  percentUsed,
  REPORT_PRESETS,
  reportSearchParams,
  type ReportFilters,
  type ReportPreset,
  type ReportTotals,
} from "@/lib/report-model";
import { REPORT_LINE_PAGE } from "@/lib/reports";
import type { ExpenseReport } from "@/lib/reports";
import { cn } from "@/lib/utils";

type Choice = { id: string; name: string };

export function ReportScreen({
  kind,
  title,
  basis,
  filters,
  today,
  periodLabel,
  filterLabel,
  generatedAt,
  report,
  assignedLabel,
  activityLabel = "Spent",
  heads,
  subheads,
  donorName,
  types,
}: {
  kind: "heads" | "donors";
  title: string;
  basis: string;
  filters: ReportFilters;
  today: string;
  periodLabel: string;
  filterLabel: string;
  generatedAt: string;
  report: ExpenseReport;
  assignedLabel: "Budget" | "Pledged";
  activityLabel?: "Spent" | "Donated";
  heads: Choice[];
  subheads: Choice[];
  donorName?: string;
  types: Choice[];
}) {
  const { groups, grand } = report;
  const base = kind === "heads" ? "/reports/heads" : "/reports/donors";
  const query = reportSearchParams(filters).toString();
  const exportBase = `/api/export/report/${kind}?${query}`;

  return (
    <article className="report-sheet">
      <header className="mb-6 border-b border-border pb-4">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-center gap-3">
            <Image src="/brand/qutbi-logo.png" alt="قطبي مسجد Project" width={1100} height={651} className="h-16 w-auto" />
          </div>
          <div className="text-sm sm:max-w-md sm:text-right">
            <p className="text-xs font-medium tracking-[0.14em] text-primary uppercase">Qutbi Masjid Project</p>
            <h1 className="font-display text-3xl tracking-tight">{title}</h1>
            <p className="mt-2 text-muted-foreground">{periodLabel}</p>
            <p className="text-muted-foreground">{filterLabel}</p>
            <p className="text-muted-foreground">Generated {generatedAt}</p>
          </div>
        </div>
        <p className="mt-4 max-w-3xl text-sm leading-6 text-muted-foreground">{basis}</p>
      </header>

      <div className="no-print mb-6 grid gap-3">
        <div className="flex flex-wrap gap-2">
          {REPORT_PRESETS.map((preset) => (
            <Link
              key={preset.id}
              href={presetHref(base, preset.id, filters, today)}
              prefetch={false}
              className={cn(
                "rounded-full border px-3 py-1 text-sm",
                filters.preset === preset.id
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card text-foreground hover:bg-accent"
              )}
              aria-current={filters.preset === preset.id ? "true" : undefined}
            >
              {preset.label}
            </Link>
          ))}
        </div>
        <form method="get" className="grid gap-3 rounded-xl border border-border bg-card p-4 sm:grid-cols-2 lg:grid-cols-3">
          <label className="grid gap-1 text-sm">
            <span className="font-medium">From</span>
            <input type="date" name="from" defaultValue={filters.from ?? ""} className="field" />
          </label>
          <label className="grid gap-1 text-sm">
            <span className="font-medium">To</span>
            <input type="date" name="to" defaultValue={filters.to ?? ""} className="field" />
          </label>
          <label className="grid gap-1 text-sm">
            <span className="font-medium">Head</span>
            <select name="head" defaultValue={filters.headId ?? ""} className="field">
              <option value="">All heads</option>
              {heads.map((head) => (
                <option key={head.id} value={head.id}>
                  {head.name}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-1 text-sm">
            <span className="font-medium">Subhead</span>
            <select name="subhead" defaultValue={filters.subheadId ?? ""} className="field">
              <option value="">All subheads</option>
              {subheads.map((subhead) => (
                <option key={subhead.id} value={subhead.id}>
                  {subhead.name}
                </option>
              ))}
            </select>
          </label>
          <RecordPicker name="donor" kind="donors" label="Donor" initialId={filters.donorId ?? ""} initialName={donorName ?? ""} />
          <label className="grid gap-1 text-sm">
            <span className="font-medium">Status</span>
            <select name="status" defaultValue={filters.status} className="field">
              <option value="all">Cleared and not cleared</option>
              <option value="cleared">Cleared (paid)</option>
              <option value="uncleared">Not cleared</option>
            </select>
          </label>
          {kind === "donors" ? (
            <label className="grid gap-1 text-sm">
              <span className="font-medium">Donor category</span>
              <select name="type" defaultValue={filters.donorTypeId ?? ""} className="field">
                <option value="">All categories</option>
                {types.map((type) => (
                  <option key={type.id} value={type.id}>
                    {type.name}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
          <div className="flex flex-wrap items-end gap-2">
            <Button type="submit" variant="secondary">
              Apply filters
            </Button>
            <Button variant="outline" asChild>
              <Link href={base} prefetch={false}>
                All time
              </Link>
            </Button>
          </div>
        </form>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" asChild>
            <a href={`${exportBase}${query ? "&" : ""}format=csv`}>Export CSV</a>
          </Button>
          <Button variant="outline" size="sm" asChild>
            <a href={`${exportBase}${query ? "&" : ""}format=xlsx`}>Export Excel</a>
          </Button>
          <PrintButton />
        </div>
      </div>

      <ListPager
        page={report.groupPage}
        total={report.groupTotal}
        pageSize={40}
        pageKey="gpage"
        query={groupParams(filters, report).toString()}
        pathname={base}
      />

      {groups.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border px-4 py-10 text-center text-sm text-muted-foreground">
          Nothing matches these filters.
        </p>
      ) : (
        <div className="grid gap-6">
          {groups.map((group) => (
            <section key={group.id} className="break-inside-avoid rounded-xl border border-border bg-card">
              <div className="border-b border-border px-4 py-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2 className="font-display text-2xl">{group.name}</h2>
                  <div className="flex flex-wrap items-center gap-2">
                    {group.category ? <Badge variant="secondary">{group.category}</Badge> : null}
                    {group.remainingPaisa < 0 ? <Badge variant="destructive">Over budget</Badge> : null}
                    <span className="text-sm text-muted-foreground">
                      {group.lineCount.toLocaleString("en-PK")} {group.lineCount === 1 ? "line" : "lines"} · {percentUsed(group.assignedPaisa, group.spentPaisa)} of {assignedLabel.toLowerCase()}
                    </span>
                  </div>
                </div>
                <TotalsGrid assignedLabel={assignedLabel} activityLabel={activityLabel} totals={group} />
              </div>
              {!report.inlineLines ? (
                <p className="px-4 py-4 text-sm text-muted-foreground">
                  {group.lineCount.toLocaleString("en-PK")} expense lines. They are listed under the groups so a large period stays readable.
                </p>
              ) : group.lines.length === 0 ? (
                <p className="px-4 py-6 text-sm text-muted-foreground">No expenses in this period.</p>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Date</TableHead>
                        <TableHead>{kind === "heads" ? "Donor" : "Head"}</TableHead>
                        <TableHead>Subhead</TableHead>
                        <TableHead>Description</TableHead>
                        <TableHead className="text-right">Amount</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Invoice</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {group.lines.map((line) => (
                        <TableRow key={line.id}>
                          <TableCell className="whitespace-nowrap">{formatDisplayDate(line.date)}</TableCell>
                          <TableCell>
                            <div>{kind === "heads" ? line.donorName : line.headName}</div>
                            {kind === "heads" ? <div className="text-xs text-muted-foreground">{line.donorTypeName}</div> : null}
                          </TableCell>
                          <TableCell>{line.subheadName ?? "—"}</TableCell>
                          <TableCell>
                            <div>{line.description}</div>
                            {line.vendor ? <div className="text-xs text-muted-foreground">{line.vendor}</div> : null}
                          </TableCell>
                          <TableCell className="text-right">
                            <Money paisa={line.amountPaisa} />
                          </TableCell>
                          <TableCell>
                            <Badge variant={line.cleared ? "secondary" : "outline"}>{line.cleared ? "Cleared" : "Not cleared"}</Badge>
                          </TableCell>
                          <TableCell>
                            {line.hasInvoice ? (
                              <a className="font-medium text-primary underline-offset-4 hover:underline" href={`/api/invoices/${line.id}`}>
                                Invoice
                              </a>
                            ) : (
                              <span className="text-muted-foreground">—</span>
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
              <p className="border-t border-border px-4 py-3 text-sm">
                Subtotal {group.name}: <Money paisa={group.spentPaisa} /> {activityLabel.toLowerCase()} · <Money paisa={group.clearedPaisa} /> cleared ·{" "}
                <Money paisa={group.unclearedPaisa} /> not cleared
              </p>
            </section>
          ))}

          <section className="break-inside-avoid rounded-xl border border-primary/30 bg-card px-4 py-4">
            <h2 className="font-display text-2xl">Grand total</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {describePeriod(filters.from, filters.to)} · {grand.lineCount} {grand.lineCount === 1 ? "line" : "lines"}
            </p>
            <TotalsGrid assignedLabel={assignedLabel} activityLabel={activityLabel} totals={grand} />
          </section>

          {!report.inlineLines && report.lineTotal > 0 ? (
            <section className="rounded-xl border border-border bg-card">
              <div className="border-b border-border px-4 py-3">
                <h2 className="font-display text-2xl">Expense lines</h2>
                <p className="text-sm text-muted-foreground">{report.lineTotal.toLocaleString("en-PK")} lines in this report</p>
              </div>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>{kind === "heads" ? "Head / donor" : "Donor / head"}</TableHead>
                      <TableHead>Subhead</TableHead>
                      <TableHead>Description</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Invoice</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {report.pagedLines.map((line) => (
                      <TableRow key={line.id}>
                        <TableCell className="whitespace-nowrap">{formatDisplayDate(line.date)}</TableCell>
                        <TableCell>
                          <div>{kind === "heads" ? line.headName : line.donorName}</div>
                          <div className="text-xs text-muted-foreground">{kind === "heads" ? line.donorName : line.headName}</div>
                        </TableCell>
                        <TableCell>{line.subheadName ?? "—"}</TableCell>
                        <TableCell>
                          <div>{line.description}</div>
                          {line.vendor ? <div className="text-xs text-muted-foreground">{line.vendor}</div> : null}
                        </TableCell>
                        <TableCell className="text-right">
                          <Money paisa={line.amountPaisa} />
                        </TableCell>
                        <TableCell>
                          <Badge variant={line.cleared ? "secondary" : "outline"}>{line.cleared ? "Cleared" : "Not cleared"}</Badge>
                        </TableCell>
                        <TableCell>
                          {line.hasInvoice ? (
                            <a className="font-medium text-primary underline-offset-4 hover:underline" href={`/api/invoices/${line.id}`}>
                              Invoice
                            </a>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              <div className="px-4">
                <ListPager
                  page={report.linePage}
                  total={report.lineTotal}
                  pageSize={REPORT_LINE_PAGE}
                  pageKey="lpage"
                  query={lineParams(filters, report).toString()}
                  pathname={base}
                />
              </div>
            </section>
          ) : null}
        </div>
      )}
    </article>
  );
}

function groupParams(filters: ReportFilters, report: ExpenseReport) {
  const params = reportSearchParams(filters);
  if (report.linePage > 1) params.set("lpage", String(report.linePage));
  return params;
}

function lineParams(filters: ReportFilters, report: ExpenseReport) {
  const params = reportSearchParams(filters);
  if (report.groupPage > 1) params.set("gpage", String(report.groupPage));
  return params;
}

function TotalsGrid({
  assignedLabel,
  activityLabel,
  totals,
}: {
  assignedLabel: string;
  activityLabel: string;
  totals: Pick<ReportTotals, "assignedPaisa" | "spentPaisa" | "clearedPaisa" | "unclearedPaisa" | "remainingPaisa">;
}) {
  const cells = [
    [assignedLabel, totals.assignedPaisa],
    [activityLabel, totals.spentPaisa],
    ["Cleared", totals.clearedPaisa],
    ["Not cleared", totals.unclearedPaisa],
    ["Remaining", totals.remainingPaisa],
  ] as const;
  return (
    <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
      {cells.map(([label, paisa]) => (
        <div key={label}>
          <dt className="text-xs text-muted-foreground">{label}</dt>
          <dd className={cn("text-sm font-medium", label === "Remaining" && paisa < 0 && "text-red-700")}>
            <Money paisa={paisa} withShort />
          </dd>
        </div>
      ))}
    </dl>
  );
}

function presetHref(base: string, preset: ReportPreset, filters: ReportFilters, today: string): string {
  const next = filtersForPreset(preset, today, filters);
  const query = reportSearchParams(next).toString();
  return query ? `${base}?${query}` : base;
}
