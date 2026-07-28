# Swap Roster Receipt Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a local browser tool that replays approved one-way coverage and two-way shift-swap events, compares the expected assignments with a current roster, and renders a source-linked factual receipt.

**Architecture:** A dependency-light Vite TypeScript application keeps CSV parsing, schema detection, event replay, roster comparison, and CSV serialization in focused pure modules. The browser adapter owns only file selection, progress, result rendering, replacement, and download. All processing stays in browser memory and Playwright proves the real minimum-interaction workflow.

**Tech Stack:** TypeScript, Vite, Vitest for pure modules and app state, Playwright E2E for rendered DOM behavior, Prettier, static HTML/CSS, Node.js 20+

---

## File map

- `index.html` — semantic page shell and application mount point.
- `src/main.ts` — browser initialization and accessible event wiring.
- `src/app.ts` — file-state reducer, automatic analysis, result view model, and download adapter.
- `src/styles.css` — responsive automatic light/dark presentation.
- `src/domain/types.ts` — shared source, record, event, finding, and report types.
- `src/domain/csv.ts` — bounded RFC-4180-compatible parsing and CSV serialization.
- `src/domain/schema.ts` — header aliases, file-role detection, and row validation.
- `src/domain/reconcile.ts` — approved-event expansion, conflict detection, and roster comparison.
- `src/domain/export.ts` — deterministic review-finding CSV.
- `tests/*.test.ts` — pure-domain and DOM regression tests.
- `tests/e2e/workflow.spec.ts` — real-browser success, recovery, responsive, scheme, keyboard, and download proof.
- `scripts/audit-project.mjs` — required-files, license, secret-shape, and forbidden-interaction audit.
- `proof/` — synthetic workflow, browser, and validation receipts.

### Task 1: Repository and test harness

**Files:**

- Create: `package.json`
- Create: `tsconfig.json`
- Create: `vite.config.ts`
- Create: `vitest.config.ts`
- Create: `playwright.config.ts`
- Create: `.gitignore`
- Create: `index.html`
- Test: `tests/smoke.test.ts`

- [ ] **Step 1: Write the failing smoke test**

```ts
import { describe, expect, it } from "vitest";
import { createEmptyReport } from "../src/domain/reconcile";

describe("repository smoke", () => {
  it("starts with a factual empty report", () => {
    expect(createEmptyReport()).toEqual({
      approvedEvents: 0,
      reflectedEvents: 0,
      reviewEvents: 0,
      skippedEvents: 0,
      findings: [],
    });
  });
});
```

- [ ] **Step 2: Run the test and verify the missing-module failure**

Run: `npm test -- --run tests/smoke.test.ts`

Expected: fail because `src/domain/reconcile.ts` does not exist.

- [ ] **Step 3: Create the minimal typed module**

```ts
import type { ReconciliationReport } from "./types";

export function createEmptyReport(): ReconciliationReport {
  return {
    approvedEvents: 0,
    reflectedEvents: 0,
    reviewEvents: 0,
    skippedEvents: 0,
    findings: [],
  };
}
```

- [ ] **Step 4: Run install, test, build, lint, and types**

Run: `npm install`

Run: `npm test -- --run tests/smoke.test.ts`

Run: `npm run build`

Run: `npm run lint`

Run: `npm run typecheck`

Expected: every command exits zero.

### Task 2: Bounded CSV parser and serializer

**Files:**

- Create: `src/domain/types.ts`
- Create: `src/domain/csv.ts`
- Test: `tests/csv.test.ts`

- [ ] **Step 1: Write parser tests**

```ts
import { describe, expect, it } from "vitest";
import { parseCsv, serializeCsv } from "../src/domain/csv";

describe("CSV boundary", () => {
  it("preserves quoted commas and source rows", () => {
    const table = parseCsv('employee_id,employee_name\nE-1,"Jones, Sam"\n');
    expect(table.headers).toEqual(["employee_id", "employee_name"]);
    expect(table.rows).toEqual([
      {
        rowNumber: 2,
        values: { employee_id: "E-1", employee_name: "Jones, Sam" },
      },
    ]);
  });

  it("rejects duplicate normalized headers", () => {
    expect(() => parseCsv("Employee ID,employee_id\nE-1,E-1\n")).toThrow(
      "This file repeats a column name. Replace it with a clean CSV.",
    );
  });

  it("serializes formulas as inert text", () => {
    expect(serializeCsv(["value"], [{ value: "=1+1" }])).toBe(
      'value\r\n"\'=1+1"\r\n',
    );
  });
});
```

- [ ] **Step 2: Verify the tests fail**

Run: `npm test -- --run tests/csv.test.ts`

Expected: fail because the CSV functions are absent.

