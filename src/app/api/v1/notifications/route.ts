import { z } from "zod";
import { dbError, list, route } from "@/lib/api/handler";

export const GET = route({ query: z.object({ unread: z.enum(["1"]).optional(), page: z.coerce.number().int().min(1).default(1), page_size: z.coerce.number().int().min(1).max(100).default(30) }) }, async ({ supabase, user, query }) => {
  let q = supabase.from("notifications").select("*", { count: "exact" }).eq("user_id", user.id).order("created_at", { ascending: false });
  if (query.unread) q = q.is("read_at", null);
  const { data, count, error } = await q.range((query.page - 1) * query.page_size, query.page * query.page_size - 1);
  dbError(error);
  return list(data ?? [], query.page, query.page_size, count);
});

/** Mark all as read. */
export const PATCH = route({}, async ({ supabase, user }) => {
  const { error } = await supabase.from("notifications").update({ read_at: new Date().toISOString() }).eq("user_id", user.id).is("read_at", null);
  dbError(error);
  return { ok: true };
});
