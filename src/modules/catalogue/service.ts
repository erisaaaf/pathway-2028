import type { SupabaseClient } from "@supabase/supabase-js";
import type { EligibilityRule, ItemDates } from "@/modules/eligibility/types";
import { classifyFunding, type CoverageLine } from "@/modules/funding/classify";
import type { FundingType, ItemType, VerificationStatus } from "@/modules/shared/enums";

export const TABLE: Record<ItemType, string> = {
  university: "universities",
  program: "academic_programs",
  scholarship: "scholarships",
  opportunity: "opportunities",
};
export const FK: Record<ItemType, string> = {
  university: "university_id",
  program: "program_id",
  scholarship: "scholarship_id",
  opportunity: "opportunity_id",
};
export const DETAIL_PATH: Record<ItemType, string> = {
  university: "/universities",
  program: "/programs",
  scholarship: "/scholarships",
  opportunity: "/opportunities",
};

export interface EvidenceView {
  id: string;
  claim_type: string;
  source_url: string;
  page_title: string | null;
  excerpt: string | null;
  captured_at: string;
  authority: string;
}

/** Convert stored rule rows into engine rules. Opportunity age columns become an age rule. */
export function rulesFromRows(rows: Array<Record<string, any>>, item?: Record<string, any>): EligibilityRule[] {
  const rules: EligibilityRule[] = rows.map((r) => ({ id: r.id, type: r.rule_type, required: r.required, evidenceId: r.evidence_id, text: r.human_text ?? undefined, ...(r.rule ?? {}) }) as EligibilityRule);
  if (item && (item.age_min != null || item.age_max != null) && !rules.some((r) => r.type === "age")) {
    const ref = item.age_reference ?? "unspecified";
    rules.push({
      id: "age-columns",
      type: "age",
      min: item.age_min ?? undefined,
      max: item.age_max ?? undefined,
      reference: ref === "fixed" ? { kind: "fixed", date: item.age_reference_date } : { kind: ref },
      required: true,
    } as EligibilityRule);
  }
  return rules;
}

export function datesOf(item: Record<string, any>): ItemDates {
  return { deadline: item.deadline_at ?? null, programStart: item.start_date ?? null, applicationOpen: item.opens_at ?? null };
}

export async function loadItem(supabase: SupabaseClient, kind: ItemType, id: string) {
  const { data: item, error } = await supabase.from(TABLE[kind]).select("*").eq("id", id).maybeSingle();
  if (error) throw new Error(error.message);
  if (!item) return null;
  const ruleCol = kind === "program" ? "program_id" : kind === "scholarship" ? "scholarship_id" : kind === "opportunity" ? "opportunity_id" : null;
  const [rules, evidence, verification, coverage, changes] = await Promise.all([
    ruleCol ? supabase.from("eligibility_rules").select("*").eq(ruleCol, id) : Promise.resolve({ data: [] as any[] }),
    supabase.from("source_evidence").select("id, claim_type, source_url, page_title, excerpt, captured_at, authority").eq("item_kind", kind).eq("item_id", id).order("captured_at", { ascending: false }).limit(20),
    supabase.from("verification_records").select("id, status, checked_at, method, policy, claims_checked, reason").eq("item_kind", kind).eq("item_id", id).order("checked_at", { ascending: false }).limit(5),
    kind === "scholarship" ? supabase.from("scholarship_coverage").select("*").eq("scholarship_id", id) : Promise.resolve({ data: [] as any[] }),
    supabase.from("item_change_log").select("id, field_name, old_value, new_value, changed_at").eq("item_kind", kind).eq("item_id", id).order("changed_at", { ascending: false }).limit(20),
  ]);
  const coverageLines: CoverageLine[] = (coverage.data ?? []).map((c: any) => ({ component: c.component, coverage: c.coverage, value: c.coverage_value, currency: c.currency, notes: c.cap_notes }));
  return {
    item: item as Record<string, any>,
    ruleRows: (rules.data ?? []) as Array<Record<string, any>>,
    rules: rulesFromRows((rules.data ?? []) as any[], item),
    evidence: (evidence.data ?? []) as EvidenceView[],
    verification: verification.data ?? [],
    coverage: coverageLines,
    funding: kind === "scholarship" ? classifyFunding(coverageLines) : null,
    changes: changes.data ?? [],
  };
}

/** Reported funding type: for scholarships always recomputed from coverage, never from labels. */
export function effectiveFunding(kind: ItemType, item: Record<string, any>, coverage: CoverageLine[] | null): FundingType {
  if (kind === "scholarship") return classifyFunding(coverage ?? []).type;
  return (item.funding_type as FundingType) ?? "unknown";
}

export function isActive(status: VerificationStatus, deadline: string | null, today: string) {
  return status !== "expired" && status !== "rejected" && !(deadline && deadline < today);
}
