// CSV (RFC 4180) and JSON responses for data downloads.
type Row = Record<string, unknown>;

export function toCsv(rows: Row[], columns?: string[]): string {
  const cols = columns ?? (rows[0] ? Object.keys(rows[0]) : []);
  const cell = (v: unknown) => {
    if (v === null || v === undefined) return "";
    const s = typeof v === "object" ? JSON.stringify(v) : String(v);
    return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [cols.join(","), ...rows.map((r) => cols.map((c) => cell(r[c])).join(","))].join("\r\n") + "\r\n";
}

export function tabular(rows: Row[], format: string | null, filename: string, extra: Record<string, string> = {}, columns?: string[]) {
  if (format === "csv") {
    return new Response("﻿" + toCsv(rows, columns), {
      headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${filename}.csv"`, ...extra },
    });
  }
  return new Response(JSON.stringify({ count: rows.length, data: rows }, null, 1), {
    headers: { "Content-Type": "application/json; charset=utf-8", ...extra },
  });
}
