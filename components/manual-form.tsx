"use client";

import { startTransition, useActionState, useState } from "react";
import type { ActionState } from "@/lib/actions";
import type { FieldErrors } from "@/lib/form-checks";

/**
 * Submits with useActionState but cancels the browser's form reset, so a
 * validation error leaves every typed value in place. The form resets only
 * when the server action redirects after a successful save.
 */
export function ManualForm({
  action,
  validate,
  className,
  children,
}: {
  action: (prev: ActionState, formData: FormData) => Promise<ActionState>;
  validate?: (formData: FormData) => FieldErrors;
  className?: string;
  children: (pending: boolean, errors: FieldErrors) => React.ReactNode;
}) {
  const [state, dispatch, pending] = useActionState(action, { error: null });
  const [errors, setErrors] = useState<FieldErrors>({});

  return (
    <form
      className={className}
      onSubmit={(event) => {
        event.preventDefault();
        const formData = new FormData(event.currentTarget);
        const found = validate?.(formData) ?? {};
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
      {state.error ? (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
          {state.error}
        </p>
      ) : null}
      {children(pending, errors)}
    </form>
  );
}

export function InlineError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p role="alert" className="text-xs text-red-700">
      {message}
    </p>
  );
}
