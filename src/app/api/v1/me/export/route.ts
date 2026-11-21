import { audit, route } from "@/lib/api/handler";

const OWNED = ["user_preferences", "notification_preferences", "education_records", "profile_items", "language_skills", "degree_combination_preferences", "saved_items", "applications", "documents", "roadmap_milestones", "notifications", "weekly_reports", "assistant_conversations", "eligibility_evaluations", "match_results"];

/** Data export (Doc 07 §9): everything owned by the caller, read through RLS. */
export const GET = route({ rateLimit: { bucket: "export", limit: 5, windowSeconds: 3600 } }, async ({ supabase, user, requestId }) => {
  const out: Record<string, unknown> = { exported_at: new Date().toISOString(), user_id: user.id, email: user.email };
  out.student_profile = (await supabase.from("student_profiles").select("*").eq("id", user.id).single()).data;
  for (const t of OWNED) out[t] = (await supabase.from(t).select("*").eq("user_id", user.id)).data ?? [];
  const appIds = ((out.applications as Array<{ id: string }>) ?? []).map((a) => a.id);
  out.application_tasks = appIds.length ? (await supabase.from("application_tasks").select("*").in("application_id", appIds)).data : [];
  const convIds = ((out.assistant_conversations as Array<{ id: string }>) ?? []).map((c) => c.id);
  out.assistant_messages = convIds.length ? (await supabase.from("assistant_messages").select("*").in("conversation_id", convIds)).data : [];
  await audit("account.export", user.id, "user", user.id, requestId);
  return new Response(JSON.stringify(out, null, 2), {
    headers: { "Content-Type": "application/json", "Content-Disposition": `attachment; filename="pathway2028-export-${new Date().toISOString().slice(0, 10)}.json"`, "Cache-Control": "no-store" },
  });
});
