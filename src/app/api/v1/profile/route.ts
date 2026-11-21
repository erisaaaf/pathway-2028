import { dbError, route } from "@/lib/api/handler";
import { profileUpdate } from "@/lib/validation/schemas";
import { loadProfileBundle, profileCompletion } from "@/modules/profile/service";

export const GET = route({}, async ({ supabase, user }) => {
  const b = await loadProfileBundle(supabase, user.id);
  return { ...b, completion: profileCompletion(b) };
});

export const PUT = route({ body: profileUpdate }, async ({ supabase, user, body }) => {
  const { data, error } = await supabase.from("student_profiles").update(body).eq("id", user.id).select().single();
  dbError(error);
  return data;
});
export const PATCH = PUT;
