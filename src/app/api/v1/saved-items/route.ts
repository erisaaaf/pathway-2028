import { dbError, notFound, route } from "@/lib/api/handler";
import { itemRef, saveItem } from "@/lib/validation/schemas";
import { FK, TABLE } from "@/modules/catalogue/service";

export const GET = route({}, async ({ supabase, user }) => {
  const { data, error } = await supabase.from("saved_items")
    .select("*, universities(id,name,country_code,city), academic_programs(id,title,university_id), scholarships(id,title,provider_name,funding_type,deadline_at,verification_status), opportunities(id,title,provider_name,category_code,deadline_at,verification_status)")
    .eq("user_id", user.id).order("saved_at", { ascending: false });
  dbError(error);
  return data;
});

export const POST = route({ body: saveItem }, async ({ supabase, user, body }) => {
  // Target must exist and be visible to the caller (RLS-scoped read).
  const { data: target } = await supabase.from(TABLE[body.item_type]).select("id").eq("id", body.item_id).maybeSingle();
  if (!target) throw notFound();
  const row = { user_id: user.id, [FK[body.item_type]]: body.item_id, user_notes: body.user_notes ?? null, priority: body.priority ?? 2, category: body.category ?? null };
  const { data, error } = await supabase.from("saved_items").insert(row).select().single();
  if (error?.code === "23505") {
    const upd = await supabase.from("saved_items").update({ user_notes: row.user_notes, priority: row.priority, category: row.category }).eq("user_id", user.id).eq(FK[body.item_type], body.item_id).select().single();
    dbError(upd.error);
    return upd.data;
  }
  dbError(error);
  return data;
});

export const DELETE = route({}, async ({ supabase, user, req }) => {
  const ref = itemRef.parse(Object.fromEntries(req.nextUrl.searchParams));
  const { error } = await supabase.from("saved_items").delete().eq("user_id", user.id).eq(FK[ref.item_type], ref.item_id);
  dbError(error);
  return null;
});
