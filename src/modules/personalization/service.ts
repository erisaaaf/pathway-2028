import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createServiceClient } from "@/lib/supabase/server";
import { evaluateEligibility } from "@/modules/eligibility/engine";
import type { EligibilityResult } from "@/modules/eligibility/types";
import { scoreMatch, type MatchResult } from "@/modules/matching/score";
import { loadItem, datesOf, effectiveFunding } from "@/modules/catalogue/service";
import { loadProfileBundle, toProfileFacts, type ProfileBundle } from "@/modules/profile/service";
import type { ItemType } from "@/modules/shared/enums";
import { todayIn } from "@/modules/shared/dates";

export interface Personalized {
  eligibility: EligibilityResult;
  match: MatchResult;
}

/**
 * Evaluate one item for the session user. Reads go through the user's RLS client; the result
 * row is written with the service client (clients may not write evaluations) keyed to the
 * VERIFIED session user id passed in by the route — never a client-supplied id.
 */
export async function personalize(
  supabase: SupabaseClient,
  userId: string,
  kind: ItemType,
  itemId: string,
  bundle?: ProfileBundle,
  persist = true,
): Promise<Personalized | null> {
  const loaded = await loadItem(supabase, kind, itemId);
  if (!loaded) return null;
  const b = bundle ?? (await loadProfileBundle(supabase, userId));
  const facts = toProfileFacts(b);
  const conflicting = loaded.item.verification_status === "needs_review" && loaded.verification[0]?.reason?.startsWith("Official sources conflict");
  const eligibility = evaluateEligibility(loaded.rules, facts, datesOf(loaded.item), { conflicting });

  let englishTaught: boolean | null = null;
  let hasCombo = false;
  if (kind === "program") {
    const [{ data: langs }, { data: comps }] = await Promise.all([
      supabase.from("program_languages").select("language_code, confirmed").eq("program_id", itemId),
      supabase.from("program_components").select("component_type, field_code, availability").eq("program_id", itemId),
    ]);
    englishTaught = (langs ?? []).some((l: any) => l.language_code === "en" && l.confirmed) ? true : (langs ?? []).length ? false : null;
    hasCombo = b.combinations.some((c) =>
      (comps ?? []).some((x: any) => x.availability === "formal" && x.field_code === c.secondary_field && (c.kind === "major_minor" ? x.component_type === "minor" : x.component_type === "double_major")),
    );
  }
  const tz = b.preferences.timezone ?? "Europe/Pristina";
  const match = scoreMatch(
    {
      itemFields: loaded.item.field_codes ?? [],
      itemCountry: loaded.item.country_code ?? null,
      itemCategory: loaded.item.category_code ?? null,
      fundingType: effectiveFunding(kind, loaded.item, loaded.coverage),
      deadline: loaded.item.deadline_at ?? null,
      verification: loaded.item.verification_status ?? "unverified",
      eligibility: eligibility.outcome,
      englishTaught,
      hasPreferredCombination: hasCombo,
    },
    {
      fields: b.preferences.preferred_fields ?? [],
      preferredCountries: b.preferences.preferred_university_countries ?? [],
      preferredCategories: b.preferences.preferred_opportunity_categories ?? [],
      fundingPriority: b.preferences.funding_priority ?? "full_ride_first",
      today: todayIn(tz),
    },
  );

  if (persist && kind !== "university") {
    const svc = createServiceClient();
    await Promise.all([
      svc.from("eligibility_evaluations").upsert(
        {
          user_id: userId, item_kind: kind, item_id: itemId, outcome: eligibility.outcome, rules: eligibility.rules,
          missing_facts: eligibility.missingFacts, explanation: eligibility.explanation, profile_version: b.profile.profile_version, engine_version: eligibility.engineVersion,
        },
        { onConflict: "user_id,item_kind,item_id,profile_version,engine_version" },
      ),
      svc.from("match_results").upsert(
        {
          user_id: userId, item_kind: kind, item_id: itemId, score: match.score, score_version: match.version, eligibility_outcome: eligibility.outcome,
          positive_factors: match.positive, gaps: match.gaps, explanation: match.explanation, calculated_at: new Date().toISOString(),
        },
        { onConflict: "user_id,item_kind,item_id" },
      ),
    ]);
  }
  return { eligibility, match };
}