- [ ] **Step 3: Implement the public boundary**

```ts
export const MAX_FILE_BYTES = 2_000_000;
export const MAX_ROWS = 10_000;

export interface CsvSourceRow {
  rowNumber: number;
  values: Record<string, string>;
}

export interface CsvTable {
  headers: string[];
  rows: CsvSourceRow[];
}

export function normalizeHeader(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "");
}
```

Implement a character-state parser that supports quoted cells, escaped quotes,
CRLF/LF, and blank trailing lines. Reject unterminated quotes, duplicate
normalized headers, over-limit input, and inconsistent row widths with the
documented friendly messages. Serialize with CRLF and prefix cells beginning
with `=`, `+`, `-`, or `@` with an apostrophe before quoting.

- [ ] **Step 4: Run CSV tests**

Run: `npm test -- --run tests/csv.test.ts`

Expected: all CSV tests pass.

### Task 3: Detect file roles and validate rows

**Files:**

- Create: `src/domain/schema.ts`
- Modify: `src/domain/types.ts`
- Test: `tests/schema.test.ts`

- [ ] **Step 1: Define the exact accepted contracts**

```ts
export const ROSTER_REQUIRED = [
  "employee_id",
  "shift_date",
  "shift_start",
  "shift_end",
] as const;

export const SWAP_REQUIRED = [
  "swap_id",
  "status",
  "swap_type",
  "original_employee_id",
  "replacement_employee_id",
  "original_shift_date",
  "original_shift_start",
  "original_shift_end",
] as const;
```

Two-way rows also require `replacement_shift_date`,
`replacement_shift_start`, and `replacement_shift_end`. Accepted values are:

- status: `approved`, `pending`, `rejected`, or `cancelled`;
- swap type: `coverage` or `swap`;
- date: exact `YYYY-MM-DD`;
- time: exact 24-hour `HH:MM`;
- employee and swap IDs: non-empty trimmed strings of at most 120 characters.

- [ ] **Step 2: Write role and validation tests**

```ts
it("identifies one roster and one swap log regardless of selection order", () => {
  const roles = assignFileRoles([rosterFixture, swapFixture]);
  expect(roles.roster.name).toBe("roster.csv");
  expect(roles.swaps.name).toBe("swaps.csv");
});

it("fails closed when both files look like rosters", () => {
  expect(() => assignFileRoles([rosterFixture, secondRosterFixture])).toThrow(
    "Choose one swap log and one current roster.",
  );
});
```

- [ ] **Step 3: Implement deterministic role detection**

Return a role only when one file contains all roster headers and the other
contains all swap headers. Never use a filename to override ambiguous headers.
Map aliases only from the documented bounded alias table. Preserve the
original filename and every row number in typed records.

- [ ] **Step 4: Run schema tests**

Run: `npm test -- --run tests/schema.test.ts`

Expected: all role, alias, date, time, enum, and two-way field tests pass.

### Task 4: Replay approved events and compare roster state

**Files:**

- Modify: `src/domain/reconcile.ts`
- Modify: `src/domain/types.ts`
- Test: `tests/reconcile.test.ts`

- [ ] **Step 1: Lock result vocabulary**

```ts
export type FindingKind =
  | "reflected"
  | "original_still_present"
  | "replacement_missing"
  | "duplicate_assignment"
  | "conflicting_approved_events"
  | "uncomparable_event";

export interface Finding {
  kind: FindingKind;
  swapId: string;
  swapRow: number;
  summary: string;
  expected: Assignment[];
  observed: Assignment[];
  rosterRows: number[];
}
```

- [ ] **Step 2: Write success and failure tests**

```ts
it("marks one-way coverage reflected only when the old row is gone and the replacement exists once", () => {
  const report = reconcile(
    [approvedCoverage({ original: "E-1", replacement: "E-2" })],
    [rosterAssignment({ employee: "E-2" })],
  );
  expect(report.findings.map((finding) => finding.kind)).toEqual(["reflected"]);
});

it("reports both sides of a two-way swap", () => {
  const report = reconcile([approvedTwoWay()], twoWayRosterAfterSwap());
  expect(report.reflectedEvents).toBe(1);
  expect(report.reviewEvents).toBe(0);
});

it("fails closed when approved events compete for the same source assignment", () => {
  const report = reconcile(conflictingEvents(), originalRoster());
  expect(report.findings[0]?.kind).toBe("conflicting_approved_events");
});
```

- [ ] **Step 3: Implement event expansion**

For coverage, expand one removal and one addition. For a two-way swap, expand
two removals and two additions. Build exact assignment keys from employee ID,
date, start, and end. Detect duplicate roster keys and conflicting approved
events before checking outcomes. Pending, rejected, and cancelled rows
increment `skippedEvents` and never change expected state.

