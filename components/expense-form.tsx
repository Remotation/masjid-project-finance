"use client";

import Link from "next/link";
import { startTransition, useActionState, useRef, useState } from "react";
import { AmountField } from "@/components/amount-field";
import { InlineError } from "@/components/manual-form";
import { RecordPicker } from "@/components/record-picker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { ActionState } from "@/lib/actions";
import { expenseFieldErrors, type FieldErrors } from "@/lib/form-checks";

export type ExpenseOption = { id: string; name: string };

export type ExpenseInitial = {
  headId: string;
  subheadId: string;
  donorId: string;
  donorName?: string;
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
  subheads,
  initial,
  submitLabel,
  idempotent = false,
}: {
  action: (state: ActionState, formData: FormData) => Promise<ActionState>;
  heads: ExpenseOption[];
  subheads: ExpenseOption[];
  initial: ExpenseInitial;
  submitLabel: string;
  idempotent?: boolean;
}) {
  const [state, dispatch, pending] = useActionState(action, initialState);
  const [requestId] = useState(() => crypto.randomUUID());
  const [errors, setErrors] = useState<FieldErrors>({});
  const [headId, setHeadId] = useState(initial.headId);
  const [subheadId, setSubheadId] = useState(initial.subheadId);
  const [amount, setAmount] = useState(initial.amount);
  const [expenseDate, setExpenseDate] = useState(initial.expenseDate);
  const [description, setDescription] = useState(initial.description);
  const [vendor, setVendor] = useState(initial.vendor);
  const [cleared, setCleared] = useState(initial.cleared);
  const [donorId, setDonorId] = useState(initial.donorId);
  const [donorName, setDonorName] = useState(initial.donorName ?? "");
  const fileRef = useRef<File | null>(null);
  const [fileLabel, setFileLabel] = useState<string | null>(null);
  const blocked = heads.length === 0;

  return (
    <form
      className="grid gap-5"
      onSubmit={(event) => {
        event.preventDefault();
        const formData = new FormData(event.currentTarget);
        const picked = formData.get("invoice");
        const file = picked instanceof File && picked.size > 0 ? picked : fileRef.current;
        if (file && (!(picked instanceof File) || picked.size === 0)) formData.set("invoice", file);
        const found = expenseFieldErrors({
          headId: String(formData.get("headId") ?? ""),
          subheadId: String(formData.get("subheadId") ?? ""),
          donorId: String(formData.get("donorId") ?? ""),
          amount: String(formData.get("amount") ?? ""),
          expenseDate: String(formData.get("expenseDate") ?? ""),
          description: String(formData.get("description") ?? ""),
          vendor: String(formData.get("vendor") ?? ""),
          file,
        });
        if (Object.keys(found).length > 0) {
          setErrors(found);
          return;
        }
        setErrors({});
        startTransition(() => {
          dispatch(formData);
        });
      }}
    >
      {idempotent ? <input type="hidden" name="clientRequestId" value={requestId} /> : null}
      {state.error ? (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
          {state.error}
        </p>
      ) : null}
      {blocked ? (
        <p role="status" className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-950">
          Add a head before recording an expense.
        </p>
      ) : null}

      <div className="grid gap-5 sm:grid-cols-2">
        <div className="grid gap-2">
          <Label htmlFor="headId">Head</Label>
          <select
            id="headId"
            name="headId"
            value={headId}
            onChange={(event) => setHeadId(event.target.value)}
            className="field"
            aria-invalid={errors.headId ? true : undefined}
          >
            <option value="">Select a head</option>
            {heads.map((head) => (
              <option key={head.id} value={head.id}>
                {head.name}
              </option>
            ))}
          </select>
          <InlineError message={errors.headId} />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="subheadId">Subhead</Label>
          <select
            id="subheadId"
            name="subheadId"
            value={subheadId}
            onChange={(event) => setSubheadId(event.target.value)}
            className="field"
            aria-invalid={errors.subheadId ? true : undefined}
          >
            <option value="">No subhead</option>
            {subheads.map((subhead) => (
              <option key={subhead.id} value={subhead.id}>
                {subhead.name}
              </option>
            ))}
          </select>
          <p className="text-xs text-muted-foreground">Optional. The type of work, such as Paint or Plumbing.</p>
          <InlineError message={errors.subheadId} />
        </div>
        <div className="grid gap-2 sm:col-span-2">
          <RecordPicker
            name="donorId"
            kind="donors"
            label="Donor"
            initialId={donorId}
            initialName={donorName}
            onSelect={(id, name) => {
              setDonorId(id);
              setDonorName(name);
            }}
          />
          <p className="text-xs text-muted-foreground">This donor&apos;s pledge funds the expense.</p>
          <InlineError message={errors.donorId} />
        </div>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div className="grid gap-2">
          <AmountField
            id="amount"
            name="amount"
            label="Amount (PKR)"
            value={amount}
            onValueChange={setAmount}
            allowZero={false}
            hint="Rupees, for example 1,50,000 or 2500.50."
          />
          <InlineError message={errors.amount} />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="expenseDate">Date</Label>
          <Input
            id="expenseDate"
            name="expenseDate"
            type="date"
            value={expenseDate}
            onChange={(event) => setExpenseDate(event.target.value)}
            className="h-11"
            aria-invalid={errors.expenseDate ? true : undefined}
          />
          <InlineError message={errors.expenseDate} />
        </div>
      </div>

      <div className="grid gap-2">
        <Label htmlFor="description">Description</Label>
        <Textarea
          id="description"
          name="description"
          maxLength={500}
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          placeholder="What was this payment for?"
          className="min-h-24"
          aria-invalid={errors.description ? true : undefined}
        />
        <InlineError message={errors.description} />
      </div>

      <div className="grid gap-2">
        <Label htmlFor="vendor">Vendor</Label>
        <Input
          id="vendor"
          name="vendor"
          value={vendor}
          onChange={(event) => setVendor(event.target.value)}
          maxLength={160}
          className="h-11"
          placeholder="Supplier or contractor"
          aria-invalid={errors.vendor ? true : undefined}
        />
        <InlineError message={errors.vendor} />
      </div>

      <div className="grid gap-2">
        <Label htmlFor="invoice">Invoice</Label>
        <Input
          id="invoice"
          name="invoice"
          type="file"
          accept="application/pdf,image/jpeg,image/png,image/webp,image/gif"
          className="h-11"
          onChange={(event) => {
            const next = event.target.files?.[0] ?? null;
            fileRef.current = next;
            setFileLabel(next ? next.name : null);
          }}
        />
        <p className="text-xs text-muted-foreground">PDF or image, up to 8 MB. Leave blank to keep the current file.</p>
        {fileLabel ? (
          <p className="text-sm">
            Selected file: <span className="font-medium">{fileLabel}</span>. It stays attached if saving fails, even if this box looks empty.
          </p>
        ) : null}
        {initial.invoiceName && initial.invoiceHref ? (
          <p className="text-sm">
            Current file:{" "}
            <a className="font-medium text-primary underline-offset-4 hover:underline" href={initial.invoiceHref} target="_blank" rel="noreferrer">
              {initial.invoiceName}
            </a>
          </p>
        ) : null}
        <InlineError message={errors.invoice} />
      </div>

      <label className="flex items-start gap-3 rounded-lg border border-border bg-secondary/40 px-3 py-3 text-sm">
        <input
          type="checkbox"
          name="cleared"
          checked={cleared}
          onChange={(event) => setCleared(event.target.checked)}
          className="mt-0.5 size-4 accent-primary"
        />
        <span>
          <span className="font-medium">Invoice cleared (paid)</span>
          <span className="mt-1 block text-muted-foreground">
            Leave unchecked while the invoice is not yet cleared. You can change this later from the expense list.
          </span>
        </span>
      </label>

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" asChild>
          <Link href="/expenses" prefetch={false}>
            Cancel
          </Link>
        </Button>
        <Button type="submit" disabled={blocked || pending} loading={pending} loadingText="Saving...">
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
