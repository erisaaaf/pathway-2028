import { dbError, notFound, route } from "@/lib/api/handler";
import { taskUpdate, uuid } from "@/lib/validation/schemas";

export const PATCH = route({ body: taskUpdate }, async ({ supabase, params, body }) => {
  const patch: Record<string, unknown> = { ...body };
  if (body.status) patch.completed_at = body.status === "done" ? new Date().toISOString() : null;
  // RLS on application_tasks verifies the parent application belongs to the caller.
  const { data, error } = await supabase.from("application_tasks").update(patch).eq("id", uuid.parse(params.taskId)).eq("application_id", uuid.parse(params.id)).select().maybeSingle();
  dbError(error);
  if (!data) throw notFound();
  return data;
});

export const DELETE = route({}, async ({ supabase, params }) => {
  const { data, error } = await supabase.from("application_tasks").delete().eq("id", uuid.parse(params.taskId)).eq("application_id", uuid.parse(params.id)).select("id");
  dbError(error);
  if (!data?.length) throw notFound();
  return null;
});
