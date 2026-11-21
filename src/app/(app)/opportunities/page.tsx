import Link from "next/link";
import { pageContext, savedSet } from "@/lib/page";
import { Badge, Card, EmptyState, PageHeader } from "@/components/ui";
import { DeadlineIndicator, FundingBadge, VerificationBadge } from "@/components/trust";
import { FilterBar, Pagination } from "@/components/filters";
import { SaveToggle } from "@/components/client";
import { opportunityFilters, searchOpportunities } from "@/modules/catalogue/search";

export const metadata = { title: "Opportunities" };

export default async function Opportunities({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const { supabase, user, t, locale, today } = await pageContext();
  const sp = await searchParams;
  const parsed = opportunityFilters.safeParse(sp);
  const f = parsed.success ? parsed.data : opportunityFilters.parse({});
  const [{ rows, total }, saved, { data: cats }, { data: countries }] = await Promise.all([
    searchOpportunities(supabase, f, today),
    savedSet(supabase, user.id),
    supabase.from("opportunity_categories").select("code, name, name_sq").order("name"),
    supabase.from("countries").select("iso2, name, name_sq").order("name"),
  ]);
  const sq = locale === "sq";
  const catName = (c: string | null) => (cats ?? []).find((x) => x.code === c)?.[sq ? "name_sq" : "name"] ?? c;
  return (
    <>
      <PageHeader title={t.opportunities.title} subtitle={t.opportunities.subtitle} />
      <FilterBar
        basePath="/opportunities" params={sp} t={t} searchPlaceholder={t.common.search}
        sortOptions={[["deadline", t.common.deadline], ["newest", "↓"]]}
        filters={[
          { name: "category", label: t.common.category, type: "select", options: (cats ?? []).map((c) => [c.code, sq ? c.name_sq ?? c.name : c.name]) },
          { name: "country", label: t.common.country, type: "select", options: (countries ?? []).map((c) => [c.iso2, sq ? c.name_sq ?? c.name : c.name]) },
          { name: "mode", label: t.opportunities.format, type: "select", options: [["in_person", t.common.inPerson], ["online", t.common.online], ["hybrid", t.common.hybrid]] },
          { name: "funding", label: t.scholarships.coverage, type: "select", options: (["full_ride", "partial", "self_funded", "unknown"] as const).map((k) => [k, t.funding[k]]) },
          { name: "age", label: t.opportunities.age, type: "number", min: 10, max: 30 },
          { name: "verification", label: t.verification.verified, type: "select", options: (["verified", "needs_review", "unverified", "discovered"] as const).map((k) => [k, t.verification[k]]) },
        ]}
      />
      <p className="mb-3 text-sm text-ink-muted" aria-live="polite">{total} {t.common.results}</p>
      {rows.length === 0 ? <EmptyState title={t.empty.noResults} body={total === 0 && !sp.q ? t.empty.noData : t.empty.broaden} /> : (
        <ul className="grid gap-3 md:grid-cols-2">
          {rows.map((o) => (
            <Card as="li" key={o.id}>
              <div className="flex flex-wrap gap-1.5">
                {o.category_code && <Badge tone="brand">{catName(o.category_code)}</Badge>}
                <VerificationBadge status={o.verification_status} t={t} />
                <FundingBadge type={o.funding_type} t={t} />
              </div>
              <Link href={`/opportunities/${o.id}`} className="mt-2 block text-base font-semibold text-navy-900 hover:underline">{o.title}</Link>
              <p className="text-sm text-ink-muted">{o.provider_name}{o.location_text ? ` · ${o.location_text}` : o.country_code ? ` · ${o.country_code}` : ""}{o.delivery_mode === "online" ? ` · ${t.common.online}` : ""}</p>
              {(o.age_min || o.age_max) && <p className="mt-1 text-xs text-ink-muted">{t.opportunities.age}: {o.age_min ?? "–"}–{o.age_max ?? "–"}</p>}
              <div className="mt-2"><DeadlineIndicator deadline={o.deadline_at} today={today} t={t} locale={locale} /></div>
              {o.is_recurring && !o.cycle_confirmed && <p className="mt-1 text-xs text-warn">{t.opportunities.recurring}</p>}
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <SaveToggle itemType="opportunity" itemId={o.id} saved={saved.has(o.id)} labels={{ save: t.common.saveItem, saved: t.common.unsave }} />
                {o.application_url && <a href={o.application_url} target="_blank" rel="noopener noreferrer nofollow" className="text-sm text-brand hover:underline">{t.common.officialSource} ↗</a>}
              </div>
            </Card>
          ))}
        </ul>
      )}
      <Pagination basePath="/opportunities" params={sp} page={f.page} pageSize={f.page_size} total={total} t={t} />
    </>
  );
}
