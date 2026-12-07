import ExcelJS from "exceljs";
import { parseCsv, recordsFromGrid, toCsv } from "@/lib/csv";

export async function gridFromUpload(file: File): Promise<string[][]> {
  const name = file.name.toLowerCase();
  const bytes = Buffer.from(await file.arrayBuffer());
  if (name.endsWith(".xlsx")) return gridFromXlsx(bytes);
  return parseCsv(bytes.toString("utf8"));
}

export async function gridFromXlsx(bytes: Buffer): Promise<string[][]> {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(bytes as never);
  const sheet = workbook.worksheets[0];
  if (!sheet) return [];
  const grid: string[][] = [];
  sheet.eachRow((row) => {
    const values = row.values as unknown[];
    const width = Math.max(sheet.columnCount, values.length - 1);
    const cells: string[] = [];
    for (let index = 1; index <= width; index += 1) {
      cells.push(cellText(values[index]));
    }
    grid.push(cells);
  });
  return grid;
}

function cellText(value: unknown): string {
  if (value == null) return "";
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if (typeof value === "object" && value && "text" in value) return String((value as { text: unknown }).text ?? "");
  if (typeof value === "object" && value && "result" in value) return cellText((value as { result: unknown }).result);
  return String(value).trim();
}

export function recordsFromUploadGrid(grid: string[][]): Record<string, string>[] {
  return recordsFromGrid(grid);
}

export async function workbookBuffer(headers: string[], rows: (string | number | null)[][]): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("Export");
  sheet.addRow(headers);
  for (const row of rows) sheet.addRow(row);
  sheet.getRow(1).font = { bold: true };
  const out = await workbook.xlsx.writeBuffer();
  return Buffer.from(out);
}

export function csvBuffer(headers: string[], rows: (string | number | null)[][]): string {
  return toCsv(headers, rows);
}
