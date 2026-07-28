import type {
  Assignment,
  Finding,
  ParsedRoster,
  ParsedSwaps,
  ReconciliationReport,
  RosterRecord,
  SwapEvent,
} from "./types";

interface EventActions {
  additions: Assignment[];
  removals: Assignment[];
}

function assignmentKey(assignment: Assignment): string {
  return [
    assignment.employeeId,
    assignment.date,
    assignment.start,
    assignment.end,
  ].join("\u001f");
}

function shiftKey(assignment: Assignment): string {
  return [assignment.date, assignment.start, assignment.end].join("\u001f");
}

function describe(assignment: Assignment): string {
  return `${assignment.employeeId} on ${assignment.date} ${assignment.start}–${assignment.end}`;
}

function actionsFor(event: SwapEvent): EventActions {
  const original: Assignment = {
    employeeId: event.originalEmployeeId,
    ...event.originalShift,
  };
  const replacementOnOriginal: Assignment = {
    employeeId: event.replacementEmployeeId,
    ...event.originalShift,
  };

  if (event.type === "coverage" || event.replacementShift === undefined) {
    return {
      removals: [original],
      additions: [replacementOnOriginal],
    };
  }

  const replacementOriginal: Assignment = {
    employeeId: event.replacementEmployeeId,
    ...event.replacementShift,
  };
  const originalOnReplacement: Assignment = {
    employeeId: event.originalEmployeeId,
    ...event.replacementShift,
  };

  return {
    removals: [original, replacementOriginal],
    additions: [replacementOnOriginal, originalOnReplacement],
  };
}

function rosterIndex(records: RosterRecord[]): Map<string, RosterRecord[]> {
  const index = new Map<string, RosterRecord[]>();
  for (const record of records) {
    const key = assignmentKey(record);
    const entries = index.get(key) ?? [];
    entries.push(record);
    index.set(key, entries);
  }
  return index;
}

function conflictRows(events: SwapEvent[]): Map<number, number[]> {
  const eventConflicts = new Map<number, Set<number>>();
  const bySwapId = new Map<string, SwapEvent[]>();
  const removals = new Map<string, SwapEvent[]>();
  const additionsByShift = new Map<string, SwapEvent[]>();

  const markGroup = (group: SwapEvent[]) => {
    if (group.length < 2) return;
    for (const event of group) {
      const rows = eventConflicts.get(event.sourceRow) ?? new Set<number>();
      for (const peer of group) {
        if (peer.sourceRow !== event.sourceRow) rows.add(peer.sourceRow);
      }
      eventConflicts.set(event.sourceRow, rows);
    }
  };

  for (const event of events) {
    const sameId = bySwapId.get(event.swapId) ?? [];
    sameId.push(event);
    bySwapId.set(event.swapId, sameId);

    const actions = actionsFor(event);
    for (const removal of actions.removals) {
      const group = removals.get(assignmentKey(removal)) ?? [];
      group.push(event);
      removals.set(assignmentKey(removal), group);
    }
    for (const addition of actions.additions) {
      const group = additionsByShift.get(shiftKey(addition)) ?? [];
      group.push(event);
      additionsByShift.set(shiftKey(addition), group);
    }
  }

  for (const group of bySwapId.values()) markGroup(group);
  for (const group of removals.values()) markGroup(group);
  for (const [destination, group] of additionsByShift.entries()) {
    const owners = new Set(
      group.flatMap((event) =>
        actionsFor(event)
          .additions.filter(
            (assignment) => shiftKey(assignment) === destination,
          )
          .map((assignment) => assignment.employeeId),
      ),
    );
    if (owners.size > 1) markGroup(group);
  }

  return new Map(
    [...eventConflicts.entries()].map(([row, peers]) => [
      row,
      [...peers].sort((left, right) => left - right),
    ]),
  );
}

