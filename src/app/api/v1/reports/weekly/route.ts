import { dbError, route } from "@/lib/api/handler";

export const GET = route({}, async ({ supabase, user }) => {
  const { data, error } = await supabase.from("weekly_reports").select("id, period_key, week_start, week_end, generated_at, read_at, delivery_status, is_preview").eq("user_id", user.id).order("week_end", { ascending: false }).limit(52);
  dbError(error);
  return data;
});
