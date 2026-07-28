import { describe, expect, it } from "vitest";

import { parseCsv } from "../src/domain/csv";
import {
  assignFileRoles,
  parseRosterTable,
  parseSwapTable,
} from "../src/domain/schema";

const rosterCsv =
  "employee_id,shift_date,shift_start,shift_end\nA,2026-08-01,09:00,17:00\n";
const swapCsv =
  "swap_id,status,swap_type,original_employee_id,replacement_employee_id,original_shift_date,original_shift_start,original_shift_end,replacement_shift_date,replacement_shift_start,replacement_shift_end\nS1,approved,coverage,A,B,2026-08-01,09:00,17:00,,,\n";

describe("schema adapters", () => {
  it("identifies both files from their headers rather than names", () => {
    const roles = assignFileRoles([
      parseCsv("mystery-one.csv", swapCsv),
      parseCsv("mystery-two.csv", rosterCsv),
    ]);

    expect(roles.roster.fileName).toBe("mystery-two.csv");
    expect(roles.swaps.fileName).toBe("mystery-one.csv");
  });

  it("parses valid records and preserves source rows", () => {
    const roster = parseRosterTable(parseCsv("roster.csv", rosterCsv));
    const swaps = parseSwapTable(parseCsv("swaps.csv", swapCsv));

    expect(roster.records[0]).toMatchObject({
      employeeId: "A",
      sourceRow: 2,
    });
    expect(swaps.events[0]).toMatchObject({
      swapId: "S1",
      status: "approved",
      type: "coverage",
      sourceRow: 2,
    });
  });

  it("preserves malformed approved rows as reviewable source issues", () => {
    const table = parseCsv("swaps.csv", swapCsv.replace(",A,B,", ",A,A,"));
    const result = parseSwapTable(table);

    expect(result.events).toHaveLength(0);
    expect(result.issues).toEqual([
      expect.objectContaining({ sourceRow: 2, swapId: "S1" }),
    ]);
  });
});