function eventFinding(
  event: SwapEvent,
  kind: Finding["kind"],
  summary: string,
  expected: string,
  observed: string,
  rosterRows: number[] = [],
): Finding {
  return {
    kind,
    swapId: event.swapId,
    swapRow: event.sourceRow,
    summary,
    expected,
    observed,
    rosterRows,
  };
}

export function reconcileRoster(
  roster: ParsedRoster,
  swaps: ParsedSwaps,
): ReconciliationReport {
  const approved = swaps.events.filter((event) => event.status === "approved");
  const skippedEvents = swaps.events.length - approved.length;
  const index = rosterIndex(roster.records);
  const conflicts = conflictRows(approved);
  const findings: Finding[] = [];
  const reviewedRows = new Set<number>();
  let reflectedEvents = 0;

  for (const issue of swaps.issues) {
    findings.push({
      kind: "uncomparable_event",
      swapId: issue.swapId ?? `row-${issue.sourceRow}`,
      swapRow: issue.sourceRow,
      summary: issue.message,
      expected: "A complete, comparable approved swap event",
      observed: `Swap-log row ${issue.sourceRow} could not be compared`,
      rosterRows: [],
    });
    reviewedRows.add(issue.sourceRow);
  }

  for (const event of approved) {
    const peers = conflicts.get(event.sourceRow);
    if (peers !== undefined) {
      findings.push(
        eventFinding(
          event,
          "conflicting_approved_events",
          "This approved row overlaps another approved change.",
          "One unambiguous event for each source assignment and destination shift",
          `Conflicting swap-log row${peers.length === 1 ? "" : "s"} ${peers.join(", ")}`,
        ),
      );
      reviewedRows.add(event.sourceRow);
      continue;
    }

    const actions = actionsFor(event);
    const eventFindings: Finding[] = [];

    for (const removal of actions.removals) {
      const matching = index.get(assignmentKey(removal)) ?? [];
      if (matching.length > 0) {
        eventFindings.push(
          eventFinding(
            event,
            "original_still_present",
            "A displaced assignment is still on the roster.",
            `${describe(removal)} absent`,
            `${matching.length} matching roster row${matching.length === 1 ? "" : "s"}`,
            matching.map((record) => record.sourceRow),
          ),
        );
      }
      if (matching.length > 1) {
        eventFindings.push(
          eventFinding(
            event,
            "duplicate_assignment",
            "A displaced assignment appears more than once.",
            `${describe(removal)} absent`,
            `${matching.length} duplicate roster rows`,
            matching.map((record) => record.sourceRow),
          ),
        );
      }
    }

    for (const addition of actions.additions) {
      const matching = index.get(assignmentKey(addition)) ?? [];
      if (matching.length === 0) {
        eventFindings.push(
          eventFinding(
            event,
            "replacement_missing",
            "An expected assignment is missing from the roster.",
            `${describe(addition)} exactly once`,
            "No matching roster row",
          ),
        );
      } else if (matching.length > 1) {
        eventFindings.push(
          eventFinding(
            event,
            "duplicate_assignment",
            "An expected assignment appears more than once.",
            `${describe(addition)} exactly once`,
            `${matching.length} matching roster rows`,
            matching.map((record) => record.sourceRow),
          ),
        );
      }
    }

    if (eventFindings.length === 0) {
      findings.push(
        eventFinding(
          event,
          "reflected",
          "This approved change is reflected in the current roster.",
          "Every displaced assignment absent and every replacement present once",
          "The supplied roster matches",
        ),
      );
      reflectedEvents += 1;
    } else {
      findings.push(...eventFindings);
      reviewedRows.add(event.sourceRow);
    }
  }

  const approvedEvents = approved.length + swaps.issues.length;
  return {
    counts: {
      totalEvents: swaps.totalRows,
      approvedEvents,
      skippedEvents,
      reflectedEvents,
      reviewEvents: reviewedRows.size,
    },
    findings,
    rosterIssues: roster.issues,
    swapIssues: swaps.issues,
  };
}
