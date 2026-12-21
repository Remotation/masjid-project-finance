import { isIsoDate } from "@/lib/dates";
import { isUuid } from "@/lib/filters";
import { parseRupeesToPaisa } from "@/lib/money";

export type FieldErrors = Record<string, string>;

const INVOICE_EXTENSIONS = new Set(["pdf", "jpg", "jpeg", "png", "webp", "gif"]);
const INVOICE_TYPES = new Set(["application/pdf", "image/jpeg", "image/png", "image/webp", "image/gif"]);
const MAX_INVOICE_BYTES = 8 * 1024 * 1024;

export function invoiceFileError(file: File | null): string | null {
  if (!file || file.size === 0) return null;
  if (file.size > MAX_INVOICE_BYTES) return "Invoice files must be 8 MB or smaller.";
  const type = file.type === "image/jpg" ? "image/jpeg" : file.type;
  if (type && INVOICE_TYPES.has(type)) return null;
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  if (INVOICE_EXTENSIONS.has(ext)) return null;
  return "Upload a PDF or an image (JPEG, PNG, WebP, or GIF).";
}

export function expenseFieldErrors(input: {
  headId: string;
  subheadId?: string;
  donorId: string;
  amount: string;
  expenseDate: string;
  description: string;
  vendor: string;
  file: File | null;
}): FieldErrors {
  const errors: FieldErrors = {};
  if (!isUuid(input.headId)) errors.headId = "Choose a head.";
  if (input.subheadId && !isUuid(input.subheadId)) errors.subheadId = "Choose a subhead, or leave it blank.";
  if (!isUuid(input.donorId)) errors.donorId = "Choose a donor.";
  const amount = parseRupeesToPaisa(input.amount, { allowZero: false });
  if (!amount.ok) errors.amount = amount.error;
  if (!isIsoDate(input.expenseDate)) errors.expenseDate = "Choose a valid date.";
  const description = input.description.trim();
  if (!description) errors.description = "Enter a description.";
  else if (description.length > 500) errors.description = "Description is too long.";
  if (input.vendor.trim().length > 160) errors.vendor = "Vendor is too long.";
  const fileError = invoiceFileError(input.file);
  if (fileError) errors.invoice = fileError;
  return errors;
}

export function moneyFieldError(value: string, allowZero: boolean): string | null {
  const parsed = parseRupeesToPaisa(value, { allowZero });
  return parsed.ok ? null : parsed.error;
}

export function requiredText(value: string, message: string, max = 120): string | null {
  const trimmed = value.trim();
  if (!trimmed) return message;
  if (trimmed.length > max) return "That is too long.";
  return null;
}
