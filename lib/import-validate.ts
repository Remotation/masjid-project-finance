import type { AppRole } from "@/lib/access";
import { isIsoDate } from "@/lib/dates";
import { parseRupeesToPaisa } from "@/lib/money";
import { validateNewPassword } from "@/lib/passwords";
import { normalizeUsername, usernameError } from "@/lib/usernames";

export type Named = { id: string; name: string };
export type KnownUser = {
  id: string;
  username: string;
  role: AppRole;
  active: boolean;
};

export type ImportContext = {
  heads: Named[];
  subheads: Named[];
  donors: Named[];
  types: Named[];
  users: KnownUser[];
  actorId: string;
};

export type ImportPreviewRow = {
  row: number;
  status: "ok" | "error";
  action: "create" | "update";
  summary: string;
  message: string;
  change: ImportChange | null;
};

export type ImportChange =
  | { entity: "heads"; action: "create"; name: string; budgetPaisa: number; notes: string | null }
  | { entity: "heads"; action: "update"; id: string; name: string; budgetPaisa: number; notes: string | null }
  | { entity: "subheads"; action: "create"; name: string }
  | { entity: "subheads"; action: "update"; id: string; name: string }
  | {
      entity: "donors";
      action: "create";
      name: string;
      typeId: string;
      typeName: string;
      phone: string | null;
      email: string | null;
      notes: string | null;
      pledgedPaisa: number;
    }
  | {
      entity: "donors";
      action: "update";
      id: string;
      name: string;
      typeId: string;
      typeName: string;
      phone: string | null;
      email: string | null;
      notes: string | null;
      pledgedPaisa: number;
    }
  | {
      entity: "expenses";
      action: "create";
      headId: string;
      subheadId: string | null;
      donorId: string;
      headName: string;
      subheadName: string | null;
      donorName: string;
      expenseDate: string;
      description: string;
      vendor: string | null;
      amountPaisa: number;
      cleared: boolean;
    }
  | {
      entity: "users";
      action: "create";
      name: string;
      username: string;
      email: string | null;
      role: "admin" | "user";
      active: boolean;
      password: string;
    }
  | {
      entity: "users";
      action: "update";
      id: string;
      name: string;
      username: string;
      email: string | null;
      role: "admin" | "user";
      active: boolean;
      password: string | null;
    };

function field(record: Record<string, string>, ...keys: string[]): string {
  for (const key of keys) {
    const value = record[key];
    if (value != null && value.trim() !== "") return value.trim();
  }
  return "";
}

function optional(value: string): string | null {
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function findByName(rows: Named[], name: string): Named[] {
  const needle = name.trim().toLowerCase();
  return rows.filter((row) => row.name.trim().toLowerCase() === needle);
}

function parseDay(value: string): string | null {
  if (isIsoDate(value)) return value;
  const match = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(value.trim());
  if (!match) return null;
  const day = match[1].padStart(2, "0");
  const month = match[2].padStart(2, "0");
  const iso = `${match[3]}-${month}-${day}`;
  return isIsoDate(iso) ? iso : null;
}

function parseCleared(value: string): boolean | null {
  const token = value.trim().toLowerCase();
  if (["yes", "true", "1", "cleared", "paid", "y"].includes(token)) return true;
  if (["no", "false", "0", "not cleared", "unpaid", "uncleared", "n", ""].includes(token)) return false;
  return null;
}

function parseActive(value: string): boolean | null {
  const token = value.trim().toLowerCase();
  if (["yes", "true", "1", "active", "y"].includes(token)) return true;
  if (["no", "false", "0", "inactive", "n"].includes(token)) return false;
  return null;
}

function parseRole(value: string): "admin" | "user" | null {
  const token = value.trim().toLowerCase();
  if (token === "admin") return "admin";
  if (token === "user" || token === "normal" || token === "normal user" || token === "data entry") return "user";
  return null;
}

function emailOrError(value: string): { email: string | null } | { error: string } {
  const trimmed = value.trim();
  if (!trimmed) return { email: null };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) return { error: "Email is not valid. Leave it blank if there is none." };
  return { email: trimmed.toLowerCase() };
}

function errorRow(row: number, summary: string, message: string): ImportPreviewRow {
  return { row, status: "error", action: "create", summary, message, change: null };
}

function activeAdminCount(users: KnownUser[], exceptId?: string): number {
  return users.filter((user) => user.role === "admin" && user.active && user.id !== exceptId).length;
}

export function validateRecords(
  entity: "heads" | "subheads" | "donors" | "expenses" | "users",
  records: Record<string, string>[],
  context: ImportContext
): ImportPreviewRow[] {
  const heads = context.heads.map((row) => ({ ...row }));
  const subheads = context.subheads.map((row) => ({ ...row }));
  const donors = context.donors.map((row) => ({ ...row }));
  const users = context.users.map((row) => ({ ...row }));
  return records.map((record, index) => {
    const row = index + 2;
    if (entity === "heads") return validateHead(row, record, heads);
    if (entity === "subheads") return validateSubhead(row, record, subheads);
    if (entity === "donors") return validateDonor(row, record, donors, context.types);
    if (entity === "expenses") return validateExpense(row, record, heads, subheads, donors);
    return validateUser(row, record, users, context.actorId);
  });
}

