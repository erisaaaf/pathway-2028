/**
 * Suggested roadmap (Doc 01 §9). Dates are computed from the user's own target intake and
 * graduation, not hardcoded, and adapt to tracked application deadlines and TOEFL status.
 * Output is a SUGGESTION: the user accepts, edits or rejects milestones (Doc 03 §5.8).
 */
export type RoadmapPhase = "profile_development" | "preparation" | "applications" | "transition";

export interface SuggestedMilestone {
  key: string; // stable key prevents duplicate suggestions
  phase: RoadmapPhase;
  title: string;
  titleSq: string;
  targetDate: string;
  reason: string;
}

export interface RoadmapInput {
  today: string;
  intakeYear: number; // e.g. 2028
  intakeMonth: number; // e.g. 9 for Fall
  graduation: string | null;
  englishTestCompleted: boolean;
  hasProjects: boolean;
  hasCompetitions: boolean;
  applicationDeadlines: Array<{ name: string; deadline: string }>;
}

const d = (y: number, m: number, day = 1) => `${y}-${String(m).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

function minusDays(iso: string, days: number): string {
  const t = Date.parse(iso + "T00:00:00Z") - days * 86_400_000;
  return new Date(t).toISOString().slice(0, 10);
}

export function suggestRoadmap(input: RoadmapInput): SuggestedMilestone[] {
  const Y = input.intakeYear;
  const out: SuggestedMilestone[] = [
    { key: "explore-programs", phase: "profile_development", title: "Shortlist summer schools and exchanges for next summer", titleSq: "Përzgjidh shkollat verore dhe shkëmbimet për verën e ardhshme", targetDate: d(Y - 2, 1, 31), reason: "Most summer programs close applications between January and April." },
    { key: "competition", phase: "profile_development", title: "Enter at least one programming or STEM competition", titleSq: "Merr pjesë në të paktën një gara programimi ose STEM", targetDate: d(Y - 2, 4, 30), reason: input.hasCompetitions ? "Builds on your existing competition record." : "No competitions are recorded in your profile yet." },
    { key: "project", phase: "profile_development", title: "Complete and document a technical project", titleSq: "Përfundo dhe dokumento një projekt teknik", targetDate: d(Y - 2, 6, 15), reason: input.hasProjects ? "Add depth to your project portfolio." : "No projects are recorded in your profile yet." },
    { key: "toefl-prep", phase: "preparation", title: "Begin structured TOEFL preparation", titleSq: "Fillo përgatitjen e strukturuar për TOEFL", targetDate: d(Y - 1, 7, 1), reason: "Leaves time for a retake before application deadlines." },
    { key: "toefl-exam", phase: "preparation", title: "Take the TOEFL iBT exam", titleSq: "Jep provimin TOEFL iBT", targetDate: d(Y - 1, 10, 15), reason: "Scores are needed before most January–March deadlines." },
    { key: "university-shortlist", phase: "preparation", title: "Finalize university shortlist (Dream / Target / Realistic)", titleSq: "Finalizo listën e universiteteve (Ëndërr / Synim / Realiste)", targetDate: d(Y - 1, 10, 31), reason: "Shortlist determines document and essay workload." },
    { key: "documents", phase: "preparation", title: "Gather transcripts, CV and recommendation requests", titleSq: "Mblidh transkriptet, CV-në dhe kërkesat për rekomandime", targetDate: d(Y - 1, 12, 1), reason: "Teachers need several weeks to write recommendations." },
    { key: "submit-apps", phase: "applications", title: "Submit university and scholarship applications", titleSq: "Dorëzo aplikimet për universitete dhe bursa", targetDate: d(Y, 3, 1), reason: "Main application window for Fall intake." },
    { key: "decisions", phase: "applications", title: "Track admission and scholarship decisions", titleSq: "Ndiq vendimet e pranimit dhe bursave", targetDate: d(Y, 6, 1), reason: "Compare offers before acceptance deadlines." },
    { key: "visa", phase: "transition", title: "Prepare visa documentation", titleSq: "Përgatit dokumentet për vizë", targetDate: d(Y, 6, 30), reason: "Visa processing for Kosovo citizens can take several weeks." },
    { key: "accommodation", phase: "transition", title: "Arrange accommodation", titleSq: "Siguro akomodimin", targetDate: d(Y, 7, 31), reason: "Student housing fills early." },
    { key: "enroll", phase: "transition", title: "Enroll and travel for the start of studies", titleSq: "Regjistrohu dhe udhëto për fillimin e studimeve", targetDate: d(Y, input.intakeMonth, 1), reason: "Target intake." },
  ].map((m) => ({ ...m, phase: m.phase as RoadmapPhase }));

  if (input.englishTestCompleted) {
    for (const m of out) if (m.key === "toefl-prep" || m.key === "toefl-exam") m.reason = "Already completed — you can dismiss this milestone.";
  }
  for (const a of input.applicationDeadlines) {
    out.push({
      key: `deadline-prep:${a.name}:${a.deadline}`,
      phase: "applications",
      title: `Finish documents for ${a.name}`,
      titleSq: `Përfundo dokumentet për ${a.name}`,
      targetDate: minusDays(a.deadline, 14),
      reason: `Two weeks before the ${a.deadline} deadline.`,
    });
  }
  // Keep future milestones only and sort chronologically.
  return out.filter((m) => m.targetDate >= input.today).sort((a, b) => a.targetDate.localeCompare(b.targetDate));
}

export function phaseOf(date: string, intakeYear: number): RoadmapPhase {
  if (date < `${intakeYear - 1}-07-01`) return "profile_development";
  if (date < `${intakeYear}-01-01`) return "preparation";
  if (date < `${intakeYear}-07-01`) return "applications";
  return "transition";
}
