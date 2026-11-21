import "server-only";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/server";
import { todayIn } from "@/modules/shared/dates";

/** Common context for authenticated pages: session user, RLS client, locale, today (user tz). */
export async function pageContext() {
  const { supabase, user } = await getSessionUser();
  if (!user) redirect("/login");
  const { locale, t } = await getT();
  const { data: prefs } = await supabase.from("user_preferences").select("*").eq("user_id", user.id).single();
  const timezone: string = prefs?.timezone ?? "Europe/Pristina";
  return { supabase, user, locale, t, prefs: prefs ?? {}, timezone, today: todayIn(timezone) };
}

export async function savedSet(supabase: Awaited<ReturnType<typeof pageContext>>["supabase"], userId: string) {
  const { data } = await supabase.from("saved_items").select("university_id, program_id, scholarship_id, opportunity_id").eq("user_id", userId);
  const s = new Set<string>();
  for (const r of data ?? []) for (const v of Object.values(r)) if (v) s.add(v as string);
  return s;
}

export function str(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}
