import { z } from "zod";
import { dbError, notFound, route } from "@/lib/api/handler";
import { uuid } from "@/lib/validation/schemas";

export const PATCH = route({ body: z.object({ read: z.boolean() }).strict() }, async ({ supabase, user, params, body }) => {
  const { data, error } = await supabase.from("notifications").update({ read_at: body.read ? new Date().toISOString() : null }).eq("id", uuid.parse(params.id)).eq("user_id", user.id).select("id, read_at").maybeSingle();
  dbError(error);
  if (!data) throw notFound();
  return data;
});
