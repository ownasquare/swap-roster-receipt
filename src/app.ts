import { parseCsv } from "./domain/csv";
import { downloadCsv, reportToCsv } from "./domain/export";
import { reconcileRoster } from "./domain/reconcile";
import {
  assignFileRoles,
  parseRosterTable,
  parseSwapTable,
} from "./domain/schema";
import {
  FriendlyInputError,
  type Finding,
  type FindingKind,
  type ReconciliationReport,
} from "./domain/types";

const FINDING_LABELS: Record<FindingKind, string> = {
  reflected: "Reflected",
  original_still_present: "Original still present",
  replacement_missing: "Replacement missing",
  duplicate_assignment: "Duplicate assignment",
  conflicting_approved_events: "Conflicting approved events",
  uncomparable_event: "Uncomparable event",
};

const reviewKinds = new Set<FindingKind>([
  "original_still_present",
  "replacement_missing",
  "duplicate_assignment",
  "conflicting_approved_events",
  "uncomparable_event",
]);

function element<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function iconMarkup(): string {
  return `
    <svg aria-hidden="true" viewBox="0 0 48 48" role="img">
      <path d="M12 12h24v24H12z" fill="none" stroke="currentColor" stroke-width="3" rx="6"/>
      <path d="M17 20h14M17 27h9" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="3"/>
      <path d="m29 31 3 3 6-8" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="3"/>
    </svg>
  `;
}

function renderFinding(finding: Finding): HTMLElement {
  const article = element(
    "article",
    `finding finding--${finding.kind === "reflected" ? "clear" : "review"}`,
  );
  const headingRow = element("div", "finding__heading");
  const badge = element(
    "span",
    `badge badge--${finding.kind === "reflected" ? "clear" : "review"}`,
    FINDING_LABELS[finding.kind],
  );
  const title = element("h3", undefined, `Swap ${finding.swapId}`);
  headingRow.append(badge, title);

  const source = element(
    "p",
    "finding__source",
    `Swap row ${finding.swapRow}${
      finding.rosterRows.length > 0
        ? ` · Roster row${finding.rosterRows.length === 1 ? "" : "s"} ${finding.rosterRows.join(", ")}`
        : ""
    }`,
  );
  const summary = element("p", "finding__summary", finding.summary);
  const comparison = element("dl", "comparison");
  const expectedLabel = element("dt", undefined, "Expected");
  const expected = element("dd", undefined, finding.expected);
  const observedLabel = element("dt", undefined, "Observed");
  const observed = element("dd", undefined, finding.observed);
  comparison.append(expectedLabel, expected, observedLabel, observed);
  article.append(headingRow, source, summary, comparison);
  return article;
}

function renderReport(
  container: HTMLElement,
  report: ReconciliationReport,
  fileNames: string[],
): void {
  container.replaceChildren();
  container.className = "results results--ready";

  const header = element("div", "results__header");
  const titleGroup = element("div");
  const eyebrow = element("p", "eyebrow", "Roster receipt");
  const title = element(
    "h2",
    undefined,
    report.counts.reviewEvents === 0
      ? "Every comparable approved swap is reflected"
      : `${report.counts.reviewEvents} approved ${
          report.counts.reviewEvents === 1 ? "event needs" : "events need"
        } review`,
  );
  const source = element(
    "p",
    "results__source",
    `Compared ${fileNames.join(" + ")} locally in this browser.`,
  );
  titleGroup.append(eyebrow, title, source);
  header.append(titleGroup);

  const reviewFindings = report.findings.filter((finding) =>
    reviewKinds.has(finding.kind),
  );
  if (reviewFindings.length > 0) {
    const download = element(
      "button",
      "download-button",
      "Download review CSV",
    );
    download.type = "button";
    download.addEventListener("click", () => {
      downloadCsv("swap-roster-review.csv", reportToCsv(report));
    });
    header.append(download);
  }

  const summary = element("div", "summary-grid");
  const metrics: Array<[string, number]> = [
    ["Approved", report.counts.approvedEvents],
    ["Reflected", report.counts.reflectedEvents],
    ["Need review", report.counts.reviewEvents],
    ["Skipped", report.counts.skippedEvents],
  ];
  for (const [label, value] of metrics) {
    const metric = element("div", "metric");
    metric.append(
      element("strong", undefined, String(value)),
      element("span", undefined, label),
    );
    summary.append(metric);
  }

  const note = element(
    "p",
    "scope-note",
    "This receipt compares only the two supplied files. It does not approve swaps, assess workers, calculate pay, or change a roster.",
  );

  const list = element("div", "finding-list");
  if (reviewFindings.length > 0) {
    list.append(
      element(
        "h2",
        "section-title",
        `Review ${reviewFindings.length} file observation${
          reviewFindings.length === 1 ? "" : "s"
        }`,
      ),
    );
    reviewFindings.forEach((finding) => list.append(renderFinding(finding)));
  } else {
    const clear = element("div", "clear-state");
    clear.append(
      element("span", "clear-state__mark", "✓"),
      element(
        "p",
        undefined,
        "No roster mismatch was found for the comparable approved events.",
      ),
    );
    list.append(clear);
  }

  if (report.rosterIssues.length > 0) {
    const issue = element(
      "p",
      "row-warning",
      `${report.rosterIssues.length} invalid roster row${
        report.rosterIssues.length === 1 ? " was" : "s were"
      } excluded; correct ${
        report.rosterIssues.length === 1 ? "it" : "them"
      } before relying on this receipt.`,
    );
    list.append(issue);
  }

  container.append(header, summary, note, list);
  container.focus();
}

