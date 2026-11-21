import { ApiError, dbError, notFound, route } from "@/lib/api/handler";
import { applicationUpdate, uuid } from "@/lib/validation/schemas";
import { canTransition } from "@/modules/applications/status";

export const GET = route({}, async ({ supabase, user, params }) => {
  const id = uuid.parse(params.id);
  const { data, error } = await supabase.from("applications")
    .select("*, application_tasks(*), application_documents(document_id, purpose, documents(id, display_name, document_type)), application_status_history(*)")
    .eq("id", id).eq("user_id", user.id).maybeSingle();
  dbError(error);
  if (!data) throw notFound();
  return data;
});

export const PATCH = route({ body: applicationUpdate }, async ({ supabase, user, params, body }) => {
  const id = uuid.parse(params.id);
  const { data: current } = await supabase.from("applications").select("status").eq("id", id).eq("user_id", user.id).maybeSingle();
  if (!current) throw notFound();
  if (body.status && !canTransition(current.status, body.status)) {
    throw new ApiError(409, "INVALID_TRANSITION", `Cannot move an application from ${current.status} to ${body.status}.`);
  }
  const patch: Record<string, unknown> = { ...body };
  if (body.status === "submitted" && body.submitted_at === undefined) patch.submitted_at = new Date().toISOString();
  const { data, error } = await supabase.from("applications").update(patch).eq("id", id).eq("user_id", user.id).select().single();
  dbError(error);
  return data;
});

export const DELETE = route({}, async ({ supabase, user, params }) => {
  const { data, error } = await supabase.from("applications").delete().eq("id", uuid.parse(params.id)).eq("user_id", user.id).select("id");
  dbError(error);
  if (!data?.length) throw notFound();
  return null;
});
