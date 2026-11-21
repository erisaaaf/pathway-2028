import "server-only";
import * as webpush from "web-push";
import { serverEnv } from "@/lib/env";
import { logger } from "@/lib/logger";

export interface SendResult {
  ok: boolean;
  providerMessageId?: string;
  permanent?: boolean; // do not retry (bounce, invalid recipient, gone subscription)
  error?: string;
  simulated?: boolean; // console mode: logged only, NOT delivered — recorded as "skipped", never "sent"
}

/**
 * Email adapter: Resend over HTTPS, or explicit console mode for development.
 * A missing key with EMAIL_PROVIDER=resend is a real, permanent failure — never a silent success.
 */
export async function sendEmail(to: string, subject: string, html: string, text: string, unsubscribeUrl?: string): Promise<SendResult> {
  const env = serverEnv();
  if (env.EMAIL_PROVIDER === "console") {
    logger.info("email_console_not_delivered", { subjectLength: subject.length, bytes: html.length });
    return { ok: true, simulated: true, providerMessageId: `console-${crypto.randomUUID()}` };
  }
  if (!env.RESEND_API_KEY) return { ok: false, permanent: true, error: "RESEND_API_KEY is not configured" };
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: env.EMAIL_FROM, to: [to], subject, html, text,
        // One-click endpoint accepts POST only (RFC 8058); the body link opens the confirmation page.
        headers: unsubscribeUrl ? { "List-Unsubscribe": `<${unsubscribeUrl.replace("/unsubscribe?", "/api/unsubscribe?")}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" } : undefined,
      }),
    });
    const body = (await res.json().catch(() => ({}))) as { id?: string; message?: string };
    if (res.ok) return { ok: true, providerMessageId: body.id };
    return { ok: false, permanent: res.status >= 400 && res.status < 500 && res.status !== 429, error: `${res.status} ${body.message ?? ""}`.trim() };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}

let vapidSet = false;
export function pushConfigured(): boolean {
  const env = serverEnv();
  return Boolean(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_KEY);
}

/** Web Push adapter. Payload deliberately omits sensitive details (Doc 10 §7). */
export async function sendPush(sub: { endpoint: string; p256dh: string; auth: string }, payload: { title: string; body: string; url: string }): Promise<SendResult> {
  const env = serverEnv();
  if (!pushConfigured()) return { ok: false, permanent: true, error: "push not configured" };
  if (!vapidSet) {
    webpush.setVapidDetails(env.VAPID_SUBJECT, process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!, env.VAPID_PRIVATE_KEY!);
    vapidSet = true;
  }
  try {
    const r = await webpush.sendNotification({ endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } }, JSON.stringify(payload), { TTL: 86400 });
    return { ok: true, providerMessageId: String(r.statusCode) };
  } catch (e) {
    const status = (e as { statusCode?: number }).statusCode;
    return { ok: false, permanent: status === 404 || status === 410, error: `${status ?? ""} ${(e as Error).message}` };
  }
}
