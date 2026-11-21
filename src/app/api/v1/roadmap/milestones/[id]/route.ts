import { dbError, notFound, route } from "@/lib/api/handler";
import { milestoneUpdate, uuid } from "@/lib/validation/schemas";
import { ownedItem } from "@/lib/api/crud";

export const PATCH = route({ body: milestoneUpdate }, async ({ supabase, user, params, body }) => {
  const patch: Record<string, unknown> = { ...body };
  if (body.status) patch.completed_at = body.status === "done" ? new Date().toISOString() : null;
  const { data, error } = await supabase.from("roadmap_milestones").update(patch).eq("id", uuid.parse(params.id)).eq("user_id", user.id).select().maybeSingle();
  dbError(error);
  if (!data) throw notFound();
  return data;
});
export const { DELETE } = ownedItem("roadmap_milestones", milestoneUpdate);
