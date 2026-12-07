/**
 * Integer money helpers derived from Dubbl (Apache-2.0, lib/money.ts).
 *
 * Dubbl stores amounts as integer minor units and formats them per ISO currency.
 * These books are Pakistani rupees only: 1 rupee = 100 paisa. Display uses
 * lakh/crore grouping (Rs 2,00,00,000) plus a short form (2 Cr).
 */

export const PAISA_PER_RUPEE = 100;
/** 1,00,000 rupees */
export const LAKH_RUPEES = 1_00_000;
/** 1,00,00,000 rupees */
export const CRORE_RUPEES = 1_00_00_000;

const MAX_PAISA = 10_000_000_000_000; // 1,000 crore rupees

/** Convert integer paisa to a fixed decimal string (1250 → "12.50"). */
export function centsToDecimal(cents: number, decimals = 2): string {
  return (cents / Math.pow(10, decimals)).toFixed(decimals);
}

/** Convert a decimal string or number to integer paisa ("12.50" → 1250). */
export function decimalToCents(value: string | number, decimals = 2): number {
  const num = typeof value === "string" ? parseFloat(value) : value;
  if (Number.isNaN(num)) return 0;
  return Math.round(num * Math.pow(10, decimals));
}

/** Sum minor-unit amounts without floating point drift. */
export function sumCents(values: number[]): number {
  return values.reduce((total, value) => total + value, 0);
}

/** Parse a loosely typed money string to paisa (strips symbols and commas). */
export function parseMoney(input: string): number {
  const cleaned = input.replace(/[^0-9.-]/g, "");
  return decimalToCents(cleaned);
}

export function paisaToRupees(paisa: number): number {
  return paisa / PAISA_PER_RUPEE;
}

/** Value for an amount input. Whole rupees stay whole; paisa keeps 2 digits. */
export function paisaToInput(paisa: number): string {
  const abs = Math.abs(Math.round(paisa));
  const rupees = Math.floor(abs / 100);
  const rem = abs % 100;
  const body = rem === 0 ? String(rupees) : `${rupees}.${String(rem).padStart(2, "0")}`;
  return paisa < 0 ? `-${body}` : body;
}

/** Group digits the Pakistani way: last 3, then pairs. */
export function groupLakhCrore(integerDigits: string): string {
  const digits = integerDigits.replace(/^0+(?=\d)/, "") || "0";
  if (digits.length <= 3) return digits;
  const tail = digits.slice(-3);
  const head = digits.slice(0, -3);
  const groupedHead = head.replace(/\B(?=(\d{2})+(?!\d))/g, ",");
  return `${groupedHead},${tail}`;
}

/** Rs 2,00,00,000 — paisa shown only when the amount is not a whole rupee. */
export function formatPkrFromPaisa(paisa: number): string {
  const sign = paisa < 0 ? "-" : "";
  const abs = Math.abs(Math.round(paisa));
  const rupees = Math.floor(abs / 100);
  const rem = abs % 100;
  const grouped = groupLakhCrore(String(rupees));
  if (rem === 0) return `${sign}Rs ${grouped}`;
  return `${sign}Rs ${grouped}.${String(rem).padStart(2, "0")}`;
}

function trimScaled(value: number): string {
  const rounded = Math.round(value * 100) / 100;
  return rounded
    .toFixed(2)
    .replace(/\.00$/, "")
    .replace(/(\.\d)0$/, "$1");
}

/** Short form: 2 Cr, 1.5 L. Amounts under 1 lakh stay in the full Rs form. */
export function formatPkrShortFromPaisa(paisa: number): string {
  const sign = paisa < 0 ? "-" : "";
  const rupees = Math.abs(paisa) / PAISA_PER_RUPEE;
  if (rupees >= CRORE_RUPEES) return `${sign}${trimScaled(rupees / CRORE_RUPEES)} Cr`;
  if (rupees >= LAKH_RUPEES) return `${sign}${trimScaled(rupees / LAKH_RUPEES)} L`;
  return formatPkrFromPaisa(paisa);
}

export type ParseResult =
  | { ok: true; paisa: number }
  | { ok: false; error: string };

/**
 * Parse a committee-entered rupee amount. Accepts 20000000, 2,00,00,000,
 * Rs 2500.50. Rejects words such as "2 Cr" so the stored value stays exact.
 */
export function parseRupeesToPaisa(
  input: string,
  options?: { allowZero?: boolean }
): ParseResult {
  const allowZero = options?.allowZero ?? true;
  const cleaned = input
    .trim()
    .replace(/,/g, "")
    .replace(/^Rs\.?\s*/i, "")
    .replace(/\s/g, "");

  if (!cleaned) return { ok: false, error: "Enter an amount in rupees." };
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) {
    return {
      ok: false,
      error: "Use digits only, with up to 2 decimal places. Example: 2,00,00,000",
    };
  }

  const paisa = decimalToCents(cleaned);
  if (!Number.isSafeInteger(paisa) || paisa > MAX_PAISA) {
    return { ok: false, error: "That amount is too large." };
  }
  if (!allowZero && paisa === 0) {
    return { ok: false, error: "Amount must be greater than zero." };
  }
  return { ok: true, paisa };
}
