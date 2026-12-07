"use client";

import { cn } from "@/lib/utils";
import { formatPkrFromPaisa } from "@/lib/money";

/**
 * Budget meter adapted from Dubbl's components/dashboard/budget-progress-bar.tsx.
 * Amounts are paisa. The bar turns amber near the limit and red when spent
 * passes the assigned budget.
 */
interface BudgetProgressBarProps {
  budgeted: number;
  actual: number;
  label: string;
  compact?: boolean;
}

export function BudgetProgressBar({ budgeted, actual, label, compact = false }: BudgetProgressBarProps) {
  const over = actual > budgeted;
  const pct = budgeted > 0 ? Math.round((actual / budgeted) * 100) : actual > 0 ? 100 : 0;

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-end gap-3 text-sm">
        <span className={cn("tabular-nums text-xs", over ? "font-semibold text-red-700" : "text-muted-foreground")}>
          {pct}%
        </span>
      </div>
      <div
        className="h-2 w-full overflow-hidden rounded-full bg-muted"
        role="meter"
        aria-label={`${label} budget use`}
        aria-valuemin={0}
        aria-valuemax={Math.max(budgeted, actual, 1)}
        aria-valuenow={actual}
      >
        <div
          className={cn(
            "h-full rounded-full transition-all",
            over ? "bg-red-600" : pct > 80 ? "bg-amber-500" : "bg-primary"
          )}
          style={{ width: `${Math.min(pct, 100)}%` }}
        />
      </div>
      {compact ? null : (
        <div className="flex justify-between gap-3 text-xs text-muted-foreground tabular-nums">
          <span>Spent {formatPkrFromPaisa(actual)}</span>
          <span>Budget {formatPkrFromPaisa(budgeted)}</span>
        </div>
      )}
      {over && !compact ? <p className="text-xs font-medium text-red-700">Over budget</p> : null}
    </div>
  );
}
