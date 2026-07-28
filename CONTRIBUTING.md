# Contributing

Thank you for improving Swap Roster Receipt.

## Before changing code

1. Keep the product local, credential-free, and read-only.
2. Preserve the exact file-observation vocabulary and source-row evidence.
3. Do not add employee scoring, surveillance, inferred attendance, staffing or
   pay decisions, swap approval, employment actions, or legal conclusions.
4. Keep the shortest successful workflow to the one essential two-file
   selection followed by the automatic result. Any extra interaction must be
   essential, documented, and tested.
5. Never include real workforce data in commits, tests, screenshots, or issues.

## Local checks

```sh
npm ci
npm run format
npm run validate
npm run build
npm run proof:update
```

Vitest covers pure TypeScript transformations. Playwright is the only E2E test
runner. Do not add Cypress E2E.

## Pull requests

Keep changes focused and explain:

- which file contract or result behavior changed;
- the safety and privacy impact;
- why any new interaction is necessary;
- the unit and browser evidence;
- whether screenshots were regenerated and inspected.

Update the data contract, architecture record, changelog, and completion
evidence whenever observable behavior changes. `proof:update` rewrites the six
committed responsive screenshots; inspect every regenerated image before
staging it.
