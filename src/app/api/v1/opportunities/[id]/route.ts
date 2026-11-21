import { notFound, route } from "@/lib/api/handler";
import { uuid } from "@/lib/validation/schemas";
import { loadItem } from "@/modules/catalogue/service";

export const GET = route({}, async ({ supabase, params }) => {
  const loaded = await loadItem(supabase, "opportunity", uuid.parse(params.id));
  if (!loaded) throw notFound();
  return { ...loaded.item, rules: loaded.ruleRows, evidence: loaded.evidence, verification: loaded.verification, changes: loaded.changes };
});
