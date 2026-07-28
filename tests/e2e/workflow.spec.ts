import { expect, test } from "@playwright/test";

const roster = {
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

const swaps = {
  name: "approved-swaps.csv",
  mimeType: "text/csv",
  buffer: Buffer.from(
    [
      "swap_id,status,swap_type,original_employee_id,replacement_employee_id,original_shift_date,original_shift_start,original_shift_end,replacement_shift_date,replacement_shift_start,replacement_shift_end",
      "SW-100,approved,coverage,E-001,E-002,2026-08-01,09:00,17:00,,,",
      "SW-101,approved,coverage,E-003,E-005,2026-08-02,10:00,18:00,,,",
      "SW-102,pending,coverage,E-010,E-011,2026-08-03,08:00,16:00,,,",
    ].join("\n"),
  ),
};

test("runs automatically after the two essential files are selected", async ({
  page,
}) => {
  await page.goto("/");

  await expect(
    page.getByRole("heading", {
      level: 1,
      name: "Check approved swaps against the current roster",
    }),
  ).toBeVisible();
  await expect(page.locator('input[type="file"]')).toHaveCount(1);
  await expect(page.locator("button")).toHaveCount(0);

  await page.locator('input[type="file"]').setInputFiles([swaps, roster]);

  await expect(page.locator(".results--ready")).toContainText(
    "1 approved event needs review",
  );
  await expect(page.getByText("SW-100", { exact: false })).toHaveCount(0);
  await expect(
    page.getByRole("heading", { name: "Swap SW-101" }).first(),
  ).toBeVisible();
  await expect(page.getByText("Replacement missing")).toBeVisible();
  await expect(page.getByText("1", { exact: true })).toHaveCount(3);
  await expect(
    page.getByRole("button", { name: "Download review CSV" }),
  ).toBeVisible();
});

test("identifies file roles from headers when filenames are reversed", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator('input[type="file"]').setInputFiles([
    { ...roster, name: "looks-like-swaps.csv" },
    { ...swaps, name: "looks-like-roster.csv" },
  ]);

  await expect(
    page.getByText(
      "Compared looks-like-swaps.csv + looks-like-roster.csv locally in this browser.",
    ),
  ).toBeVisible();
  await expect(page.locator(".results--ready")).toContainText("Swap SW-101");
});

test("gives one friendly recovery action for incomplete input", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator('input[type="file"]').setInputFiles(roster);

  const error = page.getByText("Those files could not be compared.");
  await expect(error).toBeVisible();
  await expect(
    page.getByRole("link", {
      name: "Choose one roster CSV and one swap-log CSV again",
    }),
  ).toHaveAttribute("href", "#file-input");
  await expect(page.locator(".results")).not.toContainText(/error code|stack/i);
});

test("remains usable on a phone and in dark appearance", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  await page.goto("/");
  await page.locator('input[type="file"]').setInputFiles([roster, swaps]);

  await expect(page.locator(".results--ready")).toContainText(
    "1 approved event needs review",
  );
  const dimensions = await page.evaluate(() => ({
    clientWidth: document.documentElement.clientWidth,
    scrollWidth: document.documentElement.scrollWidth,
  }));
  expect(dimensions.scrollWidth).toBe(dimensions.clientWidth);
  await expect(page.locator(".task-card")).toHaveCSS(
    "background-color",
    "rgb(23, 34, 28)",
  );
});
