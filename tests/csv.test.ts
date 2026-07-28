import { describe, expect, it } from "vitest";

import { parseCsv } from "../src/domain/csv";
import { FriendlyInputError } from "../src/domain/types";

describe("parseCsv", () => {
  it("parses quoted commas, escaped quotes, and CRLF rows", () => {
    const table = parseCsv(
      "roster.csv",
      'employee_id,employee_name\r\nE-1,"Vieyra, Fortune"\r\nE-2,"A ""quoted"" name"\r\n',
    );

    expect(table.rows).toHaveLength(2);
    expect(table.rows[0]?.values.employee_name).toBe("Vieyra, Fortune");
    expect(table.rows[1]?.values.employee_name).toBe('A "quoted" name');
    expect(table.rows[1]?.rowNumber).toBe(3);
  });

  it("rejects a row with the wrong cell count", () => {
    expect(() => parseCsv("bad.csv", "one,two\n1\n")).toThrow(
      FriendlyInputError,
    );
  });

  it("enforces the configured byte and row limits", () => {
    expect(() => parseCsv("large.csv", "a\nvalue\n", { maxBytes: 2 })).toThrow(
      /larger/,
    );
    expect(() => parseCsv("rows.csv", "a\n1\n2\n", { maxRows: 1 })).toThrow(
      /more than/,
    );
  });
});
