"use client";

import { useState } from "react";
import { SubmitButton } from "@/components/submit-button";
import { Button } from "@/components/ui/button";

export function ConfirmSaveForm({
  action,
  warning,
  children,
  submitLabel,
}: {
  action: (formData: FormData) => void | Promise<void>;
  warning: string;
  children: React.ReactNode;
  submitLabel: string;
}) {
  const [confirming, setConfirming] = useState(false);

  return (
    <form
      action={action}
      className="grid gap-4"
      onSubmit={(event) => {
        if (!confirming) {
          event.preventDefault();
          setConfirming(true);
        }
      }}
    >
      <div className={confirming ? "pointer-events-none grid gap-4 opacity-70" : "grid gap-4"}>{children}</div>
      {confirming ? (
        <div className="grid gap-3 rounded-lg border border-amber-200 bg-amber-50 p-3" role="alert">
          <p className="text-sm text-amber-950">{warning}</p>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" onClick={() => setConfirming(false)}>
              Go back
            </Button>
            <SubmitButton pendingLabel="Saving...">{submitLabel}</SubmitButton>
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