function validateSubhead(row: number, record: Record<string, string>, subheads: Named[]): ImportPreviewRow {
  const name = field(record, "name");
  const summary = name || `Row ${row}`;
  if (!name || name.length > 120) return errorRow(row, summary, "Enter a subhead name of at most 120 characters.");
  const matches = findByName(subheads, name);
  if (matches.length > 1) return errorRow(row, name, "More than one subhead already uses this name.");
  if (matches.length === 1) {
    matches[0].name = name;
    return {
      row,
      status: "ok",
      action: "update",
      summary: name,
      message: "Updates the existing subhead name.",
      change: { entity: "subheads", action: "update", id: matches[0].id, name },
    };
  }
  subheads.push({ id: `new-subhead-${row}`, name });
  return {
    row,
    status: "ok",
    action: "create",
    summary: name,
    message: "Creates a new subhead.",
    change: { entity: "subheads", action: "create", name },
  };
}

function validateHead(row: number, record: Record<string, string>, heads: Named[]): ImportPreviewRow {
  const name = field(record, "name");
  const summary = name || `Row ${row}`;
  if (!name || name.length > 120) return errorRow(row, summary, "Enter a head name of at most 120 characters.");
  const amount = parseRupeesToPaisa(field(record, "budget_rs", "budget"), { allowZero: true });
  if (!amount.ok) return errorRow(row, name, amount.error);
  const notes = optional(field(record, "notes"));
  if (notes && notes.length > 1000) return errorRow(row, name, "Notes are too long.");
  const matches = findByName(heads, name);
  if (matches.length > 1) return errorRow(row, name, "More than one head already uses this name.");
  if (matches.length === 1) {
    matches[0].name = name;
    return {
      row,
      status: "ok",
      action: "update",
      summary: name,
      message: "Updates the existing head budget.",
      change: { entity: "heads", action: "update", id: matches[0].id, name, budgetPaisa: amount.paisa, notes },
    };
  }
  const created = { id: `new-head-${row}`, name };
  heads.push(created);
  return {
    row,
    status: "ok",
    action: "create",
    summary: name,
    message: "Creates a new head.",
    change: { entity: "heads", action: "create", name, budgetPaisa: amount.paisa, notes },
  };
}

function validateDonor(
  row: number,
  record: Record<string, string>,
  donors: Named[],
  types: Named[]
): ImportPreviewRow {
  const name = field(record, "name");
  const summary = name || `Row ${row}`;
  if (!name || name.length > 120) return errorRow(row, summary, "Enter a donor name of at most 120 characters.");
  const typeName = field(record, "type", "donor_type");
  const type = types.find((entry) => entry.name === typeName);
  if (!type) {
    const known = types.map((entry) => `"${entry.name}"`).join(" or ");
    return errorRow(row, name, `Donor type must match exactly: ${known}.`);
  }
  const amount = parseRupeesToPaisa(field(record, "pledged_rs", "pledged", "pledge"), { allowZero: true });
  if (!amount.ok) return errorRow(row, name, amount.error);
  const email = emailOrError(field(record, "email"));
  if ("error" in email) return errorRow(row, name, email.error);
  const phone = optional(field(record, "phone"));
  if (phone && phone.length > 40) return errorRow(row, name, "Phone is too long.");
  const notes = optional(field(record, "notes"));
  if (notes && notes.length > 1000) return errorRow(row, name, "Notes are too long.");
  const matches = findByName(donors, name);
  if (matches.length > 1) return errorRow(row, name, "More than one donor already uses this name.");
  const shared = {
    name,
    typeId: type.id,
    typeName: type.name,
    phone,
    email: email.email,
    notes,
    pledgedPaisa: amount.paisa,
  };
  if (matches.length === 1) {
    return {
      row,
      status: "ok",
      action: "update",
      summary: `${name} · ${type.name}`,
      message: "Updates the existing donor.",
      change: { entity: "donors", action: "update", id: matches[0].id, ...shared },
    };
  }
  donors.push({ id: `new-donor-${row}`, name });
  return {
    row,
    status: "ok",
    action: "create",
    summary: `${name} · ${type.name}`,
    message: "Creates a new donor.",
    change: { entity: "donors", action: "create", ...shared },
  };
}

