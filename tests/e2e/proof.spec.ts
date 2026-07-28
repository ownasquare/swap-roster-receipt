import { access, readFile } from "node:fs/promises";

import { expect, test, type Page } from "@playwright/test";

const reviewRoster = {
  name: "current-roster.csv",
  mimeType: "text/csv",
  buffer: Buffer.from(
    [
      "employee_id,shift_date,shift_start,shift_end",
      "E-002,2026-08-01,09:00,17:00",
      "E-003,2026-08-02,10:00,18:00",
    ].join("\n"),
  ),
};

const reviewSwaps = {
  name: "approved-swaps.csv",
  mimeType: "text/csv",
  buffer: Buffer.from(
    [
      "swap_id,status,swap_type,original_employee_id,replacement_employee_id,original_shift_date,original_shift_start,original_shift_end,replacement_shift_date,replacement_shift_start,replacement_shift_end",
      "SW-100,approved,coverage,E-001,E-002,2026-08-01,09:00,17:00,,,",
      "SW-101,approved,coverage,E-003,E-005,2026-08-02,10:00,18:00,,,",
    ].join("\n"),
  ),
};

const reflectedRoster = {
  ...reviewRoster,
  buffer: Buffer.from(
    [
      "employee_id,shift_date,shift_start,shift_end",
      "E-002,2026-08-01,09:00,17:00",
    ].join("\n"),
  ),
};

const reflectedSwaps = {
  ...reviewSwaps,
  buffer: Buffer.from(
    [
      "swap_id,status,swap_type,original_employee_id,replacement_employee_id,original_shift_date,original_shift_start,original_shift_end,replacement_shift_date,replacement_shift_start,replacement_shift_end",
      "SW-100,approved,coverage,E-001,E-002,2026-08-01,09:00,17:00,,,",
    ].join("\n"),
  ),
};

function monitorRuntime(page: Page): string[] {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("pageerror", (error) => errors.push(error.message));
  return errors;
}

async function loadReview(page: Page): Promise<void> {
  await page.goto("/");
  await page
    .locator('input[type="file"]')
    .setInputFiles([reviewRoster, reviewSwaps]);
  await expect(page.locator(".results--ready")).toContainText(
    "1 approved event needs review",
  );
}

test("captures the responsive light and dark proof matrix", async ({
  page,
}) => {
  const errors = monitorRuntime(page);
  const updateScreenshots = process.env.UPDATE_PROOF_SCREENSHOTS === "1";
  const viewports = [
    { name: "phone", width: 390, height: 844 },
    { name: "tablet", width: 768, height: 1024 },
    { name: "desktop", width: 1440, height: 1000 },
  ] as const;

  for (const viewport of viewports) {
    for (const scheme of ["light", "dark"] as const) {
      await page.setViewportSize({
        width: viewport.width,
        height: viewport.height,
      });
      await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" });
      await loadReview(page);
      await expect(page.locator("html")).toHaveJSProperty(
        "scrollWidth",
        viewport.width,
      );
      const screenshotPath = `proof/screenshots/${viewport.name}-${scheme}-review.png`;
      if (updateScreenshots) {
        await page.screenshot({
          path: screenshotPath,
          fullPage: true,
        });
      } else {
        await access(screenshotPath);
      }
    }
  }

  expect(errors).toEqual([]);
});

test("renders a reflected receipt without a separate result action", async ({
  page,
}) => {
  const errors = monitorRuntime(page);
  await page.goto("/");
  await expect(page.locator("button")).toHaveCount(0);
  await page
    .locator('input[type="file"]')
    .setInputFiles([reflectedRoster, reflectedSwaps]);

  const results = page.locator(".results--ready");
  await expect(results).toContainText(
    "Every comparable approved swap is reflected",
  );
  await expect(results).toContainText(
    "No roster mismatch was found for the comparable approved events.",
  );
  await expect(page.locator("button")).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("downloads a source-linked review CSV after the inline result", async ({
  page,
}) => {
  await loadReview(page);
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download review CSV" }).click();
  const download = await downloadPromise;
  const path = await download.path();

  expect(download.suggestedFilename()).toBe("swap-roster-review.csv");
  expect(path).not.toBeNull();
  const csv = await readFile(path!, "utf8");
  expect(csv).toContain("replacement_missing,SW-101,3");
  expect(csv).toContain("original_still_present,SW-101,3");
  expect(csv).toContain("roster_rows");
});

test("recovers from malformed and ambiguous files by replacement", async ({
  page,
}) => {
  await page.goto("/");
  const input = page.locator('input[type="file"]');
  await input.setInputFiles([
    reviewRoster,
    {
      name: "broken-swaps.csv",
      mimeType: "text/csv",
      buffer: Buffer.from('swap_id,status\n"unfinished,approved\n'),
    },
  ]);
  await expect(page.locator(".results--error")).toContainText(
    "unfinished quoted cell",
  );

  await input.setInputFiles([
    reviewRoster,
    { ...reviewRoster, name: "copy.csv" },
  ]);
  await expect(page.locator(".results--error")).toContainText(
    "one current-roster CSV and one swap-log CSV",
  );

  await input.setInputFiles([reviewRoster, reviewSwaps]);
  await expect(page.locator(".results--ready")).toContainText(
    "1 approved event needs review",
  );
});

test("exposes a keyboard-focusable single input with named live regions", async ({
  page,
}) => {
  await page.goto("/");
  await page.keyboard.press("Tab");
  await expect(page.locator(".skip-link")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.locator('input[type="file"]')).toBeFocused();
  await expect(
    page.getByLabel("Choose or drop both CSV files", { exact: false }),
  ).toHaveCount(1);
  await expect(page.locator('.selection[aria-live="polite"]')).toHaveCount(1);
  await expect(page.locator('.results[aria-live="polite"]')).toHaveCount(1);
  await expect(page.locator("select")).toHaveCount(0);
  await expect(page.locator('input[type="password"]')).toHaveCount(0);
});
