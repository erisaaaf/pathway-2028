import { dbError, notFound, route } from "@/lib/api/handler";
import { uuid } from "@/lib/validation/schemas";

export const GET = route({}, async ({ supabase, user, params }) => {
  const { data, error } = await supabase.from("eligibility_evaluations").select("*").eq("id", uuid.parse(params.id)).eq("user_id", user.id).maybeSingle();
  dbError(error);
  if (!data) throw notFound();
  return data;
});
