"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { AmountField } from "@/components/amount-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { ActionState } from "@/lib/actions";

export type ExpenseOption = { id: string; name: string };

export type ExpenseInitial = {
  headId: string;
  donorId: string;
  amount: string;
  expenseDate: string;
  description: string;
  vendor: string;
  cleared: boolean;
  invoiceName: string | null;
  invoiceHref: string | null;
};

const initialState: ActionState = { error: null };

export function ExpenseForm({
  action,
  heads,
  donors,
  initial,
  submitLabel,
  idempotent = false,
}: {
  action: (state: ActionState, formData: FormData) => Promise<ActionState>;
  heads: ExpenseOption[];
  donors: ExpenseOption[];
  initial: ExpenseInitial;
  submitLabel: string;
  idempotent?: boolean;
}) {
  const [state, formAction, pending] = useActionState(action, initialState);
  const [requestId] = useState(() => crypto.randomUUID());
  const blocked = heads.length === 0 || donors.length === 0;

  return (
    <form action={formAction} className="grid gap-5">
      {idempotent ? <input type="hidden" name="clientRequestId" value={requestId} /> : null}
      {state.error ? (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
          {state.error}
        </p>
      ) : null}
      {blocked ? (
        <p role="status" className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-950">
          {heads.length === 0 ? "Add a head before recording an expense. " : null}
          {donors.length === 0 ? "Add a donor pledge before recording an expense." : null}
        </p>
      ) : null}

      <div className="grid gap-5 sm:grid-cols-2">
        <div className="grid gap-2">
          <Label htmlFor="headId">Head</Label>
          <select id="headId" name="headId" required defaultValue={initial.headId} className="field">
            <option value="" disabled>
              Select a head
            </option>
            {heads.map((head) => (
              <option key={head.id} value={head.id}>
                {head.name}
              </option>
            ))}
          </select>
        </div>
        <div className="grid gap-2">
          <Label htmlFor="donorId">Donor</Label>
          <select id="donorId" name="donorId" required defaultValue={initial.donorId} className="field">
            <option value="" disabled>
              Select a donor
            </option>
            {donors.map((donor) => (
              <option key={donor.id} value={donor.id}>
                {donor.name}
              </option>
            ))}
          </select>
          <p className="text-xs text-muted-foreground">This donor&apos;s pledge funds the expense.</p>
        </div>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <AmountField
          id="amount"
          name="amount"
          label="Amount (PKR)"
          defaultValue={initial.amount}
          allowZero={false}
          hint="Rupees, for example 1,50,000 or 2500.50."
        />
        <div className="grid gap-2">
          <Label htmlFor="expenseDate">Date</Label>
          <Input id="expenseDate" name="expenseDate" type="date" required defaultValue={initial.expenseDate} className="h-11" />
        </div>
      </div>

      <div className="grid gap-2">
        <Label htmlFor="description">Description</Label>
        <Textarea
          id="description"
          name="description"
          required
          maxLength={500}
          defaultValue={initial.description}
          placeholder="What was this payment for?"
          className="min-h-24"
        />
      </div>

      <div className="grid gap-2">
        <Label htmlFor="vendor">Vendor</Label>
        <Input id="vendor" name="vendor" defaultValue={initial.vendor} maxLength={160} className="h-11" placeholder="Supplier or contractor" />
      </div>

      <div className="grid gap-2">
        <Label htmlFor="invoice">Invoice</Label>
        <Input id="invoice" name="invoice" type="file" accept="application/pdf,image/jpeg,image/png,image/webp,image/gif" className="h-11" />
        <p className="text-xs text-muted-foreground">PDF or image, up to 8 MB. Leave blank to keep the current file.</p>
        {initial.invoiceName && initial.invoiceHref ? (
          <p className="text-sm">
            Current file:{" "}
            <a className="font-medium text-primary underline-offset-4 hover:underline" href={initial.invoiceHref} target="_blank" rel="noreferrer">
              {initial.invoiceName}
            </a>
          </p>
        ) : null}
      </div>

      <label className="flex items-start gap-3 rounded-lg border border-border bg-secondary/40 px-3 py-3 text-sm">
        <input type="checkbox" name="cleared" defaultChecked={initial.cleared} className="mt-0.5 size-4 accent-primary" />
        <span>
          <span className="font-medium">Invoice cleared (paid)</span>
          <span className="mt-1 block text-muted-foreground">
            Leave unchecked while the invoice is not yet cleared. You can change this later from the expense list.
          </span>
        </span>
      </label>

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" asChild>
          <Link href="/expenses" prefetch={false}>Cancel</Link>
        </Button>
        <Button type="submit" disabled={blocked} loading={pending} loadingText="Saving...">
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
