export const IMPORT_ENTITIES = ["heads", "subheads", "donors", "expenses", "users"] as const;
export type ImportEntityName = (typeof IMPORT_ENTITIES)[number];

export function isImportEntity(value: string): value is ImportEntityName {
  return (IMPORT_ENTITIES as readonly string[]).includes(value);
}

export function templateFor(entity: ImportEntityName): { headers: string[]; example: string[] } {
  if (entity === "heads") {
    return {
      headers: ["name", "budget_rs", "notes"],
      example: ["Masjid", "20000000", ""],
    };
  }
  if (entity === "subheads") {
    return {
      headers: ["name"],
      example: ["Paint"],
    };
  }
  if (entity === "donors") {
    return {
      headers: ["name", "type", "phone", "email", "notes", "pledged_rs"],
      example: ["Example Donor", "Asmaullah donor", "03001234567", "", "", "500000"],
    };
  }
  if (entity === "expenses") {
    return {
      headers: ["date", "head", "subhead", "donor", "description", "vendor", "amount_rs", "cleared"],
      example: ["2026-12-07", "Masjid", "Cement", "Example Donor", "Cement bags", "Vendor Co", "150000", "no"],
    };
  }
  return {
    headers: ["name", "username", "email", "role", "active", "password"],
    example: ["Data Entry", "entry", "", "user", "yes", "change-me-please"],
  };
}

export function entityPath(entity: ImportEntityName): string {
  if (entity === "heads") return "/heads";
  if (entity === "subheads") return "/subheads";
  if (entity === "donors") return "/donors";
  if (entity === "expenses") return "/expenses";
  return "/users";
}

export function entityTitle(entity: ImportEntityName): string {
  if (entity === "heads") return "Heads";
  if (entity === "subheads") return "Subheads";
  if (entity === "donors") return "Donors";
  if (entity === "expenses") return "Expenses";
  return "Users";
}
