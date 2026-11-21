import { z } from "zod";
import { ApiError, dbError, route } from "@/lib/api/handler";
import { INITIAL_PROFILE } from "@/config/initial-profile";

/**
 * POST /auth/profile/initialize (Doc 05 §4.1). With `use_initial_configuration` the brief's
 * starting profile is applied once; refused if onboarding was already completed so it can
 * never overwrite the student's later edits.
 */
export const POST = route({ body: z.object({ use_initial_configuration: z.boolean().default(false), display_name: z.string().max(120).optional() }).strict() }, async ({ supabase, user, body }) => {
  const { data: p } = await supabase.from("student_profiles").select("onboarding_completed").eq("id", user.id).single();
  if (p?.onboarding_completed) throw new ApiError(409, "ALREADY_INITIALIZED", "Your profile is already set up. Edit it in Profile.");
  const base = body.use_initial_configuration ? INITIAL_PROFILE.profile : {};
  dbError((await supabase.from("student_profiles").update({ ...base, display_name: body.display_name ?? null, onboarding_completed: true }).eq("id", user.id)).error);
  if (body.use_initial_configuration) {
    dbError((await supabase.from("user_preferences").update(INITIAL_PROFILE.preferences).eq("user_id", user.id)).error);
    const { count } = await supabase.from("language_skills").select("id", { count: "exact", head: true }).eq("user_id", user.id);
    if (!count) dbError((await supabase.from("language_skills").insert({ ...INITIAL_PROFILE.language, user_id: user.id })).error);
    const { count: cc } = await supabase.from("degree_combination_preferences").select("id", { count: "exact", head: true }).eq("user_id", user.id);
    if (!cc) dbError((await supabase.from("degree_combination_preferences").insert(INITIAL_PROFILE.combinations.map((c) => ({ ...c, user_id: user.id })))).error);
  }
  return { initialized: true };
});
