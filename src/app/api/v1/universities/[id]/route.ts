import { notFound, route } from "@/lib/api/handler";
import { uuid } from "@/lib/validation/schemas";
import { loadItem } from "@/modules/catalogue/service";

export const GET = route({}, async ({ supabase, params }) => {
  const id = uuid.parse(params.id);
  const loaded = await loadItem(supabase, "university", id);
  if (!loaded) throw notFound();
  const { data: programs } = await supabase.from("academic_programs").select("*, program_languages(*), program_components(*)").eq("university_id", id);
  return { ...loaded.item, programs, evidence: loaded.evidence, verification: loaded.verification };
});
