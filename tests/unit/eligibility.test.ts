import { describe, expect, it } from "vitest";
import { evaluateEligibility } from "@/modules/eligibility/engine";
import type { EligibilityRule, ProfileFacts } from "@/modules/eligibility/types";
import { ageOn } from "@/modules/shared/dates";

// Synthetic student matching the initial configuration (fictional test identity).
const kosovoStudent: ProfileFacts = {
  dateOfBirth: "2010-01-30",
  citizenships: ["XK"],
  residenceCountry: "XK",
  educationCountry: "XK",
  currentGrade: 11,
  expectedGraduation: "2028-06-15",
  educationLevel: "secondary",
  languages: [{ language: "en", test: "TOEFL_IBT", score: null, level: null, status: "planned" }],
  fieldsOfInterest: ["computer_science", "aerospace_engineering"],
};
const noDates = { deadline: null, programStart: null, applicationOpen: null };

describe("age calculation", () => {
  it("counts completed years against the reference date", () => {
    expect(ageOn("2010-01-30", "2026-01-29")).toBe(15);
    expect(ageOn("2010-01-30", "2026-01-30")).toBe(16);
  });
  it("handles 29 February birthdays (reached on 1 March in non-leap years)", () => {
    expect(ageOn("2008-02-29", "2026-02-28")).toBe(17);
    expect(ageOn("2008-02-29", "2026-03-01")).toBe(18);
    expect(ageOn("2008-02-29", "2028-02-29")).toBe(20);
  });
  it("rejects invalid dates", () => {
    expect(ageOn("2010-02-30", "2026-01-01")).toBeNull();
  });
});

