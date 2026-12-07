/** Shared list paging. Pages are 1-based and never load an unbounded row set. */

export const LIST_PAGE_SIZE = 50;

export function parsePage(value: string | string[] | undefined): number {
  const raw = Array.isArray(value) ? value[0] : value;
  const page = Number(raw);
  if (!Number.isFinite(page) || page < 1) return 1;
  return Math.min(Math.floor(page), 100_000);
}

export function pageCount(total: number, pageSize = LIST_PAGE_SIZE): number {
  if (total <= 0) return 1;
  return Math.ceil(total / pageSize);
}

export function clampPage(page: number, total: number, pageSize = LIST_PAGE_SIZE): number {
  return Math.min(Math.max(1, page), pageCount(total, pageSize));
}

export function pageOffset(page: number, pageSize = LIST_PAGE_SIZE): number {
  return (Math.max(1, page) - 1) * pageSize;
}

export function searchTerm(value: string | string[] | undefined): string {
  const raw = (Array.isArray(value) ? value[0] : value) ?? "";
  return raw.trim().slice(0, 80);
}

/** LIKE pattern with `\`, `%`, and `_` escaped. Use with `ESCAPE '\'`. */
export function likePattern(term: string): string {
  return `%${term.replace(/[\\%_]/g, "\\$&")}%`;
}

export function sortDir(value: string | string[] | undefined): "asc" | "desc" {
  const raw = Array.isArray(value) ? value[0] : value;
  return raw === "asc" ? "asc" : "desc";
}
