import Link from "next/link";
import { ImportWizard } from "@/components/import-wizard";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { canImport } from "@/lib/access";
import { requireUser } from "@/lib/auth";
import { entityPath, entityTitle, isImportEntity } from "@/lib/import-templates";
import { notFound, redirect } from "next/navigation";

export const metadata = { title: "Import" };

export default async function ImportPage({ params }: { params: Promise<{ entity: string }> }) {
  const { entity } = await params;
  if (!isImportEntity(entity)) notFound();
  const user = await requireUser();
  if (!canImport(user.role, entity)) {
    redirect("/?error=" + encodeURIComponent("Only an admin can import that."));
  }

  return (
    <div>
      <PageHeader
        eyebrow="Bulk import"
        title={`Import ${entityTitle(entity).toLowerCase()}`}
        lede="Check the file first. Each row is validated on its own. Nothing is saved until you confirm, and rows with errors are skipped."
        action={
          <Button variant="outline" asChild>
            <Link href={entityPath(entity)} prefetch={false}>Back</Link>
          </Button>
        }
      />
      <div className="mb-4 flex flex-wrap gap-2">
        <Button variant="outline" size="sm" asChild>
          <a href={`/api/import/template?entity=${entity}&format=csv`}>Download CSV template</a>
        </Button>
        <Button variant="outline" size="sm" asChild>
          <a href={`/api/import/template?entity=${entity}&format=xlsx`}>Download Excel template</a>
        </Button>
      </div>
      <Card>
        <CardContent className="pt-6">
          <ImportWizard entity={entity} />
        </CardContent>
      </Card>
    </div>
  );
}
