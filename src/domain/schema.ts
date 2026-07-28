import type {
  FileRole,
  ParsedCsv,
  ParsedRoster,
  ParsedSwaps,
  RosterRecord,
  Shift,
  SourceIssue,
  SwapEvent,
  SwapStatus,
  SwapType,
} from "./types";
import { FriendlyInputError } from "./types";

const ROSTER_REQUIRED = [
  "employee_id",
  "shift_date",
  "shift_start",
  "shift_end",
] as const;

const SWAP_REQUIRED = [
  "swap_id",
  "status",
  "swap_type",
  "original_employee_id",
  "replacement_employee_id",
  "original_shift_date",
  "original_shift_start",
  "original_shift_end",
] as const;

const HEADER_ALIASES: Record<string, string> = {
  employeeid: "employee_id",
  worker_id: "employee_id",
  workerid: "employee_id",
  date: "shift_date",
  start: "shift_start",
  start_time: "shift_start",
  end: "shift_end",
  end_time: "shift_end",
  swapid: "swap_id",
  type: "swap_type",
  originalemployeeid: "original_employee_id",
  replacementemployeeid: "replacement_employee_id",
  original_date: "original_shift_date",
  original_start: "original_shift_start",
  original_end: "original_shift_end",
  replacement_date: "replacement_shift_date",
  replacement_start: "replacement_shift_start",
  replacement_end: "replacement_shift_end",
};

function normalizeHeader(header: string): string {
  const normalized = header
    .trim()
    .toLocaleLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");

  return HEADER_ALIASES[normalized] ?? normalized;
}

function normalizedHeaders(table: ParsedCsv): Map<string, string> {
  const result = new Map<string, string>();
  for (const sourceHeader of table.headers) {
    const canonical = normalizeHeader(sourceHeader);
    if (result.has(canonical)) {
      throw new FriendlyInputError(
        "One CSV maps two headers to the same field; keep one of them and choose both files again.",
      );
    }
    result.set(canonical, sourceHeader);
  }
  return result;
}

function hasAll(
  headers: Map<string, string>,
  required: readonly string[],
): boolean {
  return required.every((header) => headers.has(header));
}

export function detectFileRole(table: ParsedCsv): FileRole {
  const headers = normalizedHeaders(table);
  const isRoster = hasAll(headers, ROSTER_REQUIRED);
  const isSwap = hasAll(headers, SWAP_REQUIRED);

  if (isRoster === isSwap) {
    throw new FriendlyInputError(
      "The CSV headers do not identify one roster and one swap log; use the documented export columns and choose both files again.",
    );
  }

  return isRoster ? "roster" : "swap";
}

export function assignFileRoles(tables: ParsedCsv[]): {
  roster: ParsedCsv;
  swaps: ParsedCsv;
} {
  if (tables.length !== 2) {
    throw new FriendlyInputError(
      "Choose exactly one current-roster CSV and one swap-log CSV together.",
    );
  }

  const roles = tables.map((table) => ({
    role: detectFileRole(table),
    table,
  }));
  const roster = roles.find(({ role }) => role === "roster")?.table;
  const swaps = roles.find(({ role }) => role === "swap")?.table;

  if (!roster || !swaps) {
    throw new FriendlyInputError(
      "Choose one current-roster CSV and one swap-log CSV, then the receipt will run automatically.",
    );
  }

  return { roster, swaps };
}

function readValue(
  table: ParsedCsv,
  sourceValues: Record<string, string>,
  canonical: string,
): string {
  const sourceHeader = normalizedHeaders(table).get(canonical);
  return sourceHeader ? (sourceValues[sourceHeader] ?? "").trim() : "";
}

function isDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return (
    !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value
  );
}

function isTime(value: string): boolean {
  return /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value);
}

function validShift(shift: Shift): boolean {
  return (
    isDate(shift.date) &&
    isTime(shift.start) &&
    isTime(shift.end) &&
    shift.start !== shift.end
  );
}

