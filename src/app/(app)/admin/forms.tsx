"use client";
import { useState } from "react";
import { JsonForm } from "@/components/client";
import { Field, inputClass } from "@/components/ui";

const AUTH = ["official_primary", "official_partner", "trusted_secondary", "community"];
const CLAIMS = ["deadline", "eligibility", "funding", "tuition", "program_structure", "language", "general"];

/** Manual verification with an evidence excerpt. The server refuses "verified" without official evidence. */
export function VerifyForm({ kind, id, defaultUrl }: { kind: string; id: string; defaultUrl: string }) {
  return (
    <details className="mt-2">
      <summary className="cursor-pointer text-xs font-medium text-brand">Review</summary>
      <JsonForm path={`/admin/items/${kind}/${id}/verify`} submitLabel="Record decision" className="mt-2 grid gap-2 sm:grid-cols-2"
        transform={(v) => ({
          status: v.status, reason: v.reason, claims_checked: v.claims_checked ?? [],
          evidence: v.excerpt ? [{ source_url: v.source_url, excerpt: v.excerpt, claim_type: v.claim_type, authority: v.authority }] : [],
        })}>
        <Field label="Decision" htmlFor={`s-${id}`}><select id={`s-${id}`} name="status" className={inputClass}><option value="verified">Verified</option><option value="needs_review">Needs review</option><option value="unverified">Unverified</option><option value="rejected">Rejected</option></select></Field>
        <Field label="Reason" htmlFor={`r-${id}`}><input id={`r-${id}`} name="reason" required minLength={5} className={inputClass} /></Field>
        <Field label="Official source URL" htmlFor={`u-${id}`}><input id={`u-${id}`} name="source_url" type="url" defaultValue={defaultUrl} className={inputClass} /></Field>
        <Field label="Authority" htmlFor={`a-${id}`}><select id={`a-${id}`} name="authority" className={inputClass}>{AUTH.map((a) => <option key={a}>{a}</option>)}</select></Field>
        <Field label="Claim type" htmlFor={`c-${id}`}><select id={`c-${id}`} name="claim_type" className={inputClass}>{CLAIMS.map((a) => <option key={a}>{a}</option>)}</select></Field>
        <fieldset className="text-xs"><legend className="mb-1 font-medium">Claims checked</legend>{CLAIMS.map((c) => <label key={c} className="mr-3 inline-flex items-center gap-1"><input type="checkbox" name="claims_checked" data-kind="multi" value={c} />{c}</label>)}</fieldset>
        <div className="sm:col-span-2"><Field label="Exact official wording (excerpt)" htmlFor={`e-${id}`}><textarea id={`e-${id}`} name="excerpt" rows={2} className={`${inputClass} py-2`} /></Field></div>
      </JsonForm>
    </details>
  );
}

const tmpl = {
  opportunity: { title: "", provider_name: "", category_code: "summer_school", application_url: "https://", country_code: null, delivery_mode: "in_person", age_min: null, age_max: null, age_reference: "deadline", deadline_at: null, start_date: null, end_date: null, funding_type: "unknown", field_codes: ["computer_science"],
    rules: [{ rule_type: "citizenship", rule: { allow: ["XK"] }, required: true, human_text: "" }],
    evidence: [{ source_url: "https://", excerpt: "", claim_type: "deadline", authority: "official_primary" }] },
  scholarship: { title: "", provider_name: "", degree_level: "undergraduate", application_url: "https://", country_code: null, deadline_at: null, field_codes: [],
    coverage: [{ component: "tuition", coverage: "full" }, { component: "accommodation", coverage: "unknown" }, { component: "living_stipend", coverage: "unknown" }],
    rules: [], evidence: [{ source_url: "https://", excerpt: "", claim_type: "funding", authority: "official_primary" }] },
  program: { university_id: "", title: "", degree_level: "undergraduate", field_codes: ["computer_science"], official_url: "https://", duration_months: 36, tuition_status: "unknown",
    languages: [{ language_code: "en", confirmed: true }],
    components: [{ component_type: "minor", field_code: "aerospace_engineering", title: "", availability: "not_confirmed", evidence_url: null }],
    evidence: [{ source_url: "https://", excerpt: "", claim_type: "program_structure", authority: "official_primary" }] },
};

/**
 * JSON entry for real, evidence-backed records (no fake data). Validated by shared zod schemas;
 * records start as needs_review and must be verified separately.
 */
export function CatalogueEntry({ universities }: { universities: Array<{ id: string; name: string }> }) {
  const [type, setType] = useState<keyof typeof tmpl>("opportunity");
  return (
    <div>
      <div className="mb-2 flex gap-2 text-sm">{(Object.keys(tmpl) as Array<keyof typeof tmpl>).map((k) => <button key={k} type="button" onClick={() => setType(k)} className={`rounded-full border px-3 py-1 ${type === k ? "border-brand bg-brand-soft" : "border-paper-line"}`}>{k}</button>)}</div>
      {type === "program" && <p className="mb-2 text-xs text-ink-muted">University IDs: {universities.map((u) => `${u.name}=${u.id}`).join(" · ")}</p>}
      <JsonForm key={type} path={`/admin/catalogue/${type}`} submitLabel="Create (needs review)" transform={(v) => v.record as Record<string, unknown>}>
        <label htmlFor="rec" className="sr-only">Record JSON</label>
        <textarea id="rec" name="record" data-kind="json" rows={16} defaultValue={JSON.stringify(tmpl[type], null, 2)} className={`${inputClass} py-2 font-mono text-xs`} />
      </JsonForm>
    </div>
  );
}
