import type { ApplicationStatus } from "@/modules/shared/enums";

/**
 * Allowed application status transitions (Doc 05 §4.7 "validate state transitions").
 * Pre-submission stages are freely reorderable; after submission only forward/outcome moves,
 * plus withdrawal. Decisions can be corrected between each other (e.g. waitlisted → accepted).
 */
const PRE: ApplicationStatus[] = ["discovered", "interested", "planning", "preparing"];
const DECISIONS: ApplicationStatus[] = ["accepted", "rejected", "waitlisted"];

export function canTransition(from: ApplicationStatus, to: ApplicationStatus): boolean {
  if (from === to) return true;
  if (to === "withdrawn") return from !== "rejected";
  if (from === "withdrawn") return PRE.includes(to); // reopen a withdrawn plan
  if (PRE.includes(from)) return PRE.includes(to) || to === "submitted";
  if (from === "submitted") return to === "under_review" || to === "interview" || DECISIONS.includes(to);
  if (from === "under_review") return to === "interview" || DECISIONS.includes(to);
  if (from === "interview") return DECISIONS.includes(to);
  if (DECISIONS.includes(from)) return DECISIONS.includes(to);
  return false;
}

export function allowedNext(from: ApplicationStatus): ApplicationStatus[] {
  const all: ApplicationStatus[] = ["discovered", "interested", "planning", "preparing", "submitted", "under_review", "interview", "accepted", "rejected", "waitlisted", "withdrawn"];
  return all.filter((s) => canTransition(from, s));
}

/** Academic-year bucket for organizing applications, e.g. deadline 2028-01-15 → "2027/28". */
export function academicYearOf(date: string | null): string | null {
  if (!date) return null;
  const y = Number(date.slice(0, 4));
  const m = Number(date.slice(5, 7));
  const start = m >= 9 ? y : y - 1;
  return `${start}/${String((start + 1) % 100).padStart(2, "0")}`;
}
