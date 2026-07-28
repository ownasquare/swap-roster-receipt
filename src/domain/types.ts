export type FileRole = "roster" | "swap";

export type SwapStatus = "approved" | "pending" | "rejected" | "cancelled";

export type SwapType = "coverage" | "swap";

export type FindingKind =
  | "reflected"
  | "original_still_present"
  | "replacement_missing"
  | "duplicate_assignment"
  | "conflicting_approved_events"
  | "uncomparable_event";

export interface CsvRow {
  rowNumber: number;
  values: Record<string, string>;
}

export interface ParsedCsv {
  fileName: string;
  headers: string[];
  rows: CsvRow[];
}

export interface Shift {
  date: string;
  start: string;
  end: string;
}

export interface Assignment extends Shift {
  employeeId: string;
}

export interface RosterRecord extends Assignment {
  sourceRow: number;
  employeeName?: string;
  role?: string;
  location?: string;
}

export interface SwapEvent {
  swapId: string;
  status: SwapStatus;
  type: SwapType;
  originalEmployeeId: string;
  replacementEmployeeId: string;
  originalShift: Shift;
  replacementShift?: Shift;
  sourceRow: number;
}

export interface SourceIssue {
  source: "roster" | "swap";
  sourceRow: number;
  swapId?: string;
  message: string;
}

export interface ParsedRoster {
  records: RosterRecord[];
  issues: SourceIssue[];
}

export interface ParsedSwaps {
  events: SwapEvent[];
  issues: SourceIssue[];
  totalRows: number;
}

export interface Finding {
  kind: FindingKind;
  swapId: string;
  swapRow: number;
  summary: string;
  expected: string;
  observed: string;
  rosterRows: number[];
}

export interface ReconciliationCounts {
  totalEvents: number;
  approvedEvents: number;
  skippedEvents: number;
  reflectedEvents: number;
  reviewEvents: number;
}

export interface ReconciliationReport {
  counts: ReconciliationCounts;
  findings: Finding[];
  rosterIssues: SourceIssue[];
  swapIssues: SourceIssue[];
}

export class FriendlyInputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "FriendlyInputError";
  }
}
