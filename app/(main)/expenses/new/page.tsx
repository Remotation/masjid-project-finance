import { ExpenseForm } from "@/components/expense-form";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { createExpense } from "@/lib/actions";
import { todayInKarachi } from "@/lib/dates";
import { listHeadChoices, listSubheadChoices } from "@/lib/queries";

export const metadata = { title: "Add expense" };

export default async function NewExpensePage() {
  const [heads, subheads] = await Promise.all([listHeadChoices(), listSubheadChoices()]);

  return (
    <div>
      <PageHeader
        eyebrow="Ledger"
        title="Add expense"
        lede="Charge the amount to a head, optionally tag the subhead, and fund it from a donor pledge. Attach the invoice if you have it."
      />
      <Card>
        <CardContent className="pt-6">
          <ExpenseForm
            action={createExpense}
            heads={heads.map((head) => ({ id: head.id, name: head.name }))}
            subheads={subheads.map((subhead) => ({ id: subhead.id, name: subhead.name }))}
            submitLabel="Save expense"
            idempotent
            initial={{
              headId: "",
              subheadId: "",
              donorId: "",
              amount: "",
              expenseDate: todayInKarachi(),
              description: "",
              vendor: "",
              cleared: false,
              invoiceName: null,
              invoiceHref: null,
            }}
          />
        </CardContent>
      </Card>
    </div>
  );
}
