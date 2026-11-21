import Link from "next/link";
import { notFound } from "next/navigation";
import { pageContext } from "@/lib/page";
import { createServiceClient } from "@/lib/supabase/server";
import { formatDate } from "@/lib/i18n";
import { Badge, Card, Field, PageHeader, SectionTitle, inputClass } from "@/components/ui";
import { VerificationBadge } from "@/components/trust";
import { ActionButton, JsonForm } from "@/components/client";
import { VerifyForm, CatalogueEntry } from "./forms";

export const metadata = { title: "Sources & review" };

/** Admin-only (role from the protected user_roles table, checked server-side). */
export default async function Admin() {
  const { supabase, t, locale } = await pageContext();
  const { data: isAdmin } = await supabase.rpc("has_role", { r: "admin" });
  if (isAdmin !== true) notFound();
  const svc = createServiceClient();
  const statuses = ["discovered", "unverified", "needs_review", "updated"];
  const [{ data: sources }, { data: runs }, { data: opps }, { data: schs }, { data: progs }, { data: dead }, { data: unis }] = await Promise.all([
    svc.from("sources").select("*").order("name"),
    svc.from("ingestion_runs").select("*, sources(name)").order("started_at", { ascending: false }).limit(15),
    svc.from("opportunities").select("id, title, provider_name, verification_status, application_url, first_seen_at").in("verification_status", statuses).order("first_seen_at", { ascending: false }).limit(30),
    svc.from("scholarships").select("id, title, provider_name, verification_status, official_url, first_seen_at").in("verification_status", statuses).order("first_seen_at", { ascending: false }).limit(30),
    svc.from("academic_programs").select("id, title, verification_status, official_url").in("verification_status", statuses).limit(30),
    svc.from("jobs").select("id, kind, last_error, attempts, created_at").eq("state", "dead").order("created_at", { ascending: false }).limit(10),
    svc.from("universities").select("id, name").order("name"),
  ]);
  const queue = [
    ...(opps ?? []).map((o) => ({ ...o, kind: "opportunity", url: o.application_url, href: `/opportunities/${o.id}` })),
    ...(schs ?? []).map((s) => ({ ...s, kind: "scholarship", url: s.official_url, href: `/scholarships/${s.id}` })),
    ...(progs ?? []).map((p) => ({ ...p, kind: "program", provider_name: "", url: p.official_url, href: `/programs/${p.id}` })),
  ];
  return (
    <>
      <PageHeader title={t.nav.admin} subtitle="Official-source registry, ingestion health and verification queue." />
      <div className="space-y-4">
        <Card>
          <SectionTitle>Sources ({(sources ?? []).length})</SectionTitle>
          <p className="mb-3 text-xs text-ink-muted">A source is crawled only when enabled AND its terms are reviewed as permitted. robots.txt is checked before every fetch; logins, CAPTCHAs and paywalls are never bypassed.</p>
          <ul className="divide-y divide-paper-line">
            {(sources ?? []).map((s) => (
              <li key={s.id} className="flex flex-col gap-2 py-3 lg:flex-row lg:items-center lg:justify-between">
                <div className="min-w-0">
                  <p className="font-medium text-navy-900">{s.name} <span className="text-xs font-normal text-ink-muted">· {s.domain} · {s.access_method} · {s.item_kind}</span></p>
                  <p className="break-all text-xs text-ink-muted">{s.feed_url ?? s.base_url}</p>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    <Badge tone={s.enabled ? "ok" : "neutral"}>{s.enabled ? "enabled" : "disabled"}</Badge>
                    <Badge tone={s.terms_review_status === "permitted" ? "ok" : s.terms_review_status === "prohibited" ? "bad" : "warn"}>terms: {s.terms_review_status}</Badge>
                    <Badge>{s.authority}</Badge>
                    {s.last_success_at && <Badge tone="ok">ok {formatDate(s.last_success_at, locale)}</Badge>}
                    {s.last_error && <Badge tone="bad" title={s.last_error}>error ×{s.consecutive_failures}</Badge>}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {s.terms_review_status !== "permitted" && <ActionButton path={`/admin/sources/${s.id}`} method="PATCH" body={{ terms_review_status: "permitted" }} confirm="Confirm you reviewed this site's terms and robots.txt and automated access is permitted.">Mark terms permitted</ActionButton>}
                  <ActionButton path={`/admin/sources/${s.id}`} method="PATCH" body={{ enabled: !s.enabled }}>{s.enabled ? "Disable" : "Enable"}</ActionButton>
                  {s.enabled && s.terms_review_status === "permitted" && <ActionButton path="/admin/ingestion-runs" body={{ source_id: s.id }} variant="primary">Run now</ActionButton>}
                  <ActionButton path={`/admin/sources/${s.id}`} method="DELETE" variant="ghost" confirm={t.common.confirmDelete}>{t.common.delete}</ActionButton>
                </div>
              </li>
            ))}
          </ul>
          <details className="mt-3">
            <summary className="cursor-pointer text-sm font-medium text-brand">＋ Register source</summary>
            <JsonForm path="/admin/sources" submitLabel={t.common.add} resetOnSuccess className="mt-3 grid gap-3 sm:grid-cols-3">
              <Field label="Name" htmlFor="sn"><input id="sn" name="name" required className={inputClass} /></Field>
              <Field label="Provider" htmlFor="sprov"><input id="sprov" name="provider_name" required className={inputClass} /></Field>
              <Field label="Official domain" htmlFor="sd" hint="e.g. daad.de"><input id="sd" name="domain" required className={inputClass} /></Field>
              <Field label="Base URL (https)" htmlFor="sb"><input id="sb" name="base_url" type="url" required className={inputClass} /></Field>
              <Field label="Feed / listing URL" htmlFor="sf"><input id="sf" name="feed_url" type="url" data-kind="nullable" className={inputClass} /></Field>
              <Field label="Terms URL" htmlFor="st"><input id="st" name="terms_url" type="url" data-kind="nullable" className={inputClass} /></Field>
              <Field label="Access method" htmlFor="sm"><select id="sm" name="access_method" className={inputClass}><option value="rss">RSS</option><option value="atom">Atom</option><option value="api">API</option><option value="html">HTML (fallback)</option></select></Field>
              <Field label="Source type" htmlFor="sty"><select id="sty" name="source_type" className={inputClass}>{["government", "university", "scholarship_provider", "international_organization", "nonprofit", "employer", "secondary_listing", "other"].map((x) => <option key={x}>{x}</option>)}</select></Field>
              <Field label="Authority" htmlFor="sa"><select id="sa" name="authority" className={inputClass}>{["official_primary", "official_partner", "trusted_secondary", "community", "unknown"].map((x) => <option key={x}>{x}</option>)}</select></Field>
              <Field label="Records are" htmlFor="sk"><select id="sk" name="item_kind" className={inputClass}><option value="opportunity">Opportunities</option><option value="scholarship">Scholarships</option></select></Field>
              <Field label="Country (ISO)" htmlFor="sc"><input id="sc" name="country_code" data-kind="nullable" maxLength={2} className={inputClass} /></Field>
              <Field label="Poll every (hours)" htmlFor="sp"><input id="sp" name="polling_interval_hours" type="number" data-kind="number" defaultValue={24} className={inputClass} /></Field>
            </JsonForm>
          </details>
        </Card>

        <Card>
          <SectionTitle>Verification queue ({queue.length})</SectionTitle>
          {queue.length === 0 ? <p className="text-sm text-ink-muted">Empty.</p> : (
            <ul className="divide-y divide-paper-line">
              {queue.map((q) => (
                <li key={q.id} className="py-3">
                  <div className="flex flex-wrap items-center gap-2"><Badge>{q.kind}</Badge><VerificationBadge status={q.verification_status} t={t} /><Link href={q.href} className="font-medium text-navy-900 hover:underline">{q.title}</Link><span className="text-xs text-ink-muted">{q.provider_name}</span></div>
                  {q.url && <a href={q.url} target="_blank" rel="noopener noreferrer nofollow" className="break-all text-xs text-brand">{q.url}</a>}
                  <VerifyForm kind={q.kind} id={q.id} defaultUrl={q.url ?? ""} />
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <SectionTitle>Add record with official evidence</SectionTitle>
          <CatalogueEntry universities={unis ?? []} />
        </Card>

        <Card>
          <SectionTitle>Recent ingestion runs</SectionTitle>
          <ul className="space-y-1 text-sm">
            {(runs ?? []).map((r: any) => <li key={r.id}><Badge tone={r.status === "succeeded" ? "ok" : r.status === "failed" ? "bad" : "neutral"}>{r.status}</Badge> {r.sources?.name} · {formatDate(r.started_at, locale, undefined, true)} · found {r.records_found}, new {r.records_created}, updated {r.records_updated}, unchanged {r.records_unchanged}{r.error_summary ? ` · ${r.error_summary}` : ""}</li>)}
          </ul>
          {(dead ?? []).length > 0 && (<><p className="mt-4 text-xs font-semibold uppercase text-bad">Dead-letter jobs</p><ul className="text-xs">{(dead ?? []).map((d) => <li key={d.id}>{d.kind} ×{d.attempts}: {d.last_error}</li>)}</ul></>)}
        </Card>
      </div>
    </>
  );
}
