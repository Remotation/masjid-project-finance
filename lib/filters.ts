export type ExpenseFilters = {
  headId?: string;
  subheadId?: string;
  donorId?: string;
  cleared?: "cleared" | "uncleared";
  from?: string;
  to?: string;
};

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isUuid(value: string): boolean {
  return UUID.test(value);
}

function one(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? "";
  return value ?? "";
}

export function parseExpenseFilters(
  searchParams: Record<string, string | string[] | undefined>
): ExpenseFilters {
  const filters: ExpenseFilters = {};
  const headId = one(searchParams.head);
  const subheadId = one(searchParams.subhead);
  const donorId = one(searchParams.donor);
  const cleared = one(searchParams.cleared);
  const from = one(searchParams.from);
  const to = one(searchParams.to);

  if (isUuid(headId)) filters.headId = headId;
  if (isUuid(subheadId)) filters.subheadId = subheadId;
  if (isUuid(donorId)) filters.donorId = donorId;
  if (cleared === "cleared" || cleared === "uncleared") filters.cleared = cleared;
  if (/^\d{4}-\d{2}-\d{2}$/.test(from)) filters.from = from;
  if (/^\d{4}-\d{2}-\d{2}$/.test(to)) filters.to = to;
  return filters;
}

export function filtersToQuery(filters: ExpenseFilters): string {
  const params = new URLSearchParams();
  if (filters.headId) params.set("head", filters.headId);
  if (filters.subheadId) params.set("subhead", filters.subheadId);
  if (filters.donorId) params.set("donor", filters.donorId);
  if (filters.cleared) params.set("cleared", filters.cleared);
  if (filters.from) params.set("from", filters.from);
  if (filters.to) params.set("to", filters.to);
  return params.toString();
}
