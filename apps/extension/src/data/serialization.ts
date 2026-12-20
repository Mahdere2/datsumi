import { spreadsheetText } from "@datsumi/core";
import type { CellValue, QueryResult, RowChange } from "@datsumi/core";
import { parse } from "csv-parse/sync";
type Table = Extract<QueryResult, { kind: "table" }>;
export function serializeResult(result: Table, format: "csv" | "json", safe = false): string {
  if (format === "json")
    return (
      JSON.stringify(
        { columns: result.columns, rows: result.rows, truncated: result.truncated ?? false },
        null,
        2,
      ) + "\n"
    );
  const csv = (value: CellValue) =>
    '"' +
    (value === null
      ? ""
      : typeof value === "object"
        ? JSON.stringify(value)
        : typeof value === "string"
          ? spreadsheetText(value, safe)
          : String(value)
    ).replaceAll('"', '""') +
    '"';
  return (
    [result.columns.map(csv).join(","), ...result.rows.map((row) => row.map(csv).join(","))].join(
      "\r\n",
    ) + "\r\n"
  );
}
export function parseCsv(text: string): string[][] {
  const rows: unknown = parse(text, {
    bom: true,
    skip_empty_lines: true,
    max_record_size: 1024 * 1024,
  });
  if (
    !Array.isArray(rows) ||
    !rows.every((row) => Array.isArray(row) && row.every((value) => typeof value === "string"))
  )
    throw new Error("Invalid CSV data.");
  return rows;
}

/** Only unambiguous scalar fields are imported. The review step still owns writes. */
export function parseJsonRows(text: string, columns: readonly string[]): RowChange[] {
  const data: unknown = JSON.parse(text.replace(/^\uFEFF/, ""));
  if (!Array.isArray(data) || data.length < 1 || data.length > 1000)
    throw new Error("Use a JSON array with 1–1,000 row objects.");
  const names = new Set(columns);
  return data.map((record: unknown, index) => {
    if (
      !record ||
      typeof record !== "object" ||
      Array.isArray(record) ||
      !Object.keys(record).length
    )
      throw new Error("Expected an object at row " + (index + 1));
    const fields = Object.entries(record).map(([key, value]: [string, unknown]) => {
      if (!names.has(key) || key === "__proto__")
        throw new Error("Unknown or unavailable column at row " + (index + 1) + ": " + key);
      if (
        value === null ||
        typeof value === "string" ||
        typeof value === "boolean" ||
        (typeof value === "number" &&
          Number.isFinite(value) &&
          (!Number.isInteger(value) || Number.isSafeInteger(value)))
      )
        return [key, value] as const;
      throw new Error("Use scalar JSON values and quote large integers at row " + (index + 1));
    });
    return { kind: "insert", values: Object.fromEntries(fields) };
  });
}
