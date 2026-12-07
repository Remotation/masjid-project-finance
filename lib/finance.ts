/** Budget and pledge arithmetic shared by the dashboard, lists, and tests. */

export function budgetPosition(budgetPaisa: number, spentPaisa: number) {
  return {
    remainingPaisa: budgetPaisa - spentPaisa,
    over: spentPaisa > budgetPaisa,
  };
}

export function pledgePosition(pledgedPaisa: number, usedPaisa: number) {
  return {
    remainingPaisa: pledgedPaisa - usedPaisa,
    over: usedPaisa > pledgedPaisa,
  };
}

export function asMoney(value: unknown): number {
  if (typeof value === "bigint") return Number(value);
  if (typeof value === "number") return value;
  if (typeof value === "string" && value.trim() !== "") return Number(value);
  return 0;
}
