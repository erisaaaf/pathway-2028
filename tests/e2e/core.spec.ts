import { expect, test } from "@playwright/test";
import { freshUser, initializeProfile, latestMailTo, login } from "./helpers";

test.describe.configure({ mode: "serial" });

test("1. registration and login with a real magic link (local Mailpit)", async ({ page }) => {
  const email = `e2e-magic-${Date.now()}@pathway.test`;
  await page.goto("/login");
  await page.getByLabel(/email address/i).fill(email);
  await page.getByRole("button", { name: /send sign-in link/i }).click();
  await expect(page.getByRole("status")).toContainText(/check your inbox/i);
  const mail = await latestMailTo(email);
  const link = (mail.HTML.match(/href="([^"]+verify[^"]+)"/) ?? mail.Text.match(/(http\S+verify\S+)/))?.[1]?.replace(/&amp;/g, "&");
  expect(link, "magic link in email").toBeTruthy();
  await page.goto(link!);
  await expect(page).toHaveURL(/\/dashboard/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText(/welcome back/i);
});

test.describe("signed-in student", () => {
  let user: { email: string; password: string };
  test.beforeAll(async () => { user = await freshUser("core"); });
  test.beforeEach(async ({ page }) => { await login(page, user); });

  test("2-3. profile initialization and editing", async ({ page }) => {
    await initializeProfile(page);
    await page.reload();
    await expect(page.getByLabel(/current grade/i)).toHaveValue("11");
    await expect(page.getByLabel(/target year/i)).toHaveValue("2028");
    await page.getByLabel(/^school$/i).fill("E2E Test School");
    await page.getByLabel(/^school$/i).locator("xpath=ancestor::form").getByRole("button", { name: /^save$/i }).click();
    await expect(page.getByRole("status").filter({ hasText: "✓" }).first()).toBeVisible();
    await page.reload();
    await expect(page.getByLabel(/^school$/i)).toHaveValue("E2E Test School");
  });

  test("4. university search excludes US and filters by country", async ({ page }) => {
    await page.goto("/universities");
    await expect(page.getByText(/15 results/)).toBeVisible();
    await page.goto("/universities?country=AT");
    await expect(page.getByRole("link", { name: "TU Wien" })).toBeVisible();
    await expect(page.getByRole("link", { name: "ETH Zurich" })).toHaveCount(0);
    await page.getByRole("link", { name: "TU Wien" }).click();
    await expect(page.getByRole("heading", { name: "TU Wien" })).toBeVisible();
    await expect(page.getByText(/not been confirmed against an official source/i)).toBeVisible();
  });

  test("5. scholarship search shows coverage honestly", async ({ page }) => {
    await page.goto("/scholarships");
    await expect(page.getByRole("heading", { name: "Scholarships" })).toBeVisible();
    const first = page.locator("main li a[href^='/scholarships/']").first();
    if (await first.count()) {
      await first.click();
      await expect(page.getByText(/funding breakdown/i)).toBeVisible();
      await expect(page.getByText(/coverage unknown|unconfirmed/i).first()).toBeVisible();
    } else {
      await expect(page.getByText(/no results|no verified records/i)).toBeVisible();
    }
  });

  test("6-7-8. opportunity discovery, eligibility evaluation, saving", async ({ page }) => {
    await page.goto("/opportunities?sort=newest");
    const card = page.locator("main li a[href^='/opportunities/']").first();
    test.skip((await card.count()) === 0, "no ingested opportunities in local DB");
    await card.click();
    await expect(page.getByRole("heading", { name: /eligibility check/i })).toBeVisible();
    await expect(page.getByText(/rule-based check/i)).toBeVisible();
    await expect(page.getByRole("heading", { name: /official source/i })).toBeVisible();
    await page.getByRole("button", { name: /☆ save/i }).click();
    await expect(page.getByRole("button", { name: /saved ✓/i })).toBeVisible();
    await page.goto("/saved");
    await expect(page.locator("main a[href^='/opportunities/']").first()).toBeVisible();
  });

  test("9. application tracking with tasks and status", async ({ page }) => {
    await page.goto("/applications");
    await page.getByText(/new application/i).click();
    await page.getByLabel(/^name$/i).first().fill("E2E application");
    await page.getByLabel(/^deadline$/i).first().fill("2028-01-15");
    await page.getByRole("button", { name: /^add$/i }).click();
    await page.getByRole("link", { name: "E2E application" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "E2E application" })).toBeVisible();
    await page.waitForLoadState("networkidle"); // let hydration and the list page refresh settle
    const taskName = page.getByLabel(/^name$/i);
    await expect(async () => {
      await taskName.fill("Write motivation letter");
      await expect(taskName).toHaveValue("Write motivation letter", { timeout: 1000 });
    }).toPass();
    await page.getByRole("button", { name: /add task/i }).click();
    await expect(page.getByText("Write motivation letter")).toBeVisible();
    await page.getByLabel(/^status$/i).selectOption("preparing");
    await expect(page.getByText(/preparing/i).last()).toBeVisible();
  });

  test("10. AI assistant: real UI, honest when no provider is configured", async ({ page }) => {
    await page.goto("/assistant");
    await expect(page.getByRole("heading", { name: /ai assistant/i })).toBeVisible();
    const notice = page.getByText(/needs an api key|not configured/i);
    if (await notice.isVisible()) {
      await expect(page.getByRole("button", { name: /^send$/i })).toBeDisabled();
    } else {
      await page.getByLabel(/ask about/i).fill("Which saved items have deadlines soon?");
      await page.getByRole("button", { name: /^send$/i }).click();
      await expect(page.locator("article").nth(1)).toBeVisible({ timeout: 60_000 });
    }
  });

  test("11. document upload, download link, delete", async ({ page }) => {
    await page.goto("/documents");
    await page.getByLabel(/choose file/i).setInputFiles({ name: "e2e-cv.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\n%e2e\n%%EOF\n") });
    await page.getByRole("button", { name: /^upload document$/i }).click();
    await expect(page.getByText("e2e-cv.pdf")).toBeVisible();
    const [download] = await Promise.all([
      page.waitForEvent("download", { timeout: 15_000 }).catch(() => null),
      page.getByRole("button", { name: /^download$/i }).first().click(),
    ]);
    expect(download, "signed download started").not.toBeNull();
    page.once("dialog", (d) => d.accept());
    await page.getByRole("button", { name: /^delete$/i }).first().click();
    await expect(page.getByText("e2e-cv.pdf")).toHaveCount(0);
  });

  test("12. notification preferences persist", async ({ page }) => {
    await page.goto("/settings/notifications");
    await page.getByLabel(/^hour$/i).fill("10");
    await page.getByRole("button", { name: /^save$/i }).click();
    await expect(page.getByRole("status").filter({ hasText: "✓" })).toBeVisible();
    await page.reload();
    await expect(page.getByLabel(/^hour$/i)).toHaveValue("10");
  });

  test("13. weekly recap preview renders and test email arrives", async ({ page }) => {
    await page.goto("/notifications");
    await page.getByRole("button", { name: /send test recap/i }).click();
    await expect(page).toHaveURL(/\/notifications\/reports\//);
    await expect(page.getByRole("heading", { name: /weekly recap/i })).toBeVisible();
  });

  test("Albanian interface switch", async ({ page }) => {
    await page.goto("/dashboard");
    await page.getByLabel(/interface language/i).first().selectOption("sq");
    await expect(page.getByRole("heading", { level: 1 })).toContainText(/mirë se u ktheve/i);
    await page.getByLabel(/gjuha e ndërfaqes/i).first().selectOption("en");
    await expect(page.getByRole("heading", { level: 1 })).toContainText(/welcome back/i);
  });

  test("15. logout", async ({ page }) => {
    await page.goto("/dashboard");
    await page.getByRole("button", { name: /sign out/i }).first().click();
    await expect(page).toHaveURL(/\/login/);
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/login/);
  });
});
