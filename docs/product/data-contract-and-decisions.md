# Data contract and product decisions

## Primary outcome

Given one approved-swap log and one current roster, show whether each approved
change is reflected exactly once and preserve the source rows needed to review
every mismatch.

## Input contracts

Both files are UTF-8 CSV and limited to 2 MB and 10,000 data rows.

### Current roster

Required columns:

| Column        | Meaning                                    |
| ------------- | ------------------------------------------ |
| `employee_id` | Stable identifier shared with the swap log |
| `shift_date`  | `YYYY-MM-DD` local schedule date           |
| `shift_start` | 24-hour `HH:MM` local start                |
| `shift_end`   | 24-hour `HH:MM` local end                  |

Optional `employee_name`, `role`, and `location` columns are preserved for
display only and never change matching.

### Approved-swap log

Required columns:

| Column                    | Meaning                                                           |
| ------------------------- | ----------------------------------------------------------------- |
| `swap_id`                 | Stable identifier for the change record                           |
| `status`                  | `approved`, `pending`, `rejected`, or `cancelled`                 |
| `swap_type`               | `coverage` for one-way replacement or `swap` for two-way exchange |
| `original_employee_id`    | Worker displaced from the original shift                          |
| `replacement_employee_id` | Worker expected on the original shift                             |
| `original_shift_date`     | Original shift date                                               |
| `original_shift_start`    | Original shift start                                              |
| `original_shift_end`      | Original shift end                                                |

A `swap` row additionally requires:

- `replacement_shift_date`;
- `replacement_shift_start`; and
- `replacement_shift_end`.

Names, roles, locations, approval notes, and approver fields may be preserved
for display but never affect the result.

## Exact transformation

1. Parse and validate both files without using filenames to override headers.
2. Filter event behavior by status:
   - `approved` participates in expected-state reconstruction;
   - `pending`, `rejected`, and `cancelled` are counted as skipped and make no
     expected-state change.
3. Expand `coverage` into:
   - remove original employee from the original shift;
   - add replacement employee to the original shift.
4. Expand `swap` into:
   - remove original employee from the original shift;
   - remove replacement employee from the replacement shift;
   - add replacement employee to the original shift;
   - add original employee to the replacement shift.
5. Detect conflicting approved events that compete for the same source
   assignment or create incompatible expected ownership.
6. Compare exact assignment keys with the current roster.
7. Preserve swap row and relevant roster rows in every finding.

No fuzzy name matching, time tolerance, eligibility check, schedule
optimization, attendance inference, or payroll calculation is allowed.

## Result vocabulary

- `reflected`: every expected addition exists exactly once and every expected
  removal is absent.
- `original_still_present`: a displaced assignment remains.
- `replacement_missing`: an expected assignment is absent.
- `duplicate_assignment`: an expected or displaced assignment appears more
  than once.
- `conflicting_approved_events`: approved rows cannot produce one unambiguous
  expected state.
- `uncomparable_event`: a valid row cannot be compared because its required
  paired assignment is absent or invalid.

These are file observations only. They are not compliance, attendance,
notification, authorization, payroll, disciplinary, or legal conclusions.

## Minimum-interaction decision

The complete path is:

1. select or drop both CSV files together;
2. read the automatically rendered receipt.

Both files are essential. A single multi-file surface is the shortest safe
input because the app can identify roles from the required headers. Automatic
processing is safe and unsurprising: it is local, read-only, reversible by
replacement, and performs no external write.

The following actions are intentionally absent:

- Run;
- Continue or Next;
- confirmation;
- mode selection;
- navigation;
- setup or onboarding;
- login or signup;
- credentials or API keys;
- settings;
- View Results.

The optional review-CSV download appears only after the inline primary outcome.

## Safety boundary

The app never:

- approves, denies, recommends, or executes a swap;
- ranks, scores, monitors, profiles, disciplines, hires, or fires a worker;
- determines availability, qualifications, credentials, rest, staffing
  ratios, overtime, premiums, pay, collective-bargaining terms, or law;
- sends a message, changes a roster, records attendance, or connects to a
  workforce provider.

The schedule manager remains responsible for inspecting the source evidence
and correcting or communicating through the real source system.

## Proof boundary

Local synthetic-file proof can establish only deterministic transformation,
browser behavior, accessibility, responsiveness, and package integrity.
GitHub publication can establish only public repository and push state.
Hosted, production, provider, payment, buyer, usage, retention, revenue, and
demand proof remain separate and absent.
