"use client";

import { startTransition, useActionState, useState } from "react";
import { InlineError } from "@/components/manual-form";
import { Button } from "@/components/ui/button";
import type { ActionState } from "@/lib/actions";
import type { FieldErrors } from "@/lib/form-checks";

export function ConfirmSaveForm({
  action,
  validate,
  warning,
  children,
  submitLabel,
}: {
  action: (prev: ActionState, formData: FormData) => Promise<ActionState>;
  validate?: (formData: FormData) => FieldErrors;
  warning: string;
  children: React.ReactNode;
  submitLabel: string;
}) {
  const [state, dispatch, pending] = useActionState(action, { error: null });
  const [confirming, setConfirming] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const firstError = Object.values(errors)[0];

  return (
    <form
      className="grid gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        const formData = new FormData(event.currentTarget);
        if (!confirming) {
          const found = validate?.(formData) ?? {};
          if (Object.keys(found).length > 0) {
            setErrors(found);
            return;
          }
          setErrors({});
          setConfirming(true);
          return;
        }
        startTransition(() => {
          dispatch(formData);
        });
      }}
    >
      {state.error ? (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
          {state.error}
        </p>
      ) : null}
      <InlineError message={firstError} />
      <div className={confirming ? "grid gap-4 opacity-70" : "grid gap-4"}>{children}</div>
      {confirming ? (
        <div className="grid gap-3 rounded-lg border border-amber-200 bg-amber-50 p-3" role="alert">
          <p className="text-sm text-amber-950">{warning}</p>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" onClick={() => setConfirming(false)}>
              Go back
            </Button>
            <Button type="submit" disabled={pending} loading={pending} loadingText="Saving...">
              {submitLabel}
            </Button>
          </div>
        </div>
      ) : (
        <div>
          <Button type="submit">Continue</Button>
        </div>
      )}
    </form>
  );
}
