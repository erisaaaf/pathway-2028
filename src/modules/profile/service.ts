import type { SupabaseClient } from "@supabase/supabase-js";
import type { ProfileFacts } from "@/modules/eligibility/types";

export interface ProfileBundle {
  profile: Record<string, any>;
  preferences: Record<string, any>;
  notificationPrefs: Record<string, any>;
  languages: Array<Record<string, any>>;
  items: Array<Record<string, any>>;
  education: Array<Record<string, any>>;
  combinations: Array<Record<string, any>>;
}

/** Loads the caller's profile through the RLS-scoped client (owner-only by policy). */
export async function loadProfileBundle(supabase: SupabaseClient, userId: string): Promise<ProfileBundle> {
  const [p, pr, np, l, i, e, c] = await Promise.all([
    supabase.from("student_profiles").select("*").eq("id", userId).single(),
    supabase.from("user_preferences").select("*").eq("user_id", userId).single(),
    supabase.from("notification_preferences").select("*").eq("user_id", userId).single(),
    supabase.from("language_skills").select("*").eq("user_id", userId).order("created_at"),
    supabase.from("profile_items").select("*").eq("user_id", userId).order("start_date", { ascending: false, nullsFirst: false }),
    supabase.from("education_records").select("*").eq("user_id", userId).order("start_date", { ascending: false }),
    supabase.from("degree_combination_preferences").select("*").eq("user_id", userId).order("priority"),
  ]);
  if (p.error) throw new Error(`profile load failed: ${p.error.message}`);
  return {
    profile: p.data,
    preferences: pr.data ?? {},
    notificationPrefs: np.data ?? {},
    languages: l.data ?? [],
    items: i.data ?? [],
    education: e.data ?? [],
    combinations: c.data ?? [],
  };
}

export function toProfileFacts(b: ProfileBundle): ProfileFacts {
  const p = b.profile;
  return {
    dateOfBirth: p.date_of_birth ?? null,
    citizenships: p.citizenship_codes ?? [],
    residenceCountry: p.residence_country ?? null,
    educationCountry: p.education_country ?? null,
    currentGrade: p.current_grade ?? null,
    expectedGraduation: p.expected_graduation ?? null,
    educationLevel: p.education_level ?? null,
    languages: b.languages.map((l) => ({
      language: l.language_code,
      test: l.proficiency_framework ?? null,
      score: l.score != null ? Number(l.score) : null,
      level: l.proficiency_level ?? null,
      status: l.status === "completed" ? "completed" : "planned",
    })),
    fieldsOfInterest: b.preferences.preferred_fields ?? [],
  };
}

const COMPLETION_FIELDS = ["display_name", "date_of_birth", "residence_country", "education_country", "education_level", "school_name", "current_grade", "expected_graduation"] as const;

export function profileCompletion(b: ProfileBundle): number {
  let filled = COMPLETION_FIELDS.filter((f) => b.profile[f] != null && b.profile[f] !== "").length;
  const total = COMPLETION_FIELDS.length + 4;
  if ((b.profile.citizenship_codes ?? []).length) filled++;
  if (b.languages.length) filled++;
  if (b.items.length) filled++;
  if ((b.preferences.preferred_fields ?? []).length) filled++;
  return Math.round((filled / total) * 100);
}

/** Plain-language gaps used by the dashboard, the digest and the assistant. */
export function profileGaps(b: ProfileBundle, locale: "en" | "sq" = "en"): string[] {
  const gaps: Array<[boolean, string, string]> = [
    [!b.profile.date_of_birth, "Add your date of birth so age limits can be checked.", "Shto datën e lindjes që të kontrollohen kufijtë e moshës."],
    [!(b.profile.citizenship_codes ?? []).length, "Add your citizenship so eligibility can be checked.", "Shto shtetësinë që të kontrollohet kualifikimi."],
    [!b.languages.some((l) => l.status === "completed"), "Register for TOEFL and add your score when available.", "Regjistrohu për TOEFL dhe shto rezultatin kur ta kesh."],
    [!b.items.some((i) => i.item_type === "project"), "Document a technical project (e.g. a Python or web project) in your profile.", "Dokumento një projekt teknik (p.sh. Python ose web) në profil."],
    [!b.items.some((i) => i.item_type === "competition"), "Add or plan a programming competition or olympiad.", "Shto ose planifiko një garë programimi ose olimpiadë."],
    [!b.items.some((i) => ["leadership", "volunteering", "teaching"].includes(i.item_type)), "Add leadership, teaching or volunteering experience.", "Shto përvojë lidershipi, mësimdhënieje ose vullnetarizmi."],
  ];
  return gaps.filter(([cond]) => cond).map(([, e, s]) => (locale === "sq" ? s : e));
}