function validateExpense(
  row: number,
  record: Record<string, string>,
  heads: Named[],
  subheads: Named[],
  donors: Named[]
): ImportPreviewRow {
  const description = field(record, "description");
  const summary = description || `Row ${row}`;
  const headName = field(record, "head");
  const subheadName = field(record, "subhead");
  const donorName = field(record, "donor");
  const headsMatched = findByName(heads, headName);
  if (!headName || headsMatched.length === 0) return errorRow(row, summary, `No head is named "${headName || "(blank)"}".`);
  if (headsMatched.length > 1) return errorRow(row, summary, `More than one head is named "${headName}".`);
  const subheadsMatched = subheadName ? findByName(subheads, subheadName) : [];
  if (subheadName && subheadsMatched.length === 0) {
    return errorRow(row, summary, `No subhead is named "${subheadName}".`);
  }
  if (subheadsMatched.length > 1) return errorRow(row, summary, `More than one subhead is named "${subheadName}".`);
  const donorsMatched = findByName(donors, donorName);
  if (!donorName || donorsMatched.length === 0) return errorRow(row, summary, `No donor is named "${donorName || "(blank)"}".`);
  if (donorsMatched.length > 1) return errorRow(row, summary, `More than one donor is named "${donorName}".`);
  const expenseDate = parseDay(field(record, "date", "expense_date"));
  if (!expenseDate) return errorRow(row, summary, "Date must be YYYY-MM-DD or DD/MM/YYYY.");
  if (!description || description.length > 500) return errorRow(row, summary, "Enter a description of at most 500 characters.");
  const vendor = optional(field(record, "vendor"));
  if (vendor && vendor.length > 160) return errorRow(row, summary, "Vendor is too long.");
  const amount = parseRupeesToPaisa(field(record, "amount_rs", "amount"), { allowZero: false });
  if (!amount.ok) return errorRow(row, summary, amount.error);
  const cleared = parseCleared(field(record, "cleared", "invoice_cleared"));
  if (cleared == null) return errorRow(row, summary, 'Cleared must be "yes" or "no".');
  return {
    row,
    status: "ok",
    action: "create",
    summary: `${description} · ${headName}${subheadsMatched[0] ? ` · ${subheadsMatched[0].name}` : ""} · ${donorName}`,
    message: "Creates an expense. Invoice files are not imported from the spreadsheet.",
    change: {
      entity: "expenses",
      action: "create",
      headId: headsMatched[0].id,
      subheadId: subheadsMatched[0]?.id ?? null,
      donorId: donorsMatched[0].id,
      headName: headsMatched[0].name,
      subheadName: subheadsMatched[0]?.name ?? null,
      donorName: donorsMatched[0].name,
      expenseDate,
      description,
      vendor,
      amountPaisa: amount.paisa,
      cleared,
    },
  };
}

function validateUser(
  row: number,
  record: Record<string, string>,
  users: KnownUser[],
  actorId: string
): ImportPreviewRow {
  const name = field(record, "name");
  const username = normalizeUsername(field(record, "username"));
  const summary = username || name || `Row ${row}`;
  if (!name || name.length > 120) return errorRow(row, summary, "Enter a name of at most 120 characters.");
  const nameError = usernameError(username);
  if (nameError) return errorRow(row, summary, nameError);
  const email = emailOrError(field(record, "email"));
  if ("error" in email) return errorRow(row, summary, email.error);
  const role = parseRole(field(record, "role"));
  if (!role) return errorRow(row, summary, 'Role must be "admin" or "user". Donor logins are not open yet.');
  const active = parseActive(field(record, "active") || "yes");
  if (active == null) return errorRow(row, summary, 'Active must be "yes" or "no".');
  const password = field(record, "password");
  const matches = users.filter((user) => user.username === username);
  if (matches.length > 1) return errorRow(row, summary, "More than one account already uses this username.");
  if (matches.length === 0) {
    const passwordProblem = validateNewPassword(password);
    if (passwordProblem) return errorRow(row, summary, passwordProblem);
    if (role !== "admin" || !active) {
      if (activeAdminCount(users) === 0) return errorRow(row, summary, "This would leave the committee with no active admin.");
    }
    users.push({ id: `new-user-${row}`, username, role, active });
    return {
      row,
      status: "ok",
      action: "create",
      summary: `${username} · ${role}`,
      message: "Creates a new account.",
      change: { entity: "users", action: "create", name, username, email: email.email, role, active, password },
    };
  }
  const existing = matches[0];
  if (password) {
    const passwordProblem = validateNewPassword(password);
    if (passwordProblem) return errorRow(row, summary, passwordProblem);
  }
  const remainingAdmins = activeAdminCount(
    users.map((user) => (user.id === existing.id ? { ...user, role, active } : user))
  );
  if (remainingAdmins === 0) {
    return errorRow(row, summary, "This would leave the committee with no active admin.");
  }
  if (existing.id === actorId && (!active || role !== "admin")) {
    return errorRow(row, summary, "You cannot remove your own admin access from an import.");
  }
  existing.role = role;
  existing.active = active;
  return {
    row,
    status: "ok",
    action: "update",
    summary: `${username} · ${role}`,
    message: password ? "Updates the account and password." : "Updates the account. Password is left unchanged.",
    change: {
      entity: "users",
      action: "update",
      id: existing.id,
      name,
      username,
      email: email.email,
      role,
      active,
      password: password || null,
    },
  };
}
