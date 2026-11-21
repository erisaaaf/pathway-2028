import type { OpportunityCategory } from "@/modules/shared/enums";
import type { EligibilityRule } from "@/modules/eligibility/types";

/**
 * Deterministic claim extraction from announcement text. Every value returned is a
 * CLAIM with its excerpt; nothing here can set a record to verified. The optional AI
 * extractor (assistant/extractor.ts) produces the same shape and is validated with zod.
 */
export interface ExtractedClaims {
  category: OpportunityCategory | null;
  deadline: { value: string; excerpt: string } | null;
  ageRule: { rule: EligibilityRule; excerpt: string } | null;
  citizenshipPhrase: { phrase: string; excerpt: string } | null;
  fullyFundedPhrase: string | null; // marketing phrase — never used to classify funding
}

const MONTHS: Record<string, number> = {
  january: 1, february: 2, march: 3, april: 4, may: 5, june: 6, july: 7, august: 8,
  september: 9, october: 10, november: 11, december: 12,
  jan: 1, feb: 2, mar: 3, apr: 4, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12,
};

function excerptAround(text: string, index: number, len: number): string {
  const start = Math.max(0, index - 60);
  return text.slice(start, Math.min(text.length, index + len + 60)).trim();
}

const pad = (n: number) => String(n).padStart(2, "0");

export function extractDeadline(text: string): ExtractedClaims["deadline"] {
  const cue = /(deadline|apply by|applications? (?:close|due)|submit by|closing date|due date)[^.]{0,40}?/i;
  const cueMatch = cue.exec(text);
  if (!cueMatch) return null;
  const tail = text.slice(cueMatch.index, cueMatch.index + 120);
  // 15 March 2027 | March 15, 2027 | 2027-03-15 | 15.03.2027
  const patterns: Array<[RegExp, (m: RegExpExecArray) => string | null]> = [
    [/(\d{4})-(\d{2})-(\d{2})/, (m) => `${m[1]}-${m[2]}-${m[3]}`],
    [/(\d{1,2})\s+([A-Za-z]{3,9})\.?,?\s+(\d{4})/, (m) => (MONTHS[m[2]!.toLowerCase()] ? `${m[3]}-${pad(MONTHS[m[2]!.toLowerCase()]!)}-${pad(Number(m[1]))}` : null)],
    [/([A-Za-z]{3,9})\.?\s+(\d{1,2}),?\s+(\d{4})/, (m) => (MONTHS[m[1]!.toLowerCase()] ? `${m[3]}-${pad(MONTHS[m[1]!.toLowerCase()]!)}-${pad(Number(m[2]))}` : null)],
    [/(\d{1,2})\.(\d{1,2})\.(\d{4})/, (m) => `${m[3]}-${pad(Number(m[2]))}-${pad(Number(m[1]))}`],
  ];
  for (const [re, f] of patterns) {
    const m = re.exec(tail);
    if (m) {
      const v = f(m);
      if (v && !Number.isNaN(Date.parse(v))) return { value: v, excerpt: excerptAround(text, cueMatch.index, 80) };
    }
  }
  return null;
}

export function extractAgeRule(text: string): ExtractedClaims["ageRule"] {
  const range = /(?:aged?|between the ages of|ages)\s*(\d{1,2})\s*(?:-|–|to|and)\s*(\d{1,2})/i.exec(text);
  const min = /(?:at least|minimum age of|must be|over)\s*(\d{1,2})\s*(?:years? old|years)?/i.exec(text);
  const max = /(?:under|younger than|not older than|maximum age of)\s*(\d{1,2})/i.exec(text);
  let ruleMin: number | undefined;
  let ruleMax: number | undefined;
  let at = -1;
  if (range) {
    ruleMin = Number(range[1]);
    ruleMax = Number(range[2]);
    at = range.index;
  } else {
    if (min) { ruleMin = Number(min[1]); at = min.index; }
    if (max) {
      // "under 19" means max age 18
      ruleMax = /under|younger than/i.test(max[0]) ? Number(max[1]) - 1 : Number(max[1]);
      at = at < 0 ? max.index : at;
    }
  }
  if (ruleMin == null && ruleMax == null) return null;
  const refText = text.slice(Math.max(0, at), at + 160);
  const reference = /by the (?:application )?deadline|at the time of application|on the closing date/i.test(refText)
    ? ({ kind: "deadline" } as const)
    : /at the start of the program|when the program(?:me)? (?:starts|begins)/i.test(refText)
      ? ({ kind: "program_start" } as const)
      : ({ kind: "unspecified" } as const);
  return {
    rule: { id: "extracted-age", type: "age", min: ruleMin, max: ruleMax, reference, required: true },
    excerpt: excerptAround(text, at, 40),
  };
}

export function extractCategory(text: string): OpportunityCategory | null {
  const t = text.toLowerCase();
  const table: Array<[RegExp, OpportunityCategory]> = [
    [/hackathon/, "hackathon"],
    [/olympiad/, "olympiad"],
    [/coding (?:contest|competition|challenge)|programming (?:contest|competition)/, "coding_competition"],
    [/competition|contest|challenge/, "stem_competition"],
    [/summer school/, "summer_school"],
    [/summer camp|camp\b/, "summer_camp"],
    [/exchange/, "exchange"],
    [/internship/, "internship"],
    [/research/, "research"],
    [/space|aerospace|aviation|rocket/, "aerospace"],
    [/leadership|ambassador/, "leadership"],
    [/volunteer/, "volunteering"],
    [/conference|forum|summit/, "youth_conference"],
    [/mentorship|mentoring/, "mentorship"],
    [/certificat/, "certification"],
  ];
  for (const [re, c] of table) if (re.test(t)) return c;
  return null;
}

export function extractClaims(text: string): ExtractedClaims {
  const cit = /(open to (?:all )?international (?:students|applicants)|students from all countries|open worldwide)/i.exec(text);
  const funded = /(fully[- ]funded|full scholarship|all expenses (?:paid|covered))/i.exec(text);
  return {
    category: extractCategory(text),
    deadline: extractDeadline(text),
    ageRule: extractAgeRule(text),
    citizenshipPhrase: cit ? { phrase: cit[1]!, excerpt: excerptAround(text, cit.index, cit[0].length) } : null,
    fullyFundedPhrase: funded ? funded[1]! : null,
  };
}
