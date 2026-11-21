import type { SupabaseClient } from "@supabase/supabase-js";
import { evaluateEligibility } from "@/modules/eligibility/engine";
import { classifyFunding } from "@/modules/funding/classify";
import { rulesFromRows, datesOf } from "@/modules/catalogue/service";
import { toProfileFacts, profileGaps, type ProfileBundle } from "@/modules/profile/service";
import { ageOn } from "@/modules/shared/dates";
import type { ItemType } from "@/modules/shared/enums";

export interface RetrievedRecord {
  id: string;
  kind: ItemType;
  title: string;
  provider: string;
  url: string | null;
  verification: string;
  lastChecked: string | null;
  facts: Record<string, unknown>;
  evidence: Array<{ url: string; excerpt: string | null; authority: string; claim: string; captured_at: string }>;
  eligibility?: { outcome: string; explanation: string; rules: Array<{ type: string; result: string; reason: string }> };
}

const STOP = new Set(["the", "and", "for", "with", "that", "this", "what", "which", "are", "can", "how", "my", "me", "a", "an", "of", "to", "in", "is", "i", "do", "dhe", "per", "për", "një", "me", "si", "cila", "cilat", "a", "të", "në"]);

export function keywords(question: string): string[] {
  return [...new Set(question.toLowerCase().normalize("NFKD").replace(/\p{M}/gu, "").split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 2 && !STOP.has(w)))].slice(0, 8);
}

function tsQuery(words: string[]): string | null {
  return words.length ? words.map((w) => `${w}:*`).join(" | ") : null;
}

/**
 * Retrieve approved catalogue records relevant to the question plus the user's saved items.
 * Eligibility is pre-computed by the deterministic engine; the model explains, it never decides.
 */
