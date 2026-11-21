import { z } from "zod";
import { dbError, route } from "@/lib/api/handler";

const sub = z.object({ endpoint: z.string().url().startsWith("https://").max(1000), keys: z.object({ p256dh: z.string().max(200), auth: z.string().max(100) }) });

export const POST = route({ body: sub, rateLimit: { bucket: "push-sub", limit: 10, windowSeconds: 3600 } }, async ({ supabase, user, body, req }) => {
  await supabase.from("push_subscriptions").delete().eq("user_id", user.id).eq("endpoint", body.endpoint);
  const { error } = await supabase.from("push_subscriptions").insert({ user_id: user.id, endpoint: body.endpoint, p256dh: body.keys.p256dh, auth: body.keys.auth, user_agent: req.headers.get("user-agent")?.slice(0, 200) ?? null });
  dbError(error);
  await supabase.from("notification_preferences").update({ push_enabled: true, push_consent_at: new Date().toISOString() }).eq("user_id", user.id);
  return { subscribed: true };
});

export const DELETE = route({}, async ({ supabase, user }) => {
  await supabase.from("push_subscriptions").delete().eq("user_id", user.id);
  await supabase.from("notification_preferences").update({ push_enabled: false }).eq("user_id", user.id);
  return null;
});