function optionalValue(
  table: ParsedCsv,
  values: Record<string, string>,
  canonical: string,
): string | undefined {
  const value = readValue(table, values, canonical);
  return value === "" ? undefined : value;
}

export function parseRosterTable(table: ParsedCsv): ParsedRoster {
  const records: RosterRecord[] = [];
  const issues: SourceIssue[] = [];

  for (const row of table.rows) {
    const employeeId = readValue(table, row.values, "employee_id");
    const shift: Shift = {
      date: readValue(table, row.values, "shift_date"),
      start: readValue(table, row.values, "shift_start"),
      end: readValue(table, row.values, "shift_end"),
    };

    if (!employeeId || !validShift(shift)) {
      issues.push({
        source: "roster",
        sourceRow: row.rowNumber,
        message:
          "This roster row needs an employee ID and valid date and times.",
      });
      continue;
    }

    const employeeName = optionalValue(table, row.values, "employee_name");
    const role = optionalValue(table, row.values, "role");
    const location = optionalValue(table, row.values, "location");

    records.push({
      employeeId,
      ...shift,
      sourceRow: row.rowNumber,
      ...(employeeName === undefined ? {} : { employeeName }),
      ...(role === undefined ? {} : { role }),
      ...(location === undefined ? {} : { location }),
    });
  }

  return { records, issues };
}

function isStatus(value: string): value is SwapStatus {
  return ["approved", "pending", "rejected", "cancelled"].includes(value);
}

function isSwapType(value: string): value is SwapType {
  return value === "coverage" || value === "swap";
}

export function parseSwapTable(table: ParsedCsv): ParsedSwaps {
  const events: SwapEvent[] = [];
  const issues: SourceIssue[] = [];

  for (const row of table.rows) {
    const swapId = readValue(table, row.values, "swap_id");
    const status = readValue(table, row.values, "status").toLocaleLowerCase();
    const type = readValue(table, row.values, "swap_type").toLocaleLowerCase();

    if (!swapId || !isStatus(status) || !isSwapType(type)) {
      issues.push({
        source: "swap",
        sourceRow: row.rowNumber,
        ...(swapId ? { swapId } : {}),
        message:
          "This swap row needs an ID, a supported status, and coverage or swap type.",
      });
      continue;
    }

    if (status !== "approved") {
      events.push({
        swapId,
        status,
        type,
        originalEmployeeId: "",
        replacementEmployeeId: "",
        originalShift: { date: "", start: "", end: "" },
        sourceRow: row.rowNumber,
      });
      continue;
    }

    const originalEmployeeId = readValue(
      table,
      row.values,
      "original_employee_id",
    );
    const replacementEmployeeId = readValue(
      table,
      row.values,
      "replacement_employee_id",
    );
    const originalShift: Shift = {
      date: readValue(table, row.values, "original_shift_date"),
      start: readValue(table, row.values, "original_shift_start"),
      end: readValue(table, row.values, "original_shift_end"),
    };
    const replacementShift: Shift | undefined =
      type === "swap"
        ? {
            date: readValue(table, row.values, "replacement_shift_date"),
            start: readValue(table, row.values, "replacement_shift_start"),
            end: readValue(table, row.values, "replacement_shift_end"),
          }
        : undefined;

    if (
      !originalEmployeeId ||
      !replacementEmployeeId ||
      originalEmployeeId === replacementEmployeeId ||
      !validShift(originalShift) ||
      (replacementShift !== undefined && !validShift(replacementShift))
    ) {
      issues.push({
        source: "swap",
        sourceRow: row.rowNumber,
        swapId,
        message:
          "This approved swap row needs two different employee IDs and valid paired shift details.",
      });
      continue;
    }

    events.push({
      swapId,
      status,
      type,
      originalEmployeeId,
      replacementEmployeeId,
      originalShift,
      ...(replacementShift === undefined ? {} : { replacementShift }),
      sourceRow: row.rowNumber,
    });
  }

  return { events, issues, totalRows: table.rows.length };
}
