import { dbError, route } from "@/lib/api/handler";
import { notificationPrefsUpdate } from "@/lib/validation/schemas";

export const GET = route({}, async ({ supabase, user }) => {
  const { data, error } = await supabase.from("notification_preferences").select("*").eq("user_id", user.id).single();
  dbError(error);
  return data;
});

export const PATCH = route({ body: notificationPrefsUpdate }, async ({ supabase, user, body }) => {
  const patch: Record<string, unknown> = { ...body };
  const now = new Date().toISOString();
  // Record channel consent changes (Doc 10 §2).
  if (body.email_enabled === true || body.weekly_digest_email === true) patch.email_consent_at = now;
  if (body.push_enabled === true) patch.push_consent_at = now;
  if (body.email_enabled === true) patch.unsubscribed_all_at = null;
  const { data, error } = await supabase.from("notification_preferences").update(patch).eq("user_id", user.id).select().single();
  dbError(error);
  return data;
});
