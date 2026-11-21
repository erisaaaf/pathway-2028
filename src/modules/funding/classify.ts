import type { CostComponent, CoverageType, FundingType } from "@/modules/shared/enums";

export interface CoverageLine {
  component: CostComponent;
  coverage: CoverageType;
  value?: number | null; // percentage (0-100) or amount
  currency?: string | null;
  notes?: string | null;
}

export interface FundingClassification {
  type: FundingType;
  covered: CostComponent[];
  partiallyCovered: CostComponent[];
  notCovered: CostComponent[];
  unknown: CostComponent[];
  flags: string[]; // explanation codes, e.g. "living_costs_unknown"
  summary: string;
}

export const FUNDING_CLASSIFIER_VERSION = "1.0.0";

const LIVING: CostComponent[] = ["meals", "living_stipend"];

function state(lines: CoverageLine[], c: CostComponent): "full" | "partial" | "none" | "unknown" {
  const line = lines.find((l) => l.component === c);
  if (!line || line.coverage === "unknown") return "unknown";
  if (line.coverage === "not_covered") return "none";
  if (line.coverage === "full") return "full";
  if (line.coverage === "percentage") return (line.value ?? 0) >= 100 ? "full" : "partial";
  // fixed_amount: for living costs a stipend/allowance counts as coverage; for tuition it is
  // only full if explicitly marked full, because amounts and tuition may differ.
  return LIVING.includes(c) || c === "accommodation" ? "full" : "partial";
}

/**
 * Classify funding strictly from component coverage (Doc 04 §4.3, Doc 09 §8).
 * Titles/marketing labels are never inputs. Tuition-only can never be a full ride.
 */
export function classifyFunding(lines: CoverageLine[]): FundingClassification {
  const all: CostComponent[] = ["tuition", "mandatory_fees", "accommodation", "meals", "living_stipend", "travel", "insurance", "books"];
  const covered: CostComponent[] = [];
  const partiallyCovered: CostComponent[] = [];
  const notCovered: CostComponent[] = [];
  const unknownC: CostComponent[] = [];
  for (const c of all) {
    const s = state(lines, c);
    if (s === "full") covered.push(c);
    else if (s === "partial") partiallyCovered.push(c);
    else if (s === "none") notCovered.push(c);
    else unknownC.push(c);
  }

  const flags: string[] = [];
  const tuition = state(lines, "tuition");
  const accommodation = state(lines, "accommodation");
  const living = LIVING.map((c) => state(lines, c));
  const livingCovered = living.includes("full");
  const livingUnknown = !livingCovered && living.every((s) => s === "unknown");
  const fees = state(lines, "mandatory_fees");

  let type: FundingType;
  if (lines.length === 0 || lines.every((l) => l.coverage === "unknown")) {
    type = "unknown";
    flags.push("coverage_not_established");
  } else if (tuition === "full") {
    if (accommodation === "full" && livingCovered && fees !== "none" && fees !== "partial") {
      type = "full_ride";
      if (fees === "unknown") {
        // Essentials covered but mandatory fees not confirmed: still not presented as certain.
        type = "full_tuition";
        flags.push("fees_unknown_blocks_full_ride");
      }
    } else {
      type = "full_tuition";
      if (accommodation === "unknown" || livingUnknown) flags.push("living_costs_unknown");
      if (accommodation === "none" || (!livingCovered && !livingUnknown)) flags.push("living_costs_not_covered");
      if (fees === "none") flags.push("mandatory_fees_not_covered");
    }
  } else if (tuition === "partial") {
    type = "partial";
  } else if (tuition === "none") {
    if (livingCovered || accommodation === "full") type = "stipend_only";
    else if (state(lines, "application_fee") === "full") type = "fee_waiver";
    else type = "other";
  } else {
    // Tuition coverage unknown.
    type = livingCovered || accommodation === "full" ? "partial" : "unknown";
    flags.push("tuition_coverage_unknown");
  }

  const summary =
    type === "full_ride"
      ? "Covers tuition, accommodation and living costs."
      : type === "full_tuition"
        ? "Covers tuition only; living costs may remain your responsibility."
        : type === "partial"
          ? "Covers part of the costs."
          : type === "stipend_only"
            ? "Provides a stipend or living support but not tuition."
            : type === "unknown"
              ? "Coverage has not been confirmed from official sources."
              : "Other financial support.";

  return { type, covered, partiallyCovered, notCovered, unknown: unknownC, flags, summary };
}

/** Priority ranking for sorting: full ride first, then full tuition (Doc 01 §4.1). */
export const FUNDING_PRIORITY: Record<FundingType, number> = {
  full_ride: 0,
  full_tuition: 1,
  partial: 2,
  stipend_only: 3,
  fee_waiver: 4,
  other: 5,
  self_funded: 6,
  unknown: 7,
};