- [ ] **Step 4: Run reconciliation tests**

Run: `npm test -- --run tests/reconcile.test.ts`

Expected: all one-way, two-way, mixed, duplicate, conflict, skipped, and stable
ordering tests pass.

### Task 5: Exception export

**Files:**

- Create: `src/domain/export.ts`
- Test: `tests/export.test.ts`

- [ ] **Step 1: Write the deterministic export test**

```ts
it("exports only review findings with source evidence", () => {
  const csv = exportReviewCsv(reportWithOneReflectedAndOneMissing());
  expect(csv).toContain(
    "swap_id,swap_row,finding,summary,expected,observed,roster_rows",
  );
  expect(csv).not.toContain(",reflected,");
  expect(csv).toContain("replacement_missing");
});
```

- [ ] **Step 2: Implement the export**

Map every non-reflected finding to one row. Serialize expected and observed
assignments as readable `employee_id | YYYY-MM-DD HH:MM-HH:MM` strings and
roster rows as semicolon-separated integers. Return no download when the
report has zero review findings.

- [ ] **Step 3: Run export tests**

Run: `npm test -- --run tests/export.test.ts`

Expected: escaping, Unicode, stable ordering, and zero-review tests pass.

### Task 6: Minimum-interaction browser app

**Files:**

- Create: `src/app.ts`
- Create: `src/main.ts`
- Modify: `index.html`
- Test: `tests/app-state.test.ts`

- [ ] **Step 1: Write pure application-state tests**

```ts
it("automatically analyzes two valid files", async () => {
  const state = await analyzeSelectedFiles([swapFile(), rosterFile()]);
  expect(state.kind).toBe("result");
  expect(state.report.reflectedEvents).toBe(1);
});

it("returns a friendly recoverable error for ambiguous roles", async () => {
  const state = await analyzeSelectedFiles([rosterFile(), secondRosterFile()]);
  expect(state).toEqual({
    kind: "error",
    message: "Choose one swap log and one current roster.",
  });
});
```

- [ ] **Step 2: Build the page states**

Use one `<input type="file" accept=".csv,text/csv" multiple>` inside a
keyboard-accessible drop label. Maintain `empty`, `processing`, `result`, and
`error` states. Start parsing in the input/drop event without a separate Run
action. Render:

- selected file names and detected roles;
- approved, reflected, review, and skipped counts;
- one factual status sentence;
- source-linked finding cards or a compact table;
- quiet `Download review CSV` only when review findings exist;
- `Choose different files` as the single recovery action.

- [ ] **Step 3: Run application-state tests and build**

Run: `npm test -- --run tests/app-state.test.ts`

Run: `npm run build`

Expected: both commands pass.

### Task 7: Responsive, accessible visual system

**Files:**

- Create: `src/styles.css`
- Modify: `index.html`
- Test: `tests/styles.test.ts`

- [ ] **Step 1: Add static contract assertions**

```ts
it("uses system appearance without a theme control", () => {
  const css = readFileSync("src/styles.css", "utf8");
  expect(css).toContain("@media (prefers-color-scheme: dark)");
  expect(css).toContain("@media (prefers-reduced-motion: reduce)");
  expect(readFileSync("index.html", "utf8")).not.toMatch(/theme|dark mode/i);
});
```

- [ ] **Step 2: Implement the styles**

Use CSS custom properties for light and dark colors, a centered content width,
generous responsive padding, a prominent dashed file surface, minimum
44-by-44-pixel interactive targets, `:focus-visible`, readable tables with
contained horizontal scrolling, result severity tokens that do not rely on
color alone, and reduced motion.

- [ ] **Step 3: Run style and accessibility checks**

Run: `npm test -- --run tests/styles.test.ts`

Run: `npm run build`

Expected: static contracts and production build pass.

### Task 8: Real Playwright workflow proof

**Files:**

- Create: `tests/e2e/workflow.spec.ts`
- Create: `tests/fixtures/swaps-reflected.csv`
- Create: `tests/fixtures/swaps-review.csv`
- Create: `tests/fixtures/roster-reflected.csv`
- Create: `tests/fixtures/roster-review.csv`
- Create: `tests/fixtures/malformed.csv`

- [ ] **Step 1: Write the primary E2E assertions**

```ts
test("selecting both files automatically shows the receipt", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByLabel("Choose both CSV files")
    .setInputFiles([
      "tests/fixtures/swaps-reflected.csv",
      "tests/fixtures/roster-reflected.csv",
    ]);
  await expect(
    page.getByRole("heading", { name: "Roster receipt" }),
  ).toBeVisible();
  await expect(
    page.getByText("Every approved swap is reflected in this roster."),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: /run|continue|view results/i }),
  ).toHaveCount(0);
});
```

