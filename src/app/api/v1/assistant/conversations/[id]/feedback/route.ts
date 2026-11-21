import { z } from "zod";
import { dbError, notFound, route } from "@/lib/api/handler";
import { uuid } from "@/lib/validation/schemas";

export const POST = route({ body: z.object({ message_id: uuid, helpful: z.boolean(), reason: z.string().max(1000).optional() }).strict() }, async ({ supabase, user, params, body }) => {
  const { data: msg } = await supabase.from("assistant_messages").select("id").eq("id", body.message_id).eq("conversation_id", uuid.parse(params.id)).maybeSingle();
  if (!msg) throw notFound();
  const { error } = await supabase.from("assistant_feedback").upsert({ message_id: body.message_id, user_id: user.id, helpful: body.helpful, reason: body.reason ?? null }, { onConflict: "message_id,user_id" });
  dbError(error);
  return { ok: true };
});
