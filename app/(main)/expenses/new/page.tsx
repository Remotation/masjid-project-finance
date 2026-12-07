import { ExpenseForm } from "@/components/expense-form";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { createExpense } from "@/lib/actions";
import { todayInKarachi } from "@/lib/dates";
import { listDonorChoices, listHeadChoices } from "@/lib/queries";

export const metadata = { title: "Add expense" };

export default async function NewExpensePage() {
  const [heads, donors] = await Promise.all([listHeadChoices(), listDonorChoices()]);

  return (
    <div>
      <PageHeader
        eyebrow="Ledger"
        title="Add expense"
        lede="Charge the amount to a head and fund it from a donor pledge. Attach the invoice if you have it."
      />
      <Card>
        <CardContent className="pt-6">
          <ExpenseForm
            action={createExpense}
            heads={heads.map((head) => ({ id: head.id, name: head.name }))}
            donors={donors.map((donor) => ({ id: donor.id, name: donor.name }))}
            submitLabel="Save expense"
            idempotent
            initial={{
              headId: "",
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
