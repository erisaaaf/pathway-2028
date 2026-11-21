import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { freshUser, login } from "./helpers";

const PAGES = ["/dashboard", "/universities", "/scholarships", "/opportunities", "/saved", "/applications", "/roadmap", "/assistant", "/documents", "/notifications", "/settings/profile", "/settings/preferences", "/settings/notifications", "/settings/privacy", "/compare"];

test("login page has no serious accessibility violations", async ({ page }) => {
  await page.goto("/login");
  const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
});

test("app pages have no serious accessibility violations (WCAG 2.2 AA rules)", async ({ page }) => {
  await login(page, await freshUser("a11y"));
  const problems: string[] = [];
  for (const p of PAGES) {
    await page.goto(p);
    const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
    for (const v of r.violations.filter((x) => x.impact === "serious" || x.impact === "critical")) problems.push(`${p} ${v.id} (${v.nodes.length}): ${v.nodes[0]?.target.join(" ")}`);
  }
  expect(problems).toEqual([]);
});
