import { readFileSync } from "node:fs";
import { expect, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

const env = Object.fromEntries(
  readFileSync(".env.local", "utf8").split(/\r?\n/).filter((l) => /^[A-Z_]+=/.test(l)).map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).replace(/^"|"$/g, "")]),
);
export const SUPABASE_URL = env.NEXT_PUBLIC_SUPABASE_URL!;
if (!/^http:\/\/(127\.0\.0\.1|localhost)/.test(SUPABASE_URL)) throw new Error("E2E refuses to run against a non-local Supabase");
export const MAILPIT = "http://127.0.0.1:55324";
const admin = createClient(SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });

/** Fresh synthetic account per spec file (local DB only). */
export async function freshUser(tag: string) {
  const email = `e2e-${tag}-${Date.now()}@pathway.test`;
  const password = `E2e-${Date.now()}-pw!`;
  const { error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (error) throw error;
  return { email, password };
}

export async function login(page: Page, user: { email: string; password: string }) {
  await page.goto("/login");
  await page.getByRole("button", { name: /use a password instead/i }).click();
  await page.getByLabel(/email address/i).fill(user.email);
  await page.getByLabel(/^password$/i).fill(user.password);
  await page.getByRole("button", { name: /sign in with password/i }).click();
  await expect(page).toHaveURL(/\/dashboard/);
}

export async function initializeProfile(page: Page) {
  await page.goto("/settings/profile");
  const btn = page.getByRole("button", { name: /use initial configuration/i });
  if (await btn.isVisible()) {
    await btn.click();
    await expect(btn).toBeHidden();
  }
}

export async function latestMailTo(email: string, timeoutMs = 30_000) {
  const until = Date.now() + timeoutMs;
  while (Date.now() < until) {
    const r = await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:"${email}"`)}`);
    const j = (await r.json()) as { messages?: Array<{ ID: string }> };
    if (j.messages?.length) {
      const m = await (await fetch(`${MAILPIT}/api/v1/message/${j.messages[0]!.ID}`)).json();
      return m as { Subject: string; HTML: string; Text: string };
    }
    await new Promise((res) => setTimeout(res, 1000));
  }
  throw new Error(`no email for ${email}`);
}
