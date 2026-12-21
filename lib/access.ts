/**
 * Committee roles.
 * `donor` is reserved for a later portal: a donor login sees only their own
 * pledge. It is stored now so that portal does not need a schema change.
 */
export const ROLES = ["admin", "user", "donor"] as const;
export type AppRole = (typeof ROLES)[number];

export const ASSIGNABLE_ROLES = ["admin", "user"] as const;

export function isAppRole(value: string): value is AppRole {
  return (ROLES as readonly string[]).includes(value);
}

export function isAdmin(role: AppRole): boolean {
  return role === "admin";
}

/** Heads, budgets, donors, pledges, and user management. */
export function canManageBooks(role: AppRole): boolean {
  return role === "admin";
}

/** Add, edit, and import expenses, including invoices. */
export function canEnterExpenses(role: AppRole): boolean {
  return role === "admin" || role === "user";
}

/**
 * Head-wise and donor-wise reports. Read-only.
 * Data-entry users already see heads, donors, and expenses, so they see the
 * same figures here. The reserved donor login does not.
 */
export function canViewReports(role: AppRole): boolean {
  return role === "admin" || role === "user";
}

export type ImportEntity = "heads" | "subheads" | "donors" | "expenses" | "users";

export function canImport(role: AppRole, entity: ImportEntity): boolean {
  if (entity === "expenses") return canEnterExpenses(role);
  return canManageBooks(role);
}

export function canExport(role: AppRole, entity: ImportEntity): boolean {
  if (entity === "users" || entity === "subheads") return canManageBooks(role);
  return canEnterExpenses(role);
}

export function roleLabel(role: AppRole): string {
  if (role === "admin") return "Admin";
  if (role === "donor") return "Donor";
  return "Data entry";
}
