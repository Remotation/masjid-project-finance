import Link from "next/link";
import { Button } from "@/components/ui/button";
import type { ImportEntityName } from "@/lib/import-templates";

export function DataTools({
  entity,
  query = "",
  canImport,
}: {
  entity: ImportEntityName;
  query?: string;
  canImport: boolean;
}) {
  const params = new URLSearchParams(query);
  const csv = new URLSearchParams(params);
  csv.set("format", "csv");
  const xlsx = new URLSearchParams(params);
  xlsx.set("format", "xlsx");

  return (
    <div className="mb-4 flex flex-wrap gap-2">
      <Button variant="outline" size="sm" asChild>
        <a href={`/api/export/${entity}?${csv.toString()}`}>Export CSV</a>
      </Button>
      <Button variant="outline" size="sm" asChild>
        <a href={`/api/export/${entity}?${xlsx.toString()}`}>Export Excel</a>
      </Button>
      {canImport ? (
        <Button variant="secondary" size="sm" asChild>
          <Link href={`/import/${entity}`} prefetch={false}>Import</Link>
        </Button>
      ) : null}
    </div>
  );
}
