import { list, route } from "@/lib/api/handler";
import { scholarshipFilters, searchScholarships } from "@/modules/catalogue/search";
import { todayIn } from "@/modules/shared/dates";

export const GET = route({ query: scholarshipFilters, rateLimit: { bucket: "search", limit: 120, windowSeconds: 60 } }, async ({ supabase, query }) => {
  const r = await searchScholarships(supabase, query, todayIn("Europe/Pristina"));
  return list(r.rows, query.page, query.page_size, r.total);
});
