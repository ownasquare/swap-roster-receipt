# Swap Roster Receipt completion record

Date: 2026-07-27

Claim: `20260727T180113-0700-lane12-swap-roster-receipt`

Lane: 12 — People and workforce operations

## Delivered outcome

A local-first browser tool accepts a current-roster CSV and approved-swap log,
replays one-way coverage and two-way exchange events, and shows whether each
comparable approved change is reflected in the roster. Review findings retain
the exact swap and roster source rows, and an optional formula-safe CSV can be
downloaded after the inline result.

## Interaction budget

Shortest successful path: choose/drop both files together, then read the
automatically rendered result. The one select/drop action is essential because
the comparison needs both source records. The optional exception download is
not required for the primary outcome.

No Run, Continue, Next, confirmation, navigation, result-opening, setup,
onboarding, login, credential, settings, or theme action exists.

## Validation evidence

- Environment: macOS, Node v23.6.0, npm 11.6.0, Playwright 1.62.0.
- Unit tests: 14/14 passed.
- Playwright E2E: 9/9 passed.
- Browser paths: automatic role detection, reflected and review receipts,
  malformed/ambiguous replacement recovery, exception download, keyboard
  focus, live regions, forbidden-control absence, and horizontal-overflow
  checks passed.
- Screenshot inspection: final phone, tablet, and desktop images in light and
  dark appearance were individually inspected. A visible skip-link artifact in
  full-page capture and dark-surface contrast defect were fixed, regenerated,
  and re-inspected; the final six passed. Regeneration is now explicit through
  `npm run proof:update`, so ordinary E2E cannot dirty a clean worktree through
  harmless raster-byte variance.
- Runtime integrity: no browser console or page errors.
- Data integrity: invented fixtures only; no real employee or schedule data.
- Warning triage: conflicting inherited terminal-color variables are removed
  only for the Playwright child process; the final validation output is clean
  and no warning is suppressed.
- Browser proof: `proof/browser-proof.json`.
- `npm ci`: passed with zero vulnerabilities.
- `npm run validate`: passed, including format, lint, strict types, 14 Vitest
  tests, 9 Playwright tests, dependency audit, secret scan, MIT check, and
  project-policy audit.
- `npm run build`: passed.
- `npm pack --dry-run`: passed with 47 intended source, documentation, proof,
  and synthetic-fixture files.
- Release receipt: `proof/validation-receipt.json`.

## Commit evidence

- App path:
  `/Users/fortunevieyra/Documents/Github/ai-projects/factory-apps/lane-12/swap-roster-receipt`
- Branch: `main`
- Validated source commit:
  `439cc19808e5969cffda119ce00262b407beb9f5`.
- Source commit paths: 50 repository files covering application source, tests,
  scripts, open-source documentation, product decisions, completion and
  handoff records, synthetic fixtures, screenshots, lockfile, and validation
  receipt.
- Validation commands: `npm ci`, `npm run proof:update`, `npm run validate`,
  `npm run build`, `npm pack --dry-run`, and `git diff --cached --check`.
- The post-commit smoke exposed nondeterministic browser PNG bytes; the
  evidence follow-up makes screenshot regeneration explicit, records the final
  inspected hash, reruns the full validation suite, and must pass a clean-tree
  check before publication.
- The exact final evidence-follow-up SHA is recorded by the scoped publisher,
  lane state, and immutable completed-app record because this file cannot
  contain the SHA of the commit that contains its own final-SHA update.
- First clean publication commit:
  `7ed95dc5085801aaa91d73617e161143d89557be`.

## Push evidence

- Repository:
  `https://github.com/ownasquare/swap-roster-receipt`
- Visibility: public.
- Default branch: `main`.
- First verified local SHA:
  `7ed95dc5085801aaa91d73617e161143d89557be`.
- First verified remote SHA:
  `7ed95dc5085801aaa91d73617e161143d89557be`.
- Publisher readback: repository creation, public visibility, default branch,
  local/remote equality, and Pages-disabled metadata passed.
- Independent public API readback: repository metadata and `commits/main`
  returned the same SHA.
- The exact final evidence-only follow-up SHA is recorded by the second scoped
  publisher receipt, lane state, and immutable completed-app record.

## Proof labels

- Local proof: passed.
- GitHub publication proof: passed for public `main`; final evidence follow-up
  readback pending.
- Hosted proof: not run.
- Production proof: not run.
- Provider proof: not run.
- Payment proof: not run.
- Demand proof: current public pain evidence only; no customer, usage,
  retention, or revenue proof.

## Safety boundary

The app makes file observations only. It does not approve or execute swaps,
score, rank, monitor, discipline, hire, or fire workers, infer attendance,
calculate payroll, decide qualifications or staffing, interpret policy or law,
send messages, or modify a roster.
