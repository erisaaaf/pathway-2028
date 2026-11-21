import { dbError, route } from "@/lib/api/handler";

export const GET = route({}, async ({ supabase, user }) => {
  const { data, error } = await supabase.from("roadmap_milestones").select("*").eq("user_id", user.id).neq("status", "dismissed").order("target_date", { ascending: true, nullsFirst: false }).order("sort_order");
  dbError(error);
  return data;
});
