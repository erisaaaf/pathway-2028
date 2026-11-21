import { dbError, notFound, route } from "@/lib/api/handler";
import { taskCreate, uuid } from "@/lib/validation/schemas";

export const POST = route({ body: taskCreate }, async ({ supabase, user, params, body }) => {
  const appId = uuid.parse(params.id);
  const { data: app } = await supabase.from("applications").select("id").eq("id", appId).eq("user_id", user.id).maybeSingle();
  if (!app) throw notFound();
  const { data, error } = await supabase.from("application_tasks").insert({ ...body, application_id: appId }).select().single();
  dbError(error);
  return data;
});
