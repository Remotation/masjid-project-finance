import { cn } from "@/lib/utils";
import { formatPkrFromPaisa, formatPkrShortFromPaisa, LAKH_RUPEES, PAISA_PER_RUPEE } from "@/lib/money";

export function Money({
  paisa,
  withShort = false,
  className,
}: {
  paisa: number;
  withShort?: boolean;
  className?: string;
}) {
  const showShort = withShort && Math.abs(paisa) >= LAKH_RUPEES * PAISA_PER_RUPEE;
  return (
    <span className={cn("tabular-nums", className)}>
      {formatPkrFromPaisa(paisa)}
      {showShort ? (
        <span className="ml-2 text-[0.85em] font-medium text-muted-foreground">
          {formatPkrShortFromPaisa(paisa)}
        </span>
      ) : null}
    </span>
  );
}
