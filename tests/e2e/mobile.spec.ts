import { expect, test } from "@playwright/test";
import { freshUser, login } from "./helpers";

test("14. mobile navigation: bottom bar, More menu, no horizontal scroll", async ({ page }) => {
  const user = await freshUser("mobile");
  await login(page, user);
  const quick = page.getByRole("navigation", { name: "Quick" });
  await expect(quick).toBeVisible();
  await quick.getByRole("link", { name: /explore/i }).click();
  await expect(page).toHaveURL(/\/opportunities/);
  await page.getByRole("button", { name: /more/i }).click();
  await page.getByRole("navigation", { name: /more/i }).getByRole("link", { name: /my roadmap/i }).click();
  await expect(page).toHaveURL(/\/roadmap/);
  for (const path of ["/dashboard", "/universities", "/scholarships", "/opportunities", "/applications", "/roadmap", "/assistant", "/documents", "/settings/profile", "/compare"]) {
    await page.goto(path);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, `horizontal overflow on ${path}`).toBeLessThanOrEqual(1);
  }
});

test("PWA manifest and service worker are served", async ({ page, request }) => {
  const m = await (await request.get("/manifest.webmanifest")).json();
  expect(m.display).toBe("standalone");
  expect(m.icons.some((i: { sizes: string }) => i.sizes === "512x512")).toBe(true);
  expect((await request.get("/sw.js")).ok()).toBe(true);
  expect((await request.get("/icons/icon-192.png")).headers()["content-type"]).toContain("image/png");
  await page.goto("/login");
  await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveCount(1);
  const ready = await page.evaluate(async () => !!(await navigator.serviceWorker.ready.then((r) => r.active)));
  expect(ready).toBe(true);
});
