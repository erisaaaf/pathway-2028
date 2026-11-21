import { notFound, route } from "@/lib/api/handler";
import { uuid } from "@/lib/validation/schemas";
import { loadItem } from "@/modules/catalogue/service";

export const GET = route({}, async ({ supabase, params }) => {
  const id = uuid.parse(params.id);
  const loaded = await loadItem(supabase, "program", id);
  if (!loaded) throw notFound();
  const [{ data: components }, { data: languages }] = await Promise.all([
    supabase.from("program_components").select("*").eq("program_id", id),
    supabase.from("program_languages").select("*").eq("program_id", id),
  ]);
  return { ...loaded.item, components, languages, evidence: loaded.evidence, verification: loaded.verification };
});
