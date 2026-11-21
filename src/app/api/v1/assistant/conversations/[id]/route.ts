import { dbError, notFound, route } from "@/lib/api/handler";
import { uuid } from "@/lib/validation/schemas";

export const GET = route({}, async ({ supabase, user, params }) => {
  const id = uuid.parse(params.id);
  const { data: conv } = await supabase.from("assistant_conversations").select("*").eq("id", id).eq("user_id", user.id).maybeSingle();
  if (!conv) throw notFound();
  const { data, error } = await supabase.from("assistant_messages").select("id, role, content, structured, created_at").eq("conversation_id", id).order("created_at");
  dbError(error);
  return { ...conv, messages: data };
});

export const DELETE = route({}, async ({ supabase, user, params }) => {
  const { data, error } = await supabase.from("assistant_conversations").delete().eq("id", uuid.parse(params.id)).eq("user_id", user.id).select("id");
  dbError(error);
  if (!data?.length) throw notFound();
  return null;
});
