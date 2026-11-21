import { dbError, route } from "@/lib/api/handler";
import { preferencesUpdate } from "@/lib/validation/schemas";

export const GET = route({}, async ({ supabase, user }) => {
  const { data, error } = await supabase.from("user_preferences").select("*").eq("user_id", user.id).single();
  dbError(error);
  return data;
});

export const PATCH = route({ body: preferencesUpdate }, async ({ supabase, user, body }) => {
  const { data, error } = await supabase.from("user_preferences").update(body).eq("user_id", user.id).select().single();
  dbError(error);
  const res = Response.json({ data });
  if (body.interface_language) res.headers.append("Set-Cookie", `p28_locale=${body.interface_language}; Path=/; Max-Age=31536000; SameSite=Lax`);
  return res;
});
