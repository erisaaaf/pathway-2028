import { ageOn } from "@/modules/shared/dates";
import type {
  AgeReference,
  EligibilityResult,
  EligibilityRule,
  ItemDates,
  ProfileFacts,
  RuleEvaluation,
} from "./types";

export const ELIGIBILITY_ENGINE_VERSION = "1.0.0";

const CEFR = ["A1", "A2", "B1", "B2", "C1", "C2"];

type Partial = Omit<RuleEvaluation, "ruleId" | "type" | "required" | "evidenceId">;

const pass = (reason: string, code: string): Partial => ({ result: "pass", reason, code });
const fail = (reason: string, code: string): Partial => ({ result: "fail", reason, code });
const unknown = (reason: string, code: string, missingFact?: keyof ProfileFacts): Partial => ({
  result: "unknown",
  reason,
  code,
  missingFact,
});

function resolveReferenceDate(ref: AgeReference, dates: ItemDates): { date: string | null; label: string } {
  switch (ref.kind) {
    case "fixed":
      return { date: ref.date, label: `on ${ref.date}` };
    case "deadline":
      return { date: dates.deadline, label: "at the application deadline" };
    case "program_start":
      return { date: dates.programStart, label: "at the program start date" };
    case "application_open":
      return { date: dates.applicationOpen, label: "when applications open" };
    case "unspecified":
      return { date: null, label: "on an unspecified date" };
  }
}

function inList(values: string[], list: string[]): boolean {
  const set = new Set(list.map((c) => c.toUpperCase()));
  return values.some((v) => set.has(v.toUpperCase()));
}

function countryRule(
  values: string[],
  allow: string[] | undefined,
  deny: string[] | undefined,
  noun: string,
  missingFact: keyof ProfileFacts,
): Partial {
  if (values.length === 0) return unknown(`Your ${noun} is not in your profile.`, `${noun}_missing`, missingFact);
  if (deny && deny.length && inList(values, deny)) return fail(`Your ${noun} is on the provider's excluded list.`, `${noun}_denied`);
  if (allow && allow.length) {
    return inList(values, allow)
      ? pass(`Your ${noun} is on the provider's eligible list.`, `${noun}_allowed`)
      : fail(`Your ${noun} is not on the provider's eligible list.`, `${noun}_not_allowed`);
  }
  if (deny && deny.length) return pass(`Your ${noun} is not excluded by the provider.`, `${noun}_not_denied`);
  return unknown(`The provider has not published an explicit ${noun} list.`, `${noun}_rule_unclear`);
}

function evaluateRule(rule: EligibilityRule, p: ProfileFacts, dates: ItemDates): Partial {
  switch (rule.type) {
    case "age": {
      if (rule.min == null && rule.max == null) return { result: "not_applicable", reason: "No age limit.", code: "age_none" };
      if (!p.dateOfBirth) return unknown("Your date of birth is not in your profile.", "dob_missing", "dateOfBirth");
      const ref = resolveReferenceDate(rule.reference, dates);
      if (!ref.date) {
        return unknown(
          rule.reference.kind === "unspecified"
            ? "The provider does not state on which date age is measured."
            : `Age is measured ${ref.label}, but that date has not been published.`,
          "age_reference_unknown",
        );
      }
      const age = ageOn(p.dateOfBirth, ref.date);
      if (age == null) return unknown("Age could not be calculated from the stored dates.", "age_invalid");
      if (rule.min != null && age < rule.min) return fail(`You will be ${age} ${ref.label}; the minimum is ${rule.min}.`, "age_too_young");
      if (rule.max != null && age > rule.max) return fail(`You will be ${age} ${ref.label}; the maximum is ${rule.max}.`, "age_too_old");
      return pass(`You will be ${age} ${ref.label}, within the allowed range.`, "age_ok");
    }
    case "citizenship": {
      if (!rule.allow?.length && !rule.deny?.length) {
        // A broad phrase like "open to international students" does NOT establish Kosovo eligibility (Doc 09 §7).
        return unknown(
          rule.broadPhrase
            ? `The provider only says "${rule.broadPhrase}"; it does not confirm your citizenship is eligible.`
            : "The provider has not published citizenship rules.",
          "citizenship_rule_unclear",
        );
      }
      return countryRule(p.citizenships, rule.allow, rule.deny, "citizenship", "citizenships");
    }
    case "residence":
      return countryRule(p.residenceCountry ? [p.residenceCountry] : [], rule.allow, rule.deny, "residence", "residenceCountry");
    case "education_country":
      return countryRule(p.educationCountry ? [p.educationCountry] : [], rule.allow, rule.deny, "country of education", "educationCountry");
    case "grade": {
      if (p.currentGrade == null) return unknown("Your current grade is not in your profile.", "grade_missing", "currentGrade");
      if (rule.min != null && p.currentGrade < rule.min) return fail(`You are in grade ${p.currentGrade}; the minimum is ${rule.min}.`, "grade_too_low");
      if (rule.max != null && p.currentGrade > rule.max) return fail(`You are in grade ${p.currentGrade}; the maximum is ${rule.max}.`, "grade_too_high");
      return pass(`Grade ${p.currentGrade} is within the allowed range.`, "grade_ok");
    }
    case "graduation_year": {
      if (!p.expectedGraduation) return unknown("Your expected graduation date is not in your profile.", "graduation_missing", "expectedGraduation");
      const year = Number(p.expectedGraduation.slice(0, 4));
      if (rule.min != null && year < rule.min) return fail(`You graduate in ${year}; the earliest allowed is ${rule.min}.`, "graduation_too_early");
      if (rule.max != null && year > rule.max) return fail(`You graduate in ${year}; the latest allowed is ${rule.max}.`, "graduation_too_late");
      return pass(`Graduation in ${year} fits the provider's window.`, "graduation_ok");
    }
    case "education_level": {
      if (!p.educationLevel) return unknown("Your education level is not in your profile.", "education_level_missing", "educationLevel");
      return rule.allowed.includes(p.educationLevel)
        ? pass("Your education level is accepted.", "education_level_ok")
        : fail(`The program is for ${rule.allowed.join("/")} students.`, "education_level_mismatch");
    }
    case "language": {
      const facts = p.languages.filter((l) => l.language === rule.language);
      if (facts.length === 0) return unknown(`No ${rule.language.toUpperCase()} proficiency is recorded in your profile.`, "language_missing", "languages");
      const completed = facts.filter((l) => l.status === "completed");
      if (completed.length === 0) {
        // Planned qualifications are not completed qualifications (Doc 02 §8.1).
        return unknown("Your language test is planned but not yet taken, so the requirement cannot be confirmed.", "language_planned");
      }
      if (rule.minScore != null) {
        const sameTest = completed.filter((l) => !rule.test || l.test === rule.test);
        if (sameTest.length === 0) return unknown(`The provider requires ${rule.test}; your recorded test differs and scores are not converted automatically.`, "language_test_mismatch");
        const best = Math.max(...sameTest.map((l) => l.score ?? -1));
        if (best < 0) return unknown("Your test score is not recorded.", "language_score_missing", "languages");
        return best >= rule.minScore
          ? pass(`Your score ${best} meets the minimum ${rule.minScore}.`, "language_ok")
          : fail(`Your score ${best} is below the minimum ${rule.minScore}.`, "language_score_low");
      }
      if (rule.minLevel) {
        const need = CEFR.indexOf(rule.minLevel.toUpperCase());
        const have = Math.max(...completed.map((l) => CEFR.indexOf((l.level ?? "").toUpperCase())));
        if (have < 0 || need < 0) return unknown("Your CEFR level is not recorded.", "language_level_missing", "languages");
        return have >= need ? pass(`Level ${CEFR[have]} meets ${rule.minLevel}.`, "language_ok") : fail(`Level ${CEFR[have]} is below ${rule.minLevel}.`, "language_level_low");
      }
      return pass("You have a completed language qualification.", "language_ok");
    }
    case "field": {
      if (p.fieldsOfInterest.length === 0) return unknown("Your fields of interest are not in your profile.", "fields_missing", "fieldsOfInterest");
      return inList(p.fieldsOfInterest, rule.fields)
        ? pass("Your interests match the program's fields.", "field_ok")
        : fail("The program is restricted to fields outside your stated interests.", "field_mismatch");
    }
    case "custom":
      return unknown(`Manual check required: "${rule.text}"`, "custom_manual");
  }
}

