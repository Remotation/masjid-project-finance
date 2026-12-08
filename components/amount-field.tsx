"use client";

import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatPkrFromPaisa, formatPkrShortFromPaisa, parseRupeesToPaisa } from "@/lib/money";

export function AmountField({
  id,
  name,
  label,
  defaultValue = "",
  value: controlledValue,
  onValueChange,
  allowZero = true,
  hint,
}: {
  id: string;
  name: string;
  label: string;
  defaultValue?: string;
  value?: string;
  onValueChange?: (value: string) => void;
  allowZero?: boolean;
  hint?: string;
}) {
  const [uncontrolled, setUncontrolled] = useState(defaultValue);
  const value = controlledValue ?? uncontrolled;
  const setValue = (next: string) => {
    onValueChange?.(next);
    if (controlledValue === undefined) setUncontrolled(next);
  };
  const parsed = value.trim() ? parseRupeesToPaisa(value, { allowZero }) : null;
  const short =
    parsed?.ok && formatPkrShortFromPaisa(parsed.paisa) !== formatPkrFromPaisa(parsed.paisa)
      ? formatPkrShortFromPaisa(parsed.paisa)
      : null;

  return (
    <div className="grid gap-2">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        name={name}
        inputMode="decimal"
        autoComplete="off"
        value={value}
        onChange={(event) => setValue(event.target.value)}
        className="h-11"
        placeholder="0"
      />
      {parsed?.ok ? (
        <p className="text-xs text-muted-foreground tabular-nums">
          {formatPkrFromPaisa(parsed.paisa)}
          {short ? ` · ${short}` : ""}
        </p>
      ) : parsed && !parsed.ok ? (
        <p className="text-xs text-red-700">{parsed.error}</p>
      ) : hint ? (
        <p className="text-xs text-muted-foreground">{hint}</p>
      ) : null}
    </div>
  );
}
