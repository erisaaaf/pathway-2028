import { audit, dbError, requireRole, route } from "@/lib/api/handler";
import { createServiceClient } from "@/lib/supabase/server";
import { sourceInput } from "@/lib/validation/schemas";

export const GET = route({}, async ({ supabase }) => {
  await requireRole(supabase, "admin");
  const { data, error } = await createServiceClient().from("sources").select("*").order("name");
  dbError(error);
  return data;
});

export const POST = route({ body: sourceInput }, async ({ supabase, user, body, requestId }) => {
  await requireRole(supabase, "admin");
  if (body.enabled && body.terms_review_status !== "permitted") body.enabled = false; // never crawl before terms review
  const { data, error } = await createServiceClient().from("sources").insert({ ...body, created_by: user.id }).select().single();
  dbError(error);
  await audit("source.create", user.id, "source", data.id, requestId, { domain: body.domain });
  return data;
});
