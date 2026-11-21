import { dbError, notFound, requireRole, route } from "@/lib/api/handler";
import { createServiceClient } from "@/lib/supabase/server";
import { uuid } from "@/lib/validation/schemas";

export const GET = route({}, async ({ supabase, params }) => {
  await requireRole(supabase, "admin");
  const { data, error } = await createServiceClient().from("ingestion_runs").select("*").eq("id", uuid.parse(params.id)).maybeSingle();
  dbError(error);
  if (!data) throw notFound();
  return data;
});
