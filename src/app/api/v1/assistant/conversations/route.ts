import { z } from "zod";
import { dbError, route } from "@/lib/api/handler";

export const GET = route({}, async ({ supabase, user }) => {
  const { data, error } = await supabase.from("assistant_conversations").select("id, title, language_code, updated_at").eq("user_id", user.id).order("updated_at", { ascending: false }).limit(50);
  dbError(error);
  return data;
});

export const POST = route({ body: z.object({ title: z.string().max(120).optional(), language_code: z.enum(["en", "sq"]).optional() }).strict() }, async ({ supabase, user, body }) => {
  const { data, error } = await supabase.from("assistant_conversations").insert({ user_id: user.id, title: body.title ?? "New conversation", language_code: body.language_code ?? "en" }).select().single();
  dbError(error);
  return data;
});