- [ ] **Step 2: Add proof matrix**

Run the success, mismatch, malformed, ambiguous-role, replacement, and
download paths at:

- phone: `390 × 844`;
- tablet: `820 × 1180`;
- desktop: `1440 × 1000`;
- both `light` and `dark` color schemes.

Assert no page overflow, no console errors, visible focus, accessible names,
one select/drop initiation action, immediate results, and the absence of
setup, login, credentials, settings, confirmation, navigation, or result-open
controls.

- [ ] **Step 3: Run and inspect**

Run: `npm run test:e2e`

Expected: every Playwright test passes and screenshots are written under
`proof/browser/`. Open and inspect every image before accepting the stage.

### Task 9: Open-source and release documentation

**Files:**

- Create: `README.md`
- Create: `LICENSE`
- Create: `SECURITY.md`
- Create: `CONTRIBUTING.md`
- Create: `CHANGELOG.md`
- Create: `docs/product/architecture-and-decisions.md`
- Create: `docs/product/monetization-hypothesis.md`
- Create: `docs/swap-roster-receipt/2026-07-27-completion.md`
- Create: `docs/handoffs/2026-07-27-codex-swap-roster-receipt.handoff.mdc`
- Create: `scripts/audit-project.mjs`

- [ ] **Step 1: Document exact behavior and limits**

Document both CSV schemas, one-way and two-way examples, all result kinds,
browser-only data handling, the two-action maximum not being relevant because
this is a file tool, the actual one-select/drop path, commands, test scope, and
the fact that `reflected` is not attendance, notification, authorization,
payroll, or legal proof.

- [ ] **Step 2: Add the project audit**

The audit must verify required files, MIT text and package metadata, forbidden
Cypress E2E paths, forbidden credential/login/settings controls, suspicious
secret shapes, generated proof boundaries, and the required minimum-interaction
copy.

- [ ] **Step 3: Run documentation and audit commands**

Run: `npm run audit:project`

Run: `npm run format:check`

Expected: both commands pass.

### Task 10: Full validation, receipt, commit, publication, and closeout

**Files:**

- Create: `proof/validation-receipt.json`
- Modify: `docs/swap-roster-receipt/2026-07-27-completion.md`
- Modify: `docs/handoffs/2026-07-27-codex-swap-roster-receipt.handoff.mdc`

- [ ] **Step 1: Run the complete local matrix**

Run: `npm ci`

Run: `npm run validate`

Run: `npm pack --dry-run`

Expected: format, lint, strict types, tests, E2E, dependency audit, secret
scan, license check, project audit, package smoke, accessibility, responsive,
and workflow proof all pass without warning suppression.

- [ ] **Step 2: Write and verify the validation receipt**

Set `tests_passed`, `secret_scan_passed`, `license_check_passed`, and
`package_install_smoke_passed` to `true`; set local workflow and browser proof
to `passed`; record exact commands, synthetic-data classification, screenshot
inspection, interaction budget, warning triage, and separate external proof
labels.

- [ ] **Step 3: Commit clean main**

Run: `git status --short`

Run: `git add` with explicit app paths.

Run: `git commit -m "feat: add swap roster receipt"`

Run: `git status --short`

Expected: clean main worktree and one exact local SHA.

- [ ] **Step 4: Publish through the authorized helper**

Invoke `codex-ai-project-github-publish.py` with the exact app path,
`swap-roster-receipt`, the committed validation receipt, and a concise
description. Verify public visibility, default branch `main`, and local/remote
SHA equality independently before calling `record-github`.

- [ ] **Step 5: Close immutable records**

Write the completed-app registry record, checkpoint an empty tested queue, call
`complete-app`, run post-learning, refresh automation memory and TOML, refresh
all handoffs, and stop only after state reads `complete` with zero next steps
and verified push.

## Self-review

- **Spec coverage:** Every claim field, input contract, one-way/two-way
  transformation, result class, minimum interaction, error, privacy, safety,
  responsive, accessibility, proof, documentation, release, publication, and
  closeout requirement maps to a task above.
- **Placeholder scan:** The plan contains no deferred implementation markers;
  every code step defines exact names, values, commands, and expected behavior.
- **Type consistency:** `Assignment`, `Finding`, `FindingKind`,
  `ReconciliationReport`, `parseCsv`, `serializeCsv`, `assignFileRoles`,
  `reconcile`, `exportReviewCsv`, and `mountApp` retain one spelling and
  responsibility across tasks.

Execution proceeds inline in this automation session because the accepted
lane requires continuous progress through the durable queue and no
`superpowers:executing-plans` package is available in the current skill
catalog.
