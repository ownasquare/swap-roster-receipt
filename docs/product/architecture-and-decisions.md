# Architecture and decisions

## System shape

Swap Roster Receipt is a static TypeScript browser application built with Vite.
The runtime has no server component. Selected files are read into memory,
parsed, reconciled, rendered, and optionally exported through browser APIs.

```text
two local CSV files
        |
        v
bounded CSV parser
        |
        v
header role detection + row validation
        |
        v
approved event expansion + conflict isolation
        |
        v
exact current-roster comparison
        |
        +--> inline source-linked receipt
        |
        +--> optional review CSV
```

## Module boundaries

### `src/domain/csv.ts`

- removes a UTF-8 BOM;
- handles quoted commas, escaped quotes, LF, and CRLF;
- rejects malformed quote structure, duplicate headers, uneven rows, files
  above 2 MB, and inputs above 10,000 data rows;
- preserves original header text and source row numbers.

### `src/domain/schema.ts`

- canonicalizes a small documented alias set;
- identifies roster and swap roles only from required header sets;
- rejects ambiguous roles rather than relying on filenames;
- validates exact ISO dates, 24-hour times, supported statuses and types;
- preserves invalid approved rows as reviewable source issues.

### `src/domain/reconcile.ts`

- expands coverage into one removal and one addition;
- expands a two-way swap into two removals and two additions;
- excludes pending, rejected, and cancelled rows from expected-state changes;
- isolates duplicate IDs, reused source assignments, and incompatible
  destination ownership before comparison;
- groups the current roster by exact employee/date/start/end keys;
- returns stable factual findings with swap and roster row references.

### `src/domain/export.ts`

- emits only review findings with a stable seven-column contract;
- follows CSV quoting rules;
- apostrophe-prefixes values that could begin spreadsheet formulas;
- creates the download locally through a temporary object URL.

### `src/app.ts`

- exposes one multi-file picker/drop surface;
- automatically processes exactly two role-detectable files;
- renders progress, receipt, or one-sentence recovery in place;
- keeps the optional download subordinate to the visible primary result;
- sets user-derived strings only through `textContent`.

## Key decisions

### Exact identifiers, not fuzzy matching

Employee names are unsafe identity keys and can be duplicated or changed.
Matching uses only the stable `employee_id` and exact shift fields declared in
both exports. A missing shared ID remains a mismatch instead of being guessed.

### Event replay before roster comparison

A row does not merely assert a replacement. It describes removals and
additions. Expanding these actions first makes one-way coverage and two-way
exchanges testable under one model and exposes conflicts before they can
produce a misleading receipt.

### Conflicts are isolated, not resolved

The app has no authority or context to decide which approved row wins.
Overlapping approved events become `conflicting_approved_events` findings and
do not participate in ordinary reflected/mismatch classification.

### Invalid roster rows are visible

Rows without an exact identity and valid shift are excluded from the assignment
index and counted in a warning. The receipt tells the user to correct them
before relying on the comparison.

### Automatic processing is safe

Processing is local, read-only, and reversible by file replacement, so a
separate Run or confirmation action would be redundant. The file pair is the
only essential input; results render immediately.

### No framework or backend

The app needs no server state or component framework. Plain DOM code keeps the
runtime and dependency surface small while pure domain modules remain
independently testable.

## Failure behavior

Expected input errors use one plain-language sentence with one recovery action
back to the existing file picker. Unknown failures use a bounded generic
sentence. The UI never shows stack traces, codes, or source data.

## Testing strategy

- Vitest covers parser, schema, replay, result classes, conflict handling, and
  export safety.
- Playwright covers the compiled browser behavior, automatic processing,
  download, malformed and ambiguous replacement recovery, keyboard focus,
  interaction exclusions, console/page errors, viewport overflow, and six
  responsive light/dark screenshots.
- `npm run proof:update` is the only command that rewrites proof screenshots;
  ordinary E2E validation exercises the same viewport and color-scheme matrix
  without introducing raster-byte churn into a clean worktree.
- All data is invented. No provider or real workforce system participates.

## Proof boundary

Local validation proves only the code and synthetic-file behavior. It cannot
prove source-system correctness, employee notification, attendance, pay,
policy, law, customer demand, or operational use.