export async function retrieve(supabase: SupabaseClient, userId: string, question: string, bundle: ProfileBundle, limitPerKind = 4): Promise<RetrievedRecord[]> {
  const q = tsQuery(keywords(question));
  const facts = toProfileFacts(bundle);
  const out: RetrievedRecord[] = [];
  const excluded: string[] = bundle.preferences.excluded_university_countries ?? ["US"];

  const { data: saved } = await supabase.from("saved_items").select("program_id, scholarship_id, opportunity_id").eq("user_id", userId).limit(20);
  const savedIds = {
    opportunity: (saved ?? []).map((s) => s.opportunity_id).filter(Boolean) as string[],
    scholarship: (saved ?? []).map((s) => s.scholarship_id).filter(Boolean) as string[],
    program: (saved ?? []).map((s) => s.program_id).filter(Boolean) as string[],
  };

  async function fetchKind(kind: "opportunity" | "scholarship" | "program") {
    const table = kind === "opportunity" ? "opportunities" : kind === "scholarship" ? "scholarships" : "academic_programs";
    const select: string = kind === "scholarship" ? "*, scholarship_coverage(*), eligibility_rules(*)" : kind === "program" ? "*, universities(name, country_code), program_languages(*), program_components(*), eligibility_rules(*)" : "*, eligibility_rules(*)";
    const rows: any[] = [];
    if (q) {
      const { data } = await supabase.from(table).select(select).textSearch("search", q, { config: "simple" }).not("verification_status", "in", "(rejected)").limit(limitPerKind);
      rows.push(...(data ?? []));
    }
    if (savedIds[kind].length) {
      const { data } = await supabase.from(table).select(select).in("id", savedIds[kind]).limit(10);
      for (const r of (data ?? []) as any[]) if (!rows.some((x) => x.id === r.id)) rows.push(r);
    }
    return rows;
  }

  const [opps, schs, progs] = await Promise.all([fetchKind("opportunity"), fetchKind("scholarship"), fetchKind("program")]);
  const all: Array<[ItemType, any]> = [
    ...opps.map((r) => ["opportunity", r] as [ItemType, any]),
    ...schs.map((r) => ["scholarship", r] as [ItemType, any]),
    ...progs.filter((p) => !excluded.includes(p.universities?.country_code)).map((r) => ["program", r] as [ItemType, any]),
  ];
  const ids = all.map(([, r]) => r.id);
  const { data: ev } = ids.length
    ? await supabase.from("source_evidence").select("item_id, source_url, excerpt, authority, claim_type, captured_at").in("item_id", ids).order("captured_at", { ascending: false }).limit(60)
    : { data: [] as any[] };

  for (const [kind, r] of all) {
    const elig = evaluateEligibility(rulesFromRows(r.eligibility_rules ?? [], r), facts, datesOf(r));
    const f: Record<string, unknown> = { deadline: r.deadline_at ?? "not published", opens: r.opens_at ?? null, country: r.country_code ?? r.universities?.country_code ?? null };
    if (kind === "scholarship") {
      const cls = classifyFunding((r.scholarship_coverage ?? []).map((c: any) => ({ component: c.component, coverage: c.coverage, value: c.coverage_value, currency: c.currency })));
      Object.assign(f, { funding_classification: cls.type, covered: cls.covered, not_covered: cls.notCovered, coverage_unknown: cls.unknown, degree_level: r.degree_level });
    }
    if (kind === "opportunity") Object.assign(f, { category: r.category_code, delivery: r.delivery_mode, age_min: r.age_min, age_max: r.age_max, age_reference: r.age_reference, funding: r.funding_type, cost: r.cost_amount ? `${r.cost_amount} ${r.cost_currency}` : null });
    if (kind === "program") Object.assign(f, {
      university: r.universities?.name, degree_level: r.degree_level, duration_months: r.duration_months,
      tuition: r.tuition_status === "unknown" ? "unknown" : `${r.tuition_amount ?? ""} ${r.tuition_currency ?? ""} per ${r.tuition_period ?? "?"} (${r.tuition_status})`,
      english_confirmed: (r.program_languages ?? []).some((l: any) => l.language_code === "en" && l.confirmed),
      toefl_min: r.toefl_min_score, components: (r.program_components ?? []).map((c: any) => `${c.component_type}: ${c.title} [${c.availability}]`),
    });
    out.push({
      id: r.id, kind, title: r.title, provider: r.provider_name ?? r.universities?.name ?? "", url: r.official_url ?? r.application_url ?? r.canonical_url ?? null,
      verification: r.verification_status, lastChecked: r.last_checked_at ?? r.last_verified_at ?? null, facts: f,
      evidence: (ev ?? []).filter((e) => e.item_id === r.id).slice(0, 3).map((e) => ({ url: e.source_url, excerpt: e.excerpt, authority: e.authority, claim: e.claim_type, captured_at: e.captured_at })),
      eligibility: { outcome: elig.outcome, explanation: elig.explanation, rules: elig.rules.map((x) => ({ type: x.type, result: x.result, reason: x.reason })) },
    });
  }
  return out;
}

/** Only fields the assistant needs; no email, no documents, no other users. */
export function profileContext(b: ProfileBundle, today: string) {
  const p = b.profile;
  return {
    age_today: p.date_of_birth ? ageOn(p.date_of_birth, today) : null,
    date_of_birth: p.date_of_birth ?? null, // needed to compute age on provider reference dates
    citizenship: p.citizenship_codes ?? [], residence: p.residence_country, education_country: p.education_country,
    grade: p.current_grade, school_program: p.school_program, expected_graduation: p.expected_graduation,
    target: `${p.target_intake} ${p.target_year}`,
    languages: b.languages.map((l) => ({ language: l.language_code, test: l.proficiency_framework, status: l.status, score: l.score })),
    interests: b.preferences.preferred_fields, preferred_countries: b.preferences.preferred_university_countries, excluded_university_countries: b.preferences.excluded_university_countries,
    funding_priority: b.preferences.funding_priority,
    degree_combinations: b.combinations.map((c) => `${c.kind}: ${c.primary_field}${c.secondary_field ? " + " + c.secondary_field : ""}`),
    activities: b.items.map((i) => ({ type: i.item_type, title: i.title, issuer: i.issuer, start: i.start_date, end: i.end_date })),
    skills: p.skills ?? [],
    profile_gaps: profileGaps(b),
  };
}