function renderError(container: HTMLElement, message: string): void {
  container.replaceChildren();
  container.className = "results results--error";
  const box = element("div", "error-box");
  box.append(
    element("strong", undefined, "Those files could not be compared."),
    element("p", undefined, message),
    element(
      "a",
      "error-box__action",
      "Choose one roster CSV and one swap-log CSV again",
    ),
  );
  const recovery = box.querySelector<HTMLAnchorElement>("a");
  if (recovery) recovery.href = "#file-input";
  container.append(box);
  container.focus();
}

export function createApp(root: HTMLElement): void {
  root.innerHTML = `
    <div class="shell">
      <header class="hero">
        <div class="brand-mark">${iconMarkup()}</div>
        <p class="eyebrow">Swap Roster Receipt</p>
        <h1>Check approved swaps against the current roster</h1>
        <p class="hero__copy">Choose both CSV exports together. The receipt identifies each file by its headers, compares exact employee IDs and shift times, and appears automatically.</p>
      </header>

      <section class="task-card" aria-labelledby="file-heading">
        <div class="task-card__heading">
          <div>
            <p class="eyebrow">Two files · one local check</p>
            <h2 id="file-heading">Current roster + swap log</h2>
          </div>
          <span class="privacy-pill">Stays in your browser</span>
        </div>

        <label class="drop-zone" for="file-input">
          <input id="file-input" name="files" type="file" accept=".csv,text/csv" multiple />
          <span class="drop-zone__icon" aria-hidden="true">⇧</span>
          <strong>Choose or drop both CSV files</strong>
          <span>Up to 2 MB and 10,000 rows per file</span>
        </label>

        <div class="selection" aria-live="polite">
          <span class="selection__status">Waiting for one roster and one swap log</span>
        </div>
      </section>

      <section class="results" tabindex="-1" aria-live="polite" aria-label="Roster receipt"></section>

      <footer>
        <p>Exact IDs, dates, and 24-hour times only. No data leaves this device.</p>
      </footer>
    </div>
  `;

  const input = root.querySelector<HTMLInputElement>("#file-input");
  const zone = root.querySelector<HTMLElement>(".drop-zone");
  const status = root.querySelector<HTMLElement>(".selection__status");
  const results = root.querySelector<HTMLElement>(".results");

  if (!input || !zone || !status || !results) {
    throw new Error("App shell did not initialize.");
  }

  let runId = 0;

  const processFiles = async (files: File[]) => {
    const currentRun = (runId += 1);
    results.replaceChildren();
    results.className = "results";

    if (files.length !== 2) {
      status.textContent = `${files.length} file${
        files.length === 1 ? "" : "s"
      } selected`;
      renderError(
        results,
        "Choose exactly one current-roster CSV and one swap-log CSV together.",
      );
      return;
    }

    if (files.some((file) => !file.name.toLocaleLowerCase().endsWith(".csv"))) {
      status.textContent = "Unsupported file selected";
      renderError(results, "Both selected files need to be CSV exports.");
      return;
    }

    status.textContent = `Reading ${files.map((file) => file.name).join(" + ")}…`;
    zone.classList.add("drop-zone--working");

    try {
      const texts = await Promise.all(files.map((file) => file.text()));
      if (currentRun !== runId) return;
      const tables = files.map((file, index) =>
        parseCsv(file.name, texts[index] ?? ""),
      );
      const roles = assignFileRoles(tables);
      const report = reconcileRoster(
        parseRosterTable(roles.roster),
        parseSwapTable(roles.swaps),
      );
      status.textContent = `Compared ${roles.roster.fileName} + ${roles.swaps.fileName}`;
      renderReport(results, report, [
        roles.roster.fileName,
        roles.swaps.fileName,
      ]);
    } catch (error) {
      if (currentRun !== runId) return;
      const message =
        error instanceof FriendlyInputError
          ? error.message
          : "The files could not be read; export them again and choose both files.";
      status.textContent = "Ready for corrected files";
      renderError(results, message);
    } finally {
      if (currentRun === runId) zone.classList.remove("drop-zone--working");
    }
  };

  input.addEventListener("change", () => {
    void processFiles(Array.from(input.files ?? []));
  });

  for (const eventName of ["dragenter", "dragover"]) {
    zone.addEventListener(eventName, (event) => {
      event.preventDefault();
      zone.classList.add("drop-zone--active");
    });
  }

  for (const eventName of ["dragleave", "drop"]) {
    zone.addEventListener(eventName, (event) => {
      event.preventDefault();
      zone.classList.remove("drop-zone--active");
    });
  }

  zone.addEventListener("drop", (event) => {
    const files = Array.from(event.dataTransfer?.files ?? []);
    void processFiles(files);
  });
}
