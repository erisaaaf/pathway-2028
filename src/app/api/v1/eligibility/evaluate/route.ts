import { notFound, route } from "@/lib/api/handler";
import { itemRef } from "@/lib/validation/schemas";
import { personalize } from "@/modules/personalization/service";

export const POST = route({ body: itemRef, rateLimit: { bucket: "eligibility", limit: 60, windowSeconds: 60 } }, async ({ supabase, user, body }) => {
  const r = await personalize(supabase, user.id, body.item_type, body.item_id);
  if (!r) throw notFound();
  return { outcome: r.eligibility.outcome, rules: r.eligibility.rules, missing_facts: r.eligibility.missingFacts, explanation: r.eligibility.explanation, match: r.match };
});
