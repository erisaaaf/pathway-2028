import { notFound, route } from "@/lib/api/handler";
import { uuid } from "@/lib/validation/schemas";
import { personalize } from "@/modules/personalization/service";

export const GET = route({}, async ({ supabase, user, params }) => {
  const r = await personalize(supabase, user.id, "scholarship", uuid.parse(params.id));
  if (!r) throw notFound();
  return r.eligibility;
});
