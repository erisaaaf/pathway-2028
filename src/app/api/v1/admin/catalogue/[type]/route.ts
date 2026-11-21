import { z } from "zod";
import { ApiError, audit, requireRole, route } from "@/lib/api/handler";
import { createServiceClient } from "@/lib/supabase/server";
import { opportunityInput, programInput, scholarshipInput } from "@/lib/validation/schemas";
import { canonicalizeUrl, fingerprint } from "@/modules/discovery/normalize";
import { classifyFunding } from "@/modules/funding/classify";

/**
 * Evidence-backed manual entry. Every record requires official evidence excerpts, starts as
 * needs_review, and must then pass the verify endpoint — no record is born "verified".
 */
export const POST = route({ maxBodyBytes: 200_000, body: z.record(z.unknown()) }, async ({ supabase, user, params, body, requestId }) => {
  await requireRole(supabase, "admin");
  const svc = createServiceClient();
  const type = z.enum(["opportunity", "scholarship", "program"]).parse(params.type);
  let id: string;
  if (type === "opportunity") {
    const v = opportunityInput.parse(body);
    const canon = canonicalizeUrl(v.application_url);
    const { evidence, rules, ...row } = v;
    const { data, error } = await svc.from("opportunities").insert({ ...row, canonical_url: canon, fingerprint: fingerprint(v.provider_name, v.title, v.deadline_at ?? v.start_date ?? null), verification_status: "needs_review", last_checked_at: new Date().toISOString() }).select("id").single();
    if (error?.code === "23505") throw new ApiError(409, "DUPLICATE", "An opportunity with this official URL already exists.");
    if (error) throw new Error(error.message);
    id = data.id;
    for (const r of rules) await svc.from("eligibility_rules").insert({ opportunity_id: id, rule_type: r.rule_type, rule: r.rule, required: r.required, human_text: r.human_text });
    for (const e of evidence) await svc.from("source_evidence").insert({ item_kind: "opportunity", item_id: id, ...e });
  } else if (type === "scholarship") {
    const v = scholarshipInput.parse(body);
    const { evidence, rules, coverage, ...row } = v;
    const cls = classifyFunding(coverage.map((c) => ({ component: c.component, coverage: c.coverage, value: c.coverage_value })));
    const { data, error } = await svc.from("scholarships").insert({ ...row, official_url: v.application_url, canonical_url: canonicalizeUrl(v.application_url), fingerprint: fingerprint(v.provider_name, v.title, v.deadline_at ?? null), funding_type: cls.type, funding_classified_at: new Date().toISOString(), verification_status: "needs_review", last_checked_at: new Date().toISOString() }).select("id").single();
    if (error?.code === "23505") throw new ApiError(409, "DUPLICATE", "A scholarship with this official URL already exists.");
    if (error) throw new Error(error.message);
    id = data.id;
    if (coverage.length) await svc.from("scholarship_coverage").insert(coverage.map((c) => ({ ...c, scholarship_id: id })));
    for (const r of rules) await svc.from("eligibility_rules").insert({ scholarship_id: id, rule_type: r.rule_type, rule: r.rule, required: r.required, human_text: r.human_text });
    for (const e of evidence) await svc.from("source_evidence").insert({ item_kind: "scholarship", item_id: id, ...e });
  } else {
    const v = programInput.parse(body);
    const { evidence, languages, components, ...row } = v;
    const { data, error } = await svc.from("academic_programs").insert({ ...row, verification_status: "needs_review", last_checked_at: new Date().toISOString() }).select("id").single();
    if (error) throw new Error(error.message);
    id = data.id;
    await svc.from("program_languages").insert(languages.map((l) => ({ ...l, program_id: id })));
    if (components.length) await svc.from("program_components").insert(components.map((c) => ({ ...c, program_id: id })));
    for (const e of evidence) await svc.from("source_evidence").insert({ item_kind: "program", item_id: id, ...e });
  }
  await audit("catalogue.create", user.id, type, id, requestId);
  return { id, verification_status: "needs_review" };
});
