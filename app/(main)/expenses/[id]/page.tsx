import { notFound } from "next/navigation";
import { ExpenseForm } from "@/components/expense-form";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { updateExpense } from "@/lib/actions";
import { isUuid } from "@/lib/filters";
import { paisaToInput } from "@/lib/money";
import { getExpense, listDonorChoices, listHeadChoices } from "@/lib/queries";

export const metadata = { title: "Edit expense" };

export default async function EditExpensePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const [expense, heads, donors] = await Promise.all([getExpense(id), listHeadChoices(), listDonorChoices()]);
  if (!expense) notFound();
  const action = updateExpense.bind(null, expense.id);

  return (
    <div>
      <PageHeader
        eyebrow="Ledger"
        title="Edit expense"
        lede="Update the booking, replace the invoice, or change whether it is cleared."
      />
      <Card>
        <CardContent className="pt-6">
          <ExpenseForm
            action={action}
            heads={heads.map((head) => ({ id: head.id, name: head.name }))}
            donors={donors.map((donor) => ({ id: donor.id, name: donor.name }))}
            submitLabel="Save changes"
            initial={{
              headId: expense.headId,
              donorId: expense.donorId,
              amount: paisaToInput(expense.amountPaisa),
              expenseDate: expense.expenseDate,
              description: expense.description,
              vendor: expense.vendor ?? "",
              cleared: expense.cleared,
              invoiceName: expense.invoiceName,
              invoiceHref: expense.invoiceName ? `/api/invoices/${expense.id}` : null,
            }}
          />
        </CardContent>
      </Card>
    </div>
  );
}
