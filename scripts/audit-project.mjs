import {
  fileExists,
  listProjectFiles,
  readProjectText,
} from "./project-files.mjs";

const requiredFiles = [
  "CHANGELOG.md",
  "CONTRIBUTING.md",
  "LICENSE",
  "README.md",
  "SECURITY.md",
  "docs/product/architecture-and-decisions.md",
  "docs/product/data-contract-and-decisions.md",
  "docs/product/monetization-hypothesis.md",
  "docs/swap-roster-receipt/2026-07-27-completion.md",
  "docs/handoffs/2026-07-27-codex-swap-roster-receipt.handoff.mdc",
  "tests/e2e/workflow.spec.ts",
];

const missing = [];
for (const file of requiredFiles) {
  if (!(await fileExists(file))) missing.push(file);
}

const files = await listProjectFiles();
const forbidden = files.filter(
  (file) =>
    /cypress/i.test(file) &&
    (file.includes("/e2e/") || file.endsWith("cypress.config.ts")),
);

const appSource = await readProjectText("src/app.ts");
const lowerSource = appSource.toLocaleLowerCase();
const forbiddenInterfaceTerms = [
  'type="password"',
  "<select",
  "api key",
  "sign up",
  "signup",
  "log in",
  "login",
  "view results",
];
const interfaceViolations = forbiddenInterfaceTerms.filter((term) =>
  lowerSource.includes(term),
);

if (!appSource.includes('type="file"') || !appSource.includes("multiple")) {
  interfaceViolations.push("single multi-file input is absent");
}
if (!appSource.includes("Promise.all(files.map")) {
  interfaceViolations.push("automatic processing path is absent");
}

const packageJson = JSON.parse(await readProjectText("package.json"));
const scriptFailures = [];
if (
  packageJson.scripts?.["test:e2e"] !== "playwright test" &&
  packageJson.scripts?.["test:e2e"] !== "node scripts/run-playwright.mjs"
) {
  scriptFailures.push(
    "test:e2e must use Playwright directly or through the scoped runner",
  );
}
if (
  packageJson.scripts?.["test:component"]?.includes("cypress run") === false
) {
  scriptFailures.push("invalid Cypress component command");
}

const failures = [
  ...missing.map((file) => `missing required file: ${file}`),
  ...forbidden.map((file) => `forbidden Cypress E2E artifact: ${file}`),
  ...interfaceViolations.map((term) => `interface contract violation: ${term}`),
  ...scriptFailures,
];

if (failures.length > 0) {
  throw new Error(`Project audit failed:\n${failures.join("\n")}`);
}

console.log(
  "Project audit passed: required artifacts, Playwright E2E, and minimum-interaction interface are present.",
);
