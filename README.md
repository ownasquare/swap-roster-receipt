# Swap Roster Receipt

Swap Roster Receipt is a local-first browser tool that checks whether approved
shift changes are reflected in a current roster. Select one roster CSV and one
swap-log CSV together; the app identifies their roles from the headers,
processes them automatically, and renders a source-linked receipt in place.

It does not approve swaps, rank or assess workers, monitor activity, calculate
pay, decide staffing, interpret policy or law, or modify a scheduling system.

## Quick start

Requirements: Node.js 20.19 or newer and npm.

```sh
npm ci
npm run dev
```

Open the local address printed by Vite, then choose both CSV exports in the one
file surface. Processing happens entirely in the browser.

For a production bundle:

```sh
npm run build
npm run preview
```

## Minimum-interaction workflow

The shortest successful path has one essential select/drop action:

1. choose the current-roster and swap-log CSV files together;
2. read the automatically rendered receipt.

The optional review-CSV download appears only after the primary result. There
is no Run, Continue, Next, confirmation, navigation, setup, account, credential,
settings, or View Results action.

## Current-roster CSV

Required headers:

```csv
employee_id,shift_date,shift_start,shift_end
E-002,2026-08-01,09:00,17:00
```

Optional `employee_name`, `role`, and `location` values are display-only and
never affect matching.

## Swap-log CSV

Required headers:

```csv
swap_id,status,swap_type,original_employee_id,replacement_employee_id,original_shift_date,original_shift_start,original_shift_end,replacement_shift_date,replacement_shift_start,replacement_shift_end
SW-100,approved,coverage,E-001,E-002,2026-08-01,09:00,17:00,,,
```

Supported statuses are `approved`, `pending`, `rejected`, and `cancelled`.
Supported types are:

- `coverage`: remove the original employee and add the replacement on the
  original shift;
- `swap`: exchange the two employees across the original and replacement
  shifts, requiring all three `replacement_shift_*` values.

Dates must be `YYYY-MM-DD`; times must use 24-hour `HH:MM`. Files are limited to
2 MB and 10,000 data rows each. Matching is exact—there is no fuzzy identity or
time tolerance.

Synthetic examples are in [`tests/fixtures`](tests/fixtures).

## Receipt meanings

| Result                        | File observation                                                   |
| ----------------------------- | ------------------------------------------------------------------ |
| `reflected`                   | Expected additions appear once and expected removals are absent    |
| `original_still_present`      | A displaced exact assignment remains                               |
| `replacement_missing`         | An expected exact assignment is absent                             |
| `duplicate_assignment`        | A relevant exact assignment appears more than once                 |
| `conflicting_approved_events` | Approved rows compete for a source assignment or destination shift |
| `uncomparable_event`          | A row lacks a safe, complete comparison contract                   |

These labels describe only the supplied files. A reflected receipt is not proof
of notification, authorization, attendance, payroll correctness, compliance,
or legal status.

## Privacy and safety

- CSV contents stay in the browser; there is no server upload, analytics,
  account, or provider connection.
- The app performs a read-only comparison and cannot change either source.
- The exception export neutralizes spreadsheet-formula prefixes.
- Use invented or de-identified fixtures in bug reports and public issues.

See [`SECURITY.md`](SECURITY.md) and the
[data contract](docs/product/data-contract-and-decisions.md).

## Development and validation

```sh
npm run format:check
npm run lint
npm run typecheck
npm test
npm run test:e2e
npm run deps:audit
npm run secrets:scan
npm run license:check
npm run audit:project
npm run build
```

`npm run test:e2e` uses Playwright only. Unit tests use Vitest. Browser proof
covers the real automatic workflow, download, replacement recovery, keyboard
focus, phone/tablet/desktop responsiveness, and automatic light/dark
appearance. All fixtures are synthetic.

Regenerate the committed screenshot matrix only when rendered behavior changes:

```sh
npm run proof:update
```

Inspect all six generated images before committing them. Ordinary
`npm run test:e2e` verifies the same responsive matrix without rewriting proof
artifacts.

## Architecture

The application is intentionally small:

- `src/domain/csv.ts` performs bounded RFC-4180-shaped parsing;
- `src/domain/schema.ts` detects file roles and validates source rows;
- `src/domain/reconcile.ts` expands approved events and compares exact roster
  assignments;
- `src/domain/export.ts` creates the optional review CSV;
- `src/app.ts` is the local browser adapter and rendered receipt;
- `tests/` separates pure Vitest coverage from Playwright E2E.

More detail is in
[`docs/product/architecture-and-decisions.md`](docs/product/architecture-and-decisions.md).

## Proof boundaries

Local tests and screenshots prove only deterministic behavior against synthetic
files. GitHub publication, when recorded, proves only public source and branch
state. Hosted, production, workforce-provider, payment, customer, usage,
revenue, and demand proof are absent.

## License

[MIT](LICENSE)
