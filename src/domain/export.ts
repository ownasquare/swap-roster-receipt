import type { Finding, ReconciliationReport } from "./types";

const COLUMNS = [
  "result",
  "swap_id",
  "swap_row",
  "summary",
  "expected",
  "observed",
  "roster_rows",
] as const;

function safeSpreadsheetValue(value: string): string {
  return /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
}

function quoteCsv(value: string): string {
  const safe = safeSpreadsheetValue(value);
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

function findingRow(finding: Finding): string[] {
  return [
    finding.kind,
    finding.swapId,
    String(finding.swapRow),
    finding.summary,
    finding.expected,
    finding.observed,
    finding.rosterRows.join(" "),
  ];
}

export function reportToCsv(report: ReconciliationReport): string {
  const reviewFindings = report.findings.filter(
    (finding) => finding.kind !== "reflected",
  );
  return [
    COLUMNS.join(","),
    ...reviewFindings.map((finding) =>
      findingRow(finding).map(quoteCsv).join(","),
    ),
  ].join("\r\n");
}

export function downloadCsv(fileName: string, contents: string): void {
  const url = URL.createObjectURL(
    new Blob([contents], { type: "text/csv;charset=utf-8" }),
  );
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  anchor.click();
  URL.revokeObjectURL(url);
}
