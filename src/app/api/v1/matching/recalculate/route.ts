import { route } from "@/lib/api/handler";
import { createServiceClient } from "@/lib/supabase/server";

/** Queues a background refresh for the caller (Doc 05 §4.6); rate-limited and idempotent per hour. */
export const POST = route({ rateLimit: { bucket: "recalc", limit: 5, windowSeconds: 3600 } }, async ({ user }) => {
  const hour = new Date().toISOString().slice(0, 13);
  const { error } = await createServiceClient().from("jobs").insert({ kind: "matches.refresh", payload: { user_id: user.id }, idempotency_key: `matches:${user.id}:${hour}` });
  if (error && error.code !== "23505") throw new Error(error.message);
  return { queued: true };
});