describe("eligibility engine", () => {
  it("Kosovo student applying to a global opportunity with explicit XK eligibility", () => {
    const rules: EligibilityRule[] = [
      { id: "c", type: "citizenship", allow: ["XK", "AL", "MK"], required: true },
      { id: "a", type: "age", min: 15, max: 18, reference: { kind: "deadline" }, required: true },
      { id: "g", type: "grade", min: 10, max: 12, required: true },
    ];
    const r = evaluateEligibility(rules, kosovoStudent, { ...noDates, deadline: "2027-03-01" });
    expect(r.outcome).toBe("eligible");
    expect(r.satisfied).toHaveLength(3);
  });

  it("student who is too young for a program fails, measured at program start", () => {
    const rules: EligibilityRule[] = [{ id: "a", type: "age", min: 18, reference: { kind: "program_start" }, required: true }];
    const r = evaluateEligibility(rules, kosovoStudent, { ...noDates, programStart: "2027-07-01" });
    expect(r.outcome).toBe("ineligible");
    expect(r.notSatisfied[0]?.code).toBe("age_too_young");
    expect(r.notSatisfied[0]?.reason).toContain("17");
  });

  it("uses the provider's exact reference date, not today's age", () => {
    const rule: EligibilityRule = { id: "a", type: "age", min: 17, reference: { kind: "fixed", date: "2027-01-30" }, required: true };
    expect(evaluateEligibility([rule], kosovoStudent, noDates).outcome).toBe("eligible");
    const before: EligibilityRule = { ...rule, reference: { kind: "fixed", date: "2027-01-29" } };
    expect(evaluateEligibility([before], kosovoStudent, noDates).outcome).toBe("ineligible");
  });

  it("opportunity with missing age requirement reference stays Unknown, never Pass", () => {
    const rules: EligibilityRule[] = [
      { id: "c", type: "citizenship", allow: ["XK"], required: true },
      { id: "a", type: "age", min: 16, reference: { kind: "deadline" }, required: true },
    ];
    const r = evaluateEligibility(rules, kosovoStudent, noDates); // deadline unpublished
    expect(r.rules.find((x) => x.ruleId === "a")?.result).toBe("unknown");
    expect(r.outcome).not.toBe("eligible");
    expect(r.outcome).toBe("potentially_eligible");
  });

  it("unspecified age reference is Unknown", () => {
    const r = evaluateEligibility([{ id: "a", type: "age", max: 19, reference: { kind: "unspecified" }, required: true }], kosovoStudent, noDates);
    expect(r.rules[0]?.result).toBe("unknown");
    expect(r.outcome).toBe("insufficient_data");
  });

  it("does not infer Kosovo eligibility from 'open to international students'", () => {
    const r = evaluateEligibility([{ id: "c", type: "citizenship", broadPhrase: "open to international students", required: true }], kosovoStudent, noDates);
    expect(r.rules[0]?.result).toBe("unknown");
    expect(r.outcome).toBe("insufficient_data");
  });

  it("missing profile facts produce Unknown and are reported", () => {
    const empty: ProfileFacts = { ...kosovoStudent, dateOfBirth: null, citizenships: [], currentGrade: null };
    const r = evaluateEligibility(
      [
        { id: "a", type: "age", min: 15, reference: { kind: "fixed", date: "2027-01-01" }, required: true },
        { id: "c", type: "citizenship", allow: ["XK"], required: true },
        { id: "g", type: "grade", min: 10, required: true },
      ],
      empty,
      noDates,
    );
    expect(r.rules.every((x) => x.result === "unknown")).toBe(true);
    expect(r.outcome).toBe("insufficient_data");
    expect(r.missingFacts).toEqual(expect.arrayContaining(["dateOfBirth", "citizenships", "currentGrade"]));
  });

  it("planned TOEFL is not treated as a completed qualification", () => {
    const r = evaluateEligibility([{ id: "l", type: "language", language: "en", test: "TOEFL_IBT", minScore: 90, required: true }], kosovoStudent, noDates);
    expect(r.rules[0]?.code).toBe("language_planned");
    expect(r.rules[0]?.result).toBe("unknown");
  });

  it("completed TOEFL score below minimum fails; above passes; other tests are not converted", () => {
    const withScore = (score: number, test = "TOEFL_IBT"): ProfileFacts => ({ ...kosovoStudent, languages: [{ language: "en", test, score, level: null, status: "completed" }] });
    const rule: EligibilityRule = { id: "l", type: "language", language: "en", test: "TOEFL_IBT", minScore: 90, required: true };
    expect(evaluateEligibility([rule], withScore(85), noDates).outcome).toBe("ineligible");
    expect(evaluateEligibility([rule], withScore(100), noDates).outcome).toBe("eligible");
    expect(evaluateEligibility([rule], withScore(7, "IELTS"), noDates).rules[0]?.code).toBe("language_test_mismatch");
  });

  it("denied residence fails even if citizenship passes", () => {
    const r = evaluateEligibility(
      [
        { id: "c", type: "citizenship", allow: ["XK"], required: true },
        { id: "r", type: "residence", deny: ["XK"], required: true },
      ],
      kosovoStudent,
      noDates,
    );
    expect(r.outcome).toBe("ineligible");
  });

  it("no rules captured => insufficient data; conflicts => needs review; optional unknown => likely", () => {
    expect(evaluateEligibility([], kosovoStudent, noDates).outcome).toBe("insufficient_data");
    const rules: EligibilityRule[] = [{ id: "c", type: "citizenship", allow: ["XK"], required: true }];
    expect(evaluateEligibility(rules, kosovoStudent, noDates, { conflicting: true }).outcome).toBe("needs_review");
    const r = evaluateEligibility([...rules, { id: "x", type: "custom", text: "Prior robotics experience preferred", required: false }], kosovoStudent, noDates);
    expect(r.outcome).toBe("likely_eligible");
  });

  it("graduation year window", () => {
    const r = evaluateEligibility([{ id: "y", type: "graduation_year", min: 2029, required: true }], kosovoStudent, noDates);
    expect(r.outcome).toBe("ineligible");
  });
});
