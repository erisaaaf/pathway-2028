import { list, route } from "@/lib/api/handler";
import { opportunityFilters, searchOpportunities } from "@/modules/catalogue/search";
import { todayIn } from "@/modules/shared/dates";

export const GET = route({ query: opportunityFilters, rateLimit: { bucket: "search", limit: 120, windowSeconds: 60 } }, async ({ supabase, query }) => {
  const r = await searchOpportunities(supabase, query, todayIn("Europe/Pristina"));
  return list(r.rows, query.page, query.page_size, r.total);
});
