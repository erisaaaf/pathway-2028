import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

/**
 * Catalogue search with allow-listed filters and sorts (Doc 05 §3). Never interpolates raw
 * client strings into SQL: values go through PostgREST parameters; sort keys are mapped.
 */
const page = z.coerce.number().int().min(1).default(1);
const pageSize = z.coerce.number().int().min(1).max(100).default(20);
const q = z.string().trim().max(120).optional();
const countryList = z.string().regex(/^[A-Z]{2}(,[A-Z]{2})*$/).optional();

export const universityFilters = z.object({
  q, country: countryList, field: z.string().max(60).optional(), english: z.enum(["1"]).optional(),
  scholarships: z.enum(["1"]).optional(), type: z.string().max(40).optional(), sort: z.enum(["name", "country"]).default("name"), page, page_size: pageSize,
});
export const scholarshipFilters = z.object({
  q, country: countryList, funding: z.enum(["full_ride", "full_tuition", "partial", "stipend_only", "unknown"]).optional(),
  level: z.enum(["undergraduate", "graduate", "any", "pre_university"]).optional(), partial: z.enum(["0", "1"]).default("1"),
  verification: z.enum(["verified", "unverified", "needs_review", "updated", "discovered"]).optional(), active: z.enum(["0", "1"]).default("1"),
  field: z.string().max(60).optional(), sort: z.enum(["funding", "deadline", "newest"]).default("funding"), page, page_size: pageSize,
});
export const opportunityFilters = z.object({
  q, country: countryList, category: z.string().max(40).optional(), mode: z.enum(["in_person", "online", "hybrid"]).optional(),
  funding: z.enum(["full_ride", "full_tuition", "partial", "self_funded", "unknown"]).optional(), age: z.coerce.number().int().min(10).max(30).optional(),
  verification: z.enum(["verified", "unverified", "needs_review", "updated", "discovered"]).optional(), active: z.enum(["0", "1"]).default("1"),
  sort: z.enum(["deadline", "newest"]).default("deadline"), page, page_size: pageSize,
});

const FUNDING_ORDER = "full_ride,full_tuition,partial,stipend_only,fee_waiver,other,self_funded,unknown";

function textSearch<T>(query: T & { textSearch: (c: string, q: string, o: object) => T }, term?: string): T {
  return term ? query.textSearch("search", term.split(/\s+/).filter(Boolean).map((w) => `${w.replace(/[^\p{L}\p{N}-]/gu, "")}:*`).filter((w) => w.length > 2).join(" & ") || term, { config: "simple" }) : query;
}

export async function searchUniversities(supabase: SupabaseClient, f: z.infer<typeof universityFilters>, excluded: string[]) {
  let query = supabase.from("universities").select("*, academic_programs(id, title, degree_level, field_codes, verification_status, has_scholarships, program_languages(language_code, confirmed))", { count: "exact" });
  // University-country exclusion applies ONLY here, never to opportunities (Doc 04 §1).
  if (excluded.length) query = query.not("country_code", "in", `(${excluded.join(",")})`);
  if (f.country) query = query.in("country_code", f.country.split(","));
  if (f.type) query = query.eq("institution_type", f.type);
  query = textSearch(query as any, f.q) as typeof query;
  query = query.order(f.sort === "country" ? "country_code" : "name").range((f.page - 1) * f.page_size, f.page * f.page_size - 1);
  const { data, count, error } = await query;
  if (error) throw new Error(error.message);
  let rows = (data ?? []) as Array<Record<string, any>>;
  for (const u of rows) {
    u.undergrad_programs = (u.academic_programs ?? []).filter((p: any) => p.degree_level === "undergraduate");
    u.english_programs = u.undergrad_programs.filter((p: any) => (p.program_languages ?? []).some((l: any) => l.language_code === "en" && l.confirmed));
  }
  // Post-filters on embedded programs (small result pages; documented as such).
  if (f.english) rows = rows.filter((u) => u.english_programs.length > 0);
  if (f.field) rows = rows.filter((u) => u.undergrad_programs.some((p: any) => (p.field_codes ?? []).includes(f.field)));
  if (f.scholarships) rows = rows.filter((u) => u.undergrad_programs.some((p: any) => p.has_scholarships));
  return { rows, total: f.english || f.field || f.scholarships ? rows.length : count ?? rows.length };
}

export async function searchScholarships(supabase: SupabaseClient, f: z.infer<typeof scholarshipFilters>, today: string) {
  let query = supabase.from("scholarships").select("*", { count: "exact" });
  if (f.country) query = query.in("country_code", f.country.split(","));
  if (f.funding) query = query.eq("funding_type", f.funding);
  else if (f.partial === "0") query = query.in("funding_type", ["full_ride", "full_tuition"]);
  if (f.level) query = query.in("degree_level", [f.level, "any"]);
  if (f.verification) query = query.eq("verification_status", f.verification);
  if (f.field) query = query.contains("field_codes", [f.field]);
  if (f.active === "1") query = query.not("verification_status", "in", "(expired,rejected)").or(`deadline_at.is.null,deadline_at.gte.${today}`);
  query = textSearch(query as any, f.q) as typeof query;
  if (f.sort === "deadline") query = query.order("deadline_at", { ascending: true, nullsFirst: false });
  else if (f.sort === "newest") query = query.order("first_seen_at", { ascending: false });
  const { data, count, error } = await query.range((f.page - 1) * f.page_size, f.page * f.page_size - 1);
  if (error) throw new Error(error.message);
  let rows = (data ?? []) as Array<Record<string, any>>;
  if (f.sort === "funding") rows = rows.sort((a, b) => FUNDING_ORDER.indexOf(a.funding_type) - FUNDING_ORDER.indexOf(b.funding_type) || String(a.deadline_at ?? "9").localeCompare(String(b.deadline_at ?? "9")));
  return { rows, total: count ?? rows.length };
}

export async function searchOpportunities(supabase: SupabaseClient, f: z.infer<typeof opportunityFilters>, today: string) {
  // Worldwide: deliberately NO university-country exclusion here (US camps etc. remain visible).
  let query = supabase.from("opportunities").select("*", { count: "exact" });
  if (f.country) query = query.in("country_code", f.country.split(","));
  if (f.category) query = query.eq("category_code", f.category);
  if (f.mode) query = query.eq("delivery_mode", f.mode);
  if (f.funding) query = query.eq("funding_type", f.funding);
  if (f.verification) query = query.eq("verification_status", f.verification);
  if (f.age != null) query = query.or(`age_min.is.null,age_min.lte.${f.age}`).or(`age_max.is.null,age_max.gte.${f.age}`);
  if (f.active === "1") query = query.not("verification_status", "in", "(expired,rejected)").or(`deadline_at.is.null,deadline_at.gte.${today}`);
  query = textSearch(query as any, f.q) as typeof query;
  query = f.sort === "newest" ? query.order("first_seen_at", { ascending: false }) : query.order("deadline_at", { ascending: true, nullsFirst: false });
  const { data, count, error } = await query.range((f.page - 1) * f.page_size, f.page * f.page_size - 1);
  if (error) throw new Error(error.message);
  return { rows: (data ?? []) as Array<Record<string, any>>, total: count ?? 0 };
}
