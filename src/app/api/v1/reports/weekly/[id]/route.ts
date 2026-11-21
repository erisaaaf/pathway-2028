import { dbError, notFound, route } from "@/lib/api/handler";
import { uuid } from "@/lib/validation/schemas";

export const GET = route({}, async ({ supabase, user, params }) => {
  const id = uuid.parse(params.id);
  const { data, error } = await supabase.from("weekly_reports").select("*").eq("id", id).eq("user_id", user.id).maybeSingle();
  dbError(error);
  if (!data) throw notFound();
  if (!data.read_at) await supabase.from("weekly_reports").update({ read_at: new Date().toISOString() }).eq("id", id).eq("user_id", user.id);
  return data;
});
