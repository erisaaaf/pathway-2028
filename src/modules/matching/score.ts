import type { EligibilityOutcome, FundingType, VerificationStatus } from "@/modules/shared/enums";
import { daysBetween } from "@/modules/shared/dates";

/**
 * Relevance scoring (Doc 02 §8.2, Doc 09 §9). This is NOT an admission probability and
 * never overrides eligibility: an ineligible item is capped at a low score and flagged.
 */
export const MATCH_SCORE_VERSION = "1.0.0";

export interface MatchInput {
  itemFields: string[]; // normalized field codes, e.g. "computer_science"
  itemCountry: string | null;
  itemCategory?: string | null;
  fundingType: FundingType;
  deadline: string | null;
  verification: VerificationStatus;
  eligibility: EligibilityOutcome;
  englishTaught?: boolean | null;
  hasPreferredCombination?: boolean;
}

export interface MatchPreferences {
  fields: string[];
  preferredCountries: string[];
  preferredCategories: string[];
  fundingPriority: "full_ride_first" | "any";
  today: string;
}

export interface MatchFactor {
  code: string;
  label: string;
  weight: number; // points contributed (can be negative)
}

export interface MatchResult {
  score: number; // 0..100
  positive: MatchFactor[];
  gaps: MatchFactor[];
  explanation: string;
  version: string;
}

const FUNDING_POINTS: Record<FundingType, number> = {
  full_ride: 20, full_tuition: 14, partial: 7, stipend_only: 6, fee_waiver: 3, other: 2, self_funded: 0, unknown: 2,
};

export function scoreMatch(item: MatchInput, prefs: MatchPreferences): MatchResult {
  const positive: MatchFactor[] = [];
  const gaps: MatchFactor[] = [];
  const add = (code: string, label: string, weight: number) => (weight >= 0 ? positive : gaps).push({ code, label, weight });

  const fieldHits = item.itemFields.filter((f) => prefs.fields.includes(f));
  if (fieldHits.length > 0) add("field_match", `Matches your interests: ${fieldHits.join(", ")}`, Math.min(30, 18 + 6 * (fieldHits.length - 1)));
  else if (item.itemFields.length > 0) add("field_mismatch", "Outside your listed academic interests", -5);

  if (item.hasPreferredCombination) add("combination", "Offers one of your preferred degree combinations", 10);

  if (item.itemCountry && prefs.preferredCountries.includes(item.itemCountry)) add("country", "In one of your preferred countries", 10);
  if (item.itemCategory && prefs.preferredCategories.includes(item.itemCategory)) add("category", "In a category you follow", 6);
  if (item.englishTaught === true) add("english", "Taught in English", 6);
  if (item.englishTaught === false) add("not_english", "Not confirmed as English-taught", -10);

  const fundPts = prefs.fundingPriority === "full_ride_first" ? FUNDING_POINTS[item.fundingType] : Math.min(10, FUNDING_POINTS[item.fundingType]);
  if (item.fundingType === "unknown") add("funding_unknown", "Funding coverage not confirmed", 0);
  else if (fundPts > 0) add("funding", `Funding: ${item.fundingType.replace("_", " ")}`, fundPts);

  if (item.deadline) {
    const days = daysBetween(prefs.today, item.deadline);
    if (days < 0) add("deadline_passed", "Deadline has passed", -40);
    else if (days < 7) add("deadline_tight", "Deadline in less than a week", 2);
    else add("deadline_feasible", "Enough time to prepare an application", 8);
  } else {
    add("deadline_unknown", "Deadline not published", 0);
  }

  if (item.verification === "verified") add("verified", "Verified against an official source", 8);
  else if (item.verification === "needs_review" || item.verification === "updated") add("needs_review", "Information needs review", -4);
  else if (item.verification === "expired") add("expired", "Listing expired", -40);

  if (item.eligibility === "eligible" || item.eligibility === "likely_eligible") add("eligibility_known", "Published requirements fit your profile", 10);
  else if (item.eligibility === "potentially_eligible") add("eligibility_partial", "Some requirements still unconfirmed", 3);

  const raw = [...positive, ...gaps].reduce((s, f) => s + f.weight, 0);
  let score = Math.max(0, Math.min(100, Math.round(raw)));
  if (item.eligibility === "ineligible") {
    gaps.push({ code: "ineligible", label: "You do not meet a required condition", weight: 0 });
    score = Math.min(score, 15);
  }
  const explanation =
    "Relevance to your interests and preferences — not a prediction of admission or award. " +
    (positive.length ? `Strengths: ${positive.map((p) => p.label).join("; ")}.` : "");
  return { score, positive, gaps, explanation, version: MATCH_SCORE_VERSION };
}
