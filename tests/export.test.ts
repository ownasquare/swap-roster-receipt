import { describe, expect, it } from "vitest";

import { reportToCsv } from "../src/domain/export";
import type { ReconciliationReport } from "../src/domain/types";

describe("reportToCsv", () => {
  it("exports review findings and neutralizes spreadsheet formulas", () => {
    const report: ReconciliationReport = {
      counts: {
        totalEvents: 1,
        approvedEvents: 1,
        skippedEvents: 0,
        reflectedEvents: 0,
        reviewEvents: 1,
      },
      findings: [
        {
          kind: "replacement_missing",
          swapId: '=HYPERLINK("bad")',
          swapRow: 2,
          summary: "Expected worker is missing.",
          expected: "B once",
          observed: "None",
          rosterRows: [],
        },
      ],
      rosterIssues: [],
      swapIssues: [],
    };

    const csv = reportToCsv(report);
    expect(csv).toContain(`"'=HYPERLINK(""bad"")"`);
    expect(csv).not.toContain("\n=HYPERLINK");
  });

  it("omits reflected rows from the exception export", () => {
    const report: ReconciliationReport = {
      counts: {
        totalEvents: 1,
        approvedEvents: 1,
        skippedEvents: 0,
        reflectedEvents: 1,
        reviewEvents: 0,
      },
      findings: [
        {
          kind: "reflected",
          swapId: "S-1",
          swapRow: 2,
          summary: "Reflected.",
          expected: "Match",
          observed: "Match",
          rosterRows: [],
        },
      ],
      rosterIssues: [],
      swapIssues: [],
    };

    expect(reportToCsv(report).trim().split("\n")).toHaveLength(1);
  });
});
