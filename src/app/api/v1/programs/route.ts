import { z } from "zod";
import { list, route } from "@/lib/api/handler";

const filters = z.object({
  degree_level: z.enum(["undergraduate", "graduate", "foundation"]).default("undergraduate"),
  instruction_language: z.string().max(5).default("en"),
  field: z.string().max(60).optional(), country: z.string().regex(/^[A-Z]{2}$/).optional(),
  max_tuition: z.coerce.number().min(0).optional(), max_duration_months: z.coerce.number().int().optional(),
  page: z.coerce.number().int().min(1).default(1), page_size: z.coerce.number().int().min(1).max(100).default(20),
});

export const GET = route({ query: filters }, async ({ supabase, user, query }) => {
  const { data: prefs } = await supabase.from("user_preferences").select("excluded_university_countries").eq("user_id", user.id).single();
  const excluded: string[] = prefs?.excluded_university_countries ?? ["US"];
  let q = supabase.from("academic_programs")
    .select("id, title, degree_level, duration_months, field_codes, tuition_amount, tuition_currency, tuition_period, tuition_status, verification_status, deadline_at, universities!inner(id, name, country_code), program_languages!inner(language_code, confirmed)", { count: "exact" })
    .eq("degree_level", query.degree_level).eq("status", "active")
    .eq("program_languages.language_code", query.instruction_language).eq("program_languages.confirmed", true);
  if (excluded.length) q = q.not("universities.country_code", "in", `(${excluded.join(",")})`);
  if (query.country) q = q.eq("universities.country_code", query.country);
  if (query.field) q = q.contains("field_codes", [query.field]);
  if (query.max_tuition != null) q = q.lte("tuition_amount", query.max_tuition);
  if (query.max_duration_months) q = q.lte("duration_months", query.max_duration_months);
  const { data, count, error } = await q.range((query.page - 1) * query.page_size, query.page * query.page_size - 1);
  if (error) throw new Error(error.message);
  return list(data ?? [], query.page, query.page_size, count);
});
