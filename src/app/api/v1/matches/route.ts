import { z } from "zod";
import { list, route } from "@/lib/api/handler";

const q = z.object({ item_type: z.enum(["program", "scholarship", "opportunity"]).optional(), min_score: z.coerce.number().int().min(0).max(100).default(0), page: z.coerce.number().int().min(1).default(1), page_size: z.coerce.number().int().min(1).max(100).default(20) });

export const GET = route({ query: q }, async ({ supabase, user, query }) => {
  let s = supabase.from("match_results").select("*", { count: "exact" }).eq("user_id", user.id).gte("score", query.min_score).order("score", { ascending: false });
  if (query.item_type) s = s.eq("item_kind", query.item_type);
  const { data, count, error } = await s.range((query.page - 1) * query.page_size, query.page * query.page_size - 1);
  if (error) throw new Error(error.message);
  return list(data ?? [], query.page, query.page_size, count);
});
