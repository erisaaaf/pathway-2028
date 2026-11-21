import { route } from "@/lib/api/handler";
import { loadProfileBundle, profileCompletion } from "@/modules/profile/service";

export const GET = route({}, async ({ supabase, user }) => {
  const b = await loadProfileBundle(supabase, user.id);
  const { data: roles } = await supabase.from("user_roles").select("role").eq("user_id", user.id);
  return { id: user.id, display_name: b.profile.display_name, completion: profileCompletion(b), onboarding_completed: b.profile.onboarding_completed, roles: (roles ?? []).map((r) => r.role) };
});
