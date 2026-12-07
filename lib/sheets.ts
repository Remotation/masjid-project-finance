import { PassThrough, Readable } from "node:stream";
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

export function csvCell(value: string | number | null | undefined): string {
  const text = value == null ? "" : String(value);
  if (/[",\n\r]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

/** Title lines, a blank line, then a table. Used by the expense reports. */
export function csvDocument(titles: string[], headers: string[], rows: (string | number | null)[][]): string {
  const lines = [...titles.map((title) => csvCell(title)), "", headers.map(csvCell).join(","), ...rows.map((row) => row.map(csvCell).join(","))];
  return `\uFEFF${lines.join("\n")}\n`;
}

export async function workbookSheets(
  sheets: { name: string; titles: string[]; headers: string[]; rows: (string | number | null)[][] }[]
): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Masjid Project Finance";
  for (const spec of sheets) {
    const sheet = workbook.addWorksheet(spec.name.slice(0, 31));
    for (const title of spec.titles) {
      const row = sheet.addRow([title]);
      row.font = { bold: true };
    }
    if (spec.titles.length > 0) sheet.addRow([]);
    const header = sheet.addRow(spec.headers);
    header.font = { bold: true };
    for (const row of spec.rows) sheet.addRow(row);
    sheet.columns.forEach((column) => {
      column.width = 22;
    });
  }
  const out = await workbook.xlsx.writeBuffer();
  return Buffer.from(out);
}

export function csvRowStream(headers: string[], batches: AsyncIterable<(string | number | null)[][]>): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  return new ReadableStream({
    async start(controller) {
      try {
        controller.enqueue(encoder.encode(`\uFEFF${headers.map(csvCell).join(",")}\n`));
        for await (const batch of batches) {
          let chunk = "";
          for (const row of batch) chunk += `${row.map(csvCell).join(",")}\n`;
          if (chunk) controller.enqueue(encoder.encode(chunk));
        }
        controller.close();
      } catch (error) {
        controller.error(error);
      }
    },
  });
}

/** Writes rows as they arrive so an export does not keep the whole ledger in an array. */
export function xlsxRowStream(headers: string[], batches: AsyncIterable<(string | number | null)[][]>): ReadableStream<Uint8Array> {
  const pass = new PassThrough();
  const workbook = new ExcelJS.stream.xlsx.WorkbookWriter({ stream: pass, useStyles: false });
  const sheet = workbook.addWorksheet("Export");
  void (async () => {
    try {
      sheet.addRow(headers).commit();
      for await (const batch of batches) {
        for (const row of batch) sheet.addRow(row).commit();
      }
      await workbook.commit();
    } catch (error) {
      pass.destroy(error instanceof Error ? error : new Error("Could not write the workbook."));
    }
  })();
  return Readable.toWeb(pass) as ReadableStream<Uint8Array>;
}
