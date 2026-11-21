import { list, route } from "@/lib/api/handler";
import { searchUniversities, universityFilters } from "@/modules/catalogue/search";

export const GET = route({ query: universityFilters, rateLimit: { bucket: "search", limit: 120, windowSeconds: 60 } }, async ({ supabase, user, query }) => {
  const { data: prefs } = await supabase.from("user_preferences").select("excluded_university_countries").eq("user_id", user.id).single();
  const r = await searchUniversities(supabase, query, prefs?.excluded_university_countries ?? ["US"]);
  return list(r.rows, query.page, query.page_size, r.total);
});
