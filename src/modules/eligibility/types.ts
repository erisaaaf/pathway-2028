import type { EligibilityOutcome, RuleResult } from "@/modules/shared/enums";

/** Profile facts used for eligibility. Missing facts are `null`, never guessed. */
export interface ProfileFacts {
  dateOfBirth: string | null; // YYYY-MM-DD
  citizenships: string[]; // ISO-3166 alpha-2, e.g. ["XK"]
  residenceCountry: string | null;
  educationCountry: string | null;
  currentGrade: number | null;
  expectedGraduation: string | null; // YYYY-MM-DD
  educationLevel: "secondary" | "undergraduate" | "graduate" | null;
  languages: LanguageFact[];
  fieldsOfInterest: string[];
}

export interface LanguageFact {
  language: string; // BCP-47, e.g. "en"
  test: string | null; // e.g. "TOEFL_IBT", "IELTS", "CEFR"
  score: number | null;
  level: string | null; // CEFR level e.g. "B2"
  status: "planned" | "completed";
}

export type AgeReference =
  | { kind: "fixed"; date: string }
  | { kind: "deadline" }
  | { kind: "program_start" }
  | { kind: "application_open" }
  | { kind: "unspecified" };

export type EligibilityRule =
  | { id: string; type: "age"; min?: number; max?: number; reference: AgeReference; required: boolean; evidenceId?: string | null; text?: string }
  | { id: string; type: "citizenship"; allow?: string[]; deny?: string[]; broadPhrase?: string; required: boolean; evidenceId?: string | null; text?: string }
  | { id: string; type: "residence"; allow?: string[]; deny?: string[]; required: boolean; evidenceId?: string | null; text?: string }
  | { id: string; type: "education_country"; allow?: string[]; deny?: string[]; required: boolean; evidenceId?: string | null; text?: string }
  | { id: string; type: "grade"; min?: number; max?: number; required: boolean; evidenceId?: string | null; text?: string }
  | { id: string; type: "graduation_year"; min?: number; max?: number; required: boolean; evidenceId?: string | null; text?: string }
  | { id: string; type: "education_level"; allowed: Array<"secondary" | "undergraduate" | "graduate">; required: boolean; evidenceId?: string | null; text?: string }
  | { id: string; type: "language"; language: string; test?: string; minScore?: number; minLevel?: string; required: boolean; evidenceId?: string | null; text?: string }
  | { id: string; type: "field"; fields: string[]; required: boolean; evidenceId?: string | null; text?: string }
  | { id: string; type: "custom"; text: string; required: boolean; evidenceId?: string | null };

/** Item-level dates that age references can point to. */
export interface ItemDates {
  deadline: string | null;
  programStart: string | null;
  applicationOpen: string | null;
}

export interface RuleEvaluation {
  ruleId: string;
  type: EligibilityRule["type"];
  result: RuleResult;
  required: boolean;
  reason: string; // human-readable English explanation (UI localizes via code)
  code: string; // machine reason code for localization
  evidenceId: string | null;
  missingFact?: keyof ProfileFacts;
}

export interface EligibilityResult {
  outcome: EligibilityOutcome;
  rules: RuleEvaluation[];
  satisfied: RuleEvaluation[];
  notSatisfied: RuleEvaluation[];
  unknown: RuleEvaluation[];
  missingFacts: Array<keyof ProfileFacts>;
  explanation: string;
  engineVersion: string;
}
