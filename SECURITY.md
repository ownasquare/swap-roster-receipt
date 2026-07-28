# Security policy

## Supported version

Security fixes target the latest `1.x` source on `main`.

## Reporting a vulnerability

Use GitHub's private vulnerability-reporting flow for this repository. Do not
include real employee identifiers, schedules, exported workforce records,
credentials, tokens, or other sensitive data. Reproduce with the synthetic
fixtures or a minimal invented file whenever possible.

If private reporting is unavailable, open a public issue containing only a
high-level description and ask the maintainer for a private channel.

## Data handling

Swap Roster Receipt reads selected CSV files through browser APIs. It has no
backend, upload endpoint, analytics, account, credential field, storage layer,
or workforce-provider connection. Source content remains in the active page
and is discarded when the page is closed or replaced.

Downloaded exception CSV values beginning with spreadsheet-formula characters
are apostrophe-prefixed. This reduces formula execution risk but does not
replace review before opening exports in spreadsheet software.

## Scope boundaries

The tool is not an access-control, attendance, payroll, compliance, legal,
surveillance, hiring, firing, or disciplinary system. A file mismatch should be
reviewed in the authoritative scheduling system by an authorized person.
