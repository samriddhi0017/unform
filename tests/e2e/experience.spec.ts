import { expect, test, type Page } from "@playwright/test";

/**
 * Automated TEXT tests: they type into the same textarea Wispr Flow dictates
 * into. They do not test real speech input or acoustic robustness.
 */
async function say(page: Page, text: string) {
  const box = page.locator("#utterance");
  await box.fill(text);
  await page.getByRole("button", { name: "Send" }).click();
  await expect(box).toHaveValue("", { timeout: 15_000 });
}

async function start(page: Page) {
  await page.goto("/experience");
  await page.getByRole("button", { name: /Reset/ }).click();
  await page.getByRole("button", { name: /^Start/ }).click();
}

test("primary Hinglish journey with refresh persistence", async ({ page }) => {
  await start(page);
  await expect(page.getByText("Local demo")).toBeVisible();
  await expect(page.getByText(/Focus the input, activate Wispr Flow, speak, then send/)).toBeVisible();

  await say(page, "Mujhe 20,000 rupaye tak ka phone chahiye, battery achhi ho aur camera bhi decent ho.");
  const results = page.getByRole("list", { name: "Results in order" });
  await expect(results.getByRole("article")).toHaveCount(6);
  await expect(page.getByText("₹20,000 तक")).toBeVisible();

  await say(page, "Budget 25,000 kar do, lekin Samsung ke phones mat dikhana.");
  await expect(page.getByText("Samsung नहीं")).toBeVisible();
  await expect(results.getByText("Samsung", { exact: true })).toHaveCount(0);
  const first = await results.getByRole("article").nth(0).getByRole("heading").textContent();
  const third = await results.getByRole("article").nth(2).getByRole("heading").textContent();

  await say(page, "Pehle aur teesre phone ka comparison dikhao.");
  // Comparison defaults to head-to-head bars; the full spec table is one tap away.
  await page.getByRole("button", { name: /spec table/i }).click();
  const table = page.getByRole("table");
  await expect(table).toBeVisible();
  await expect(table.getByRole("columnheader").nth(1)).toContainText(first!);
  await expect(table.getByRole("columnheader").nth(2)).toContainText(third!);

  await say(page, "Processor kya hota hai?");
  await expect(page.getByRole("heading", { name: "Processor क्या होता है?" })).toBeVisible();
  await expect(table).toBeVisible();

  await say(page, "Pehla wala select karo");
  await expect(page.getByRole("heading", { name: /Order summary/ })).toBeVisible();
  await say(page, "Do chahiye");
  await expect(page.locator("dd").filter({ hasText: /^2$/ })).toBeVisible();

  await say(page, "Haan, confirm karo.");
  await expect(page.getByText("Simulated order confirmed")).toBeVisible();
  const ref = await page.getByRole("heading", { level: 2 }).filter({ hasText: /^UNF-/ }).textContent();

  await page.reload();
  await expect(page.getByRole("heading", { name: ref! })).toBeVisible();

  await say(page, "Haan, confirm karo.");
  await expect(page.getByText(/पहले ही confirm/).first()).toBeVisible();
});

test("English phrasing + touch selection + quantity buttons", async ({ page }) => {
  await start(page);
  await say(page, "I need a phone under 25k with a great camera, no Samsung please");
  const results = page.getByRole("list", { name: "Results in order" });
  await expect(results.getByRole("article").first()).toBeVisible();
  await results.getByRole("article").nth(1).getByRole("button", { name: "Select" }).click();
  await expect(page.getByRole("heading", { name: /Order summary/ })).toBeVisible();
  await page.getByRole("button", { name: "+1" }).click();
  await expect(page.locator("dd").filter({ hasText: /^2$/ })).toBeVisible();
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByRole("list", { name: "Results in order" })).toBeVisible();
});

test("no results asks before widening; ambiguous amount asks", async ({ page }) => {
  await start(page);
  await say(page, "5000 rupaye tak ka phone chahiye");
  await expect(page.getByText(/कोई फ़ोन नहीं मिला/).first()).toBeVisible();
  await expect(page.getByRole("button", { name: "हाँ" })).toBeVisible();
  await say(page, "Mujhe 20 hazaar tak ka phone chahiye");
  await say(page, "budget 25 kar do");
  await expect(page.getByText(/25,000 रुपये है\?/).first()).toBeVisible();
  await page.getByRole("button", { name: "हाँ" }).click();
  await expect(page.getByText("₹25,000 तक")).toBeVisible();
});

test("empty input does not submit", async ({ page }) => {
  await start(page);
  await expect(page.getByRole("button", { name: "Send" })).toBeDisabled();
});
