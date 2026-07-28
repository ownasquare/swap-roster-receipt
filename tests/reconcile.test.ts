import { describe, expect, it } from "vitest";

import { reconcileRoster } from "../src/domain/reconcile";
import type {
  ParsedRoster,
  ParsedSwaps,
  RosterRecord,
  SwapEvent,
} from "../src/domain/types";

const shift = { date: "2026-08-01", start: "09:00", end: "17:00" };

function roster(...records: Array<Partial<RosterRecord>>): ParsedRoster {
  return {
    records: records.map((record, index) => ({
      employeeId: record.employeeId ?? "B",
      ...shift,
      sourceRow: record.sourceRow ?? index + 2,
      ...record,
    })),
    issues: [],
  };
}

function coverage(overrides: Partial<SwapEvent> = {}): SwapEvent {
  return {
    swapId: "S-1",
    status: "approved",
    type: "coverage",
    originalEmployeeId: "A",
    replacementEmployeeId: "B",
    originalShift: shift,
    sourceRow: 2,
    ...overrides,
  };
}

function swaps(...events: SwapEvent[]): ParsedSwaps {
  return { events, issues: [], totalRows: events.length };
}

describe("reconcileRoster", () => {
  it("marks a coverage change reflected when only the replacement remains", () => {
    const report = reconcileRoster(
      roster({ employeeId: "B" }),
      swaps(coverage()),
    );

    expect(report.counts.reflectedEvents).toBe(1);
    expect(report.findings).toEqual([
      expect.objectContaining({ kind: "reflected", swapId: "S-1" }),
    ]);
  });

  it("reports the original and a missing replacement with source rows", () => {
    const report = reconcileRoster(
      roster({ employeeId: "A", sourceRow: 9 }),
      swaps(coverage()),
    );

    expect(report.findings).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          kind: "original_still_present",
          rosterRows: [9],
        }),
        expect.objectContaining({ kind: "replacement_missing" }),
      ]),
    );
    expect(report.counts.reviewEvents).toBe(1);
  });

  it("detects duplicate expected assignments", () => {
    const report = reconcileRoster(
      roster(
        { employeeId: "B", sourceRow: 4 },
        { employeeId: "B", sourceRow: 8 },
      ),
      swaps(coverage()),
    );

    expect(report.findings).toEqual([
      expect.objectContaining({
        kind: "duplicate_assignment",
        rosterRows: [4, 8],
      }),
    ]);
  });

  it("replays both sides of a two-way swap", () => {
    const report = reconcileRoster(
      roster(
        { employeeId: "B" },
        {
          employeeId: "A",
          date: "2026-08-02",
          start: "10:00",
          end: "18:00",
        },
      ),
      swaps(
        coverage({
          type: "swap",
          replacementShift: {
            date: "2026-08-02",
            start: "10:00",
            end: "18:00",
          },
        }),
      ),
    );

    expect(report.counts.reflectedEvents).toBe(1);
  });

  it("isolates overlapping approved changes as conflicts", () => {
    const report = reconcileRoster(
      roster({ employeeId: "B" }),
      swaps(
        coverage(),
        coverage({ swapId: "S-2", replacementEmployeeId: "C", sourceRow: 3 }),
      ),
    );

    expect(report.findings).toHaveLength(2);
    expect(
      report.findings.every(
        (finding) => finding.kind === "conflicting_approved_events",
      ),
    ).toBe(true);
  });

  it("does not apply pending, rejected, or cancelled events", () => {
    const report = reconcileRoster(
      roster({ employeeId: "A" }),
      swaps(
        coverage({ status: "pending" }),
        coverage({ swapId: "S-2", status: "rejected", sourceRow: 3 }),
        coverage({ swapId: "S-3", status: "cancelled", sourceRow: 4 }),
      ),
    );

    expect(report.counts.skippedEvents).toBe(3);
    expect(report.findings).toHaveLength(0);
  });
});
