import { audit, dbError, notFound, requireRole, route } from "@/lib/api/handler";
import { createServiceClient } from "@/lib/supabase/server";
import { sourceInput, uuid } from "@/lib/validation/schemas";

export const PATCH = route({ body: sourceInput.partial() }, async ({ supabase, user, params, body, requestId }) => {
  await requireRole(supabase, "admin");
  const svc = createServiceClient();
  const id = uuid.parse(params.id);
  const { data: cur } = await svc.from("sources").select("terms_review_status").eq("id", id).maybeSingle();
  if (!cur) throw notFound();
  const terms = body.terms_review_status ?? cur.terms_review_status;
  if (body.enabled && terms !== "permitted") body.enabled = false;
  const patch: Record<string, unknown> = { ...body };
  if (body.enabled) { patch.consecutive_failures = 0; patch.next_check_at = new Date().toISOString(); }
  const { data, error } = await svc.from("sources").update(patch).eq("id", id).select().single();
  dbError(error);
  await audit("source.update", user.id, "source", id, requestId, { fields: Object.keys(body) });
  return data;
});

export const DELETE = route({}, async ({ supabase, user, params, requestId }) => {
  await requireRole(supabase, "admin");
  const id = uuid.parse(params.id);
  const { error } = await createServiceClient().from("sources").delete().eq("id", id);
  dbError(error);
  await audit("source.delete", user.id, "source", id, requestId);
  return null;
});
