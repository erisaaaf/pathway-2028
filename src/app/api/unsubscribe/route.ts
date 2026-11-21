import { NextResponse, type NextRequest } from "next/server";
import { serverEnv } from "@/lib/env";
import { createServiceClient } from "@/lib/supabase/server";
import { verifyUnsubscribe } from "@/modules/notifications/schedule";

/** POST-only unsubscribe: confirmation form and RFC 8058 one-click (List-Unsubscribe-Post). */
export async function POST(req: NextRequest) {
  const token = req.nextUrl.searchParams.get("token") ?? String((await req.formData().catch(() => null))?.get("token") ?? "");
  const parsed = token ? verifyUnsubscribe(token, serverEnv().UNSUBSCRIBE_SECRET) : null;
  if (!parsed) return NextResponse.json({ error: { code: "INVALID_TOKEN", message: "Invalid unsubscribe link." } }, { status: 400 });
  const svc = createServiceClient();
  const patch = parsed.scope === "digest" ? { weekly_digest_email: false } : { email_enabled: false, weekly_digest_email: false, unsubscribed_all_at: new Date().toISOString() };
  await svc.from("notification_preferences").update(patch).eq("user_id", parsed.userId);
  // Reflect in queued sends too (Doc 10 §9).
  await svc.from("notification_deliveries").update({ state: "suppressed" }).eq("user_id", parsed.userId).eq("channel", "email").in("state", ["pending", "scheduled"]);
  await svc.from("audit_events").insert({ actor_user_id: parsed.userId, action: "notifications.unsubscribe", entity_type: "user", entity_id: parsed.userId, metadata: { scope: parsed.scope } });
  return NextResponse.redirect(new URL(`/unsubscribe?done=1`, req.url), { status: 303 });
}