/**
 * Transparent rule evaluation (Doc 02 §8.1, Doc 09 §7).
 * Guarantees: Unknown never becomes Pass; any required Fail -> ineligible; no rules -> insufficient_data.
 */
export function evaluateEligibility(
  rules: EligibilityRule[],
  profile: ProfileFacts,
  dates: ItemDates,
  options: { conflicting?: boolean } = {},
): EligibilityResult {
  const evaluations: RuleEvaluation[] = rules.map((rule) => ({
    ruleId: rule.id,
    type: rule.type,
    required: rule.required,
    evidenceId: rule.evidenceId ?? null,
    ...evaluateRule(rule, profile, dates),
  }));

  const satisfied = evaluations.filter((e) => e.result === "pass");
  const notSatisfied = evaluations.filter((e) => e.result === "fail");
  const unknownRules = evaluations.filter((e) => e.result === "unknown");
  const requiredFails = notSatisfied.filter((e) => e.required);
  const requiredUnknown = unknownRules.filter((e) => e.required);
  const missingFacts = [...new Set(unknownRules.map((e) => e.missingFact).filter((f): f is keyof ProfileFacts => !!f))];

  let outcome: EligibilityResult["outcome"];
  let explanation: string;
  if (requiredFails.length > 0) {
    outcome = "ineligible";
    explanation = `Not eligible: ${requiredFails.map((r) => r.reason).join(" ")}`;
  } else if (options.conflicting) {
    outcome = "needs_review";
    explanation = "Official sources conflict on the requirements; this needs manual review.";
  } else if (evaluations.length === 0) {
    outcome = "insufficient_data";
    explanation = "The provider's eligibility rules have not been captured yet, so eligibility cannot be assessed.";
  } else if (requiredUnknown.length === 0 && unknownRules.length === 0) {
    outcome = "eligible";
    explanation = "All published requirements are satisfied by your profile.";
  } else if (requiredUnknown.length === 0) {
    outcome = "likely_eligible";
    explanation = "All required conditions are satisfied; some optional conditions could not be confirmed.";
  } else if (satisfied.length > 0 && requiredUnknown.length <= satisfied.filter((s) => s.required).length) {
    outcome = "potentially_eligible";
    explanation = `No requirement fails, but ${requiredUnknown.length} required condition(s) could not be confirmed.`;
  } else {
    outcome = "insufficient_data";
    explanation = "Too many required conditions are unknown to assess eligibility.";
  }

  return {
    outcome,
    rules: evaluations,
    satisfied,
    notSatisfied,
    unknown: unknownRules,
    missingFacts,
    explanation,
    engineVersion: ELIGIBILITY_ENGINE_VERSION,
  };
}
