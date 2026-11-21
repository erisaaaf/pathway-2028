import type { SupabaseClient } from "@supabase/supabase-js";
import { loadProfileBundle } from "@/modules/profile/service";
import { suggestRoadmap, type SuggestedMilestone } from "./generate";
import { todayIn } from "@/modules/shared/dates";

const INTAKE_MONTH: Record<string, number> = { fall: 9, spring: 2, winter: 1, summer: 6 };

/** Suggestions not yet accepted or dismissed by the user. */
export async function suggestionsFor(supabase: SupabaseClient, userId: string): Promise<SuggestedMilestone[]> {
  const b = await loadProfileBundle(supabase, userId);
  const [{ data: apps }, { data: existing }] = await Promise.all([
    supabase.from("applications").select("application_name, deadline_at, status").eq("user_id", userId).not("deadline_at", "is", null),
    supabase.from("roadmap_milestones").select("suggestion_key").eq("user_id", userId).not("suggestion_key", "is", null),
  ]);
  const taken = new Set((existing ?? []).map((m) => m.suggestion_key));
  const all = suggestRoadmap({
    today: todayIn(b.preferences.timezone ?? "Europe/Pristina"),
    intakeYear: b.profile.target_year ?? 2028,
    intakeMonth: INTAKE_MONTH[b.profile.target_intake ?? "fall"] ?? 9,
    graduation: b.profile.expected_graduation ?? null,
    englishTestCompleted: b.languages.some((l) => l.language_code === "en" && l.status === "completed"),
    hasProjects: b.items.some((i) => i.item_type === "project"),
    hasCompetitions: b.items.some((i) => i.item_type === "competition"),
    applicationDeadlines: (apps ?? [])
      .filter((a) => !["submitted", "under_review", "interview", "accepted", "rejected", "waitlisted", "withdrawn"].includes(a.status))
      .map((a) => ({ name: a.application_name, deadline: a.deadline_at as string })),
  });
  return all.filter((s) => !taken.has(s.key));
}
