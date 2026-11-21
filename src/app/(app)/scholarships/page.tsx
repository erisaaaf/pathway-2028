import Link from "next/link";
import { pageContext, savedSet } from "@/lib/page";
import { formatMoney } from "@/lib/i18n";
import { Card, EmptyState, LinkButton, PageHeader } from "@/components/ui";
import { DeadlineIndicator, FundingBadge, VerificationBadge } from "@/components/trust";
import { FilterBar, Pagination } from "@/components/filters";
import { SaveToggle } from "@/components/client";
import { scholarshipFilters, searchScholarships } from "@/modules/catalogue/search";

export const metadata = { title: "Scholarships" };

export default async function Scholarships({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const { supabase, user, t, locale, today } = await pageContext();
  const sp = await searchParams;
  const parsed = scholarshipFilters.safeParse(sp);
  const f = parsed.success ? parsed.data : scholarshipFilters.parse({});
  const [{ rows, total }, saved, { data: countries }] = await Promise.all([
    searchScholarships(supabase, f, today),
    savedSet(supabase, user.id),
    supabase.from("countries").select("iso2, name, name_sq").order("name"),
  ]);
  const sq = locale === "sq";
  return (
    <>
      <PageHeader title={t.scholarships.title} subtitle={t.scholarships.subtitle} actions={<LinkButton href="/compare?type=scholarship" variant="secondary">{t.common.compare}</LinkButton>} />
      <FilterBar
        basePath="/scholarships" params={sp} t={t} searchPlaceholder={t.common.search}
        sortOptions={[["funding", t.settings.fundingPriority], ["deadline", t.common.deadline], ["newest", "↓"]]}
        filters={[
          { name: "funding", label: t.scholarships.coverage, type: "select", options: (["full_ride", "full_tuition", "partial", "stipend_only", "unknown"] as const).map((k) => [k, t.funding[k]]) },
          { name: "level", label: t.scholarships.level, type: "select", options: [["undergraduate", "Bachelor"], ["pre_university", "Pre-university"], ["graduate", "Graduate"]] },
          { name: "country", label: t.common.country, type: "select", options: (countries ?? []).map((c) => [c.iso2, sq ? c.name_sq ?? c.name : c.name]) },
          { name: "verification", label: t.verification.verified, type: "select", options: (["verified", "needs_review", "unverified", "updated"] as const).map((k) => [k, t.verification[k]]) },
        ]}
      />
      <p className="mb-3 text-sm text-ink-muted" aria-live="polite">{total} {t.common.results}</p>
      {rows.length === 0 ? <EmptyState title={t.empty.noResults} body={total === 0 && !sp.q ? t.empty.noData : t.empty.broaden} /> : (
        <ul className="grid gap-3 md:grid-cols-2">
          {rows.map((s) => (
            <Card as="li" key={s.id}>
              <div className="flex flex-wrap gap-1.5"><FundingBadge type={s.funding_type} t={t} /><VerificationBadge status={s.verification_status} t={t} /></div>
              <Link href={`/scholarships/${s.id}`} className="mt-2 block text-base font-semibold text-navy-900 hover:underline">{s.title}</Link>
              <p className="text-sm text-ink-muted">{s.provider_name}{s.country_code ? ` · ${s.country_code}` : ""}{s.award_amount ? ` · ${formatMoney(s.award_amount, s.award_currency, locale)}` : ""}</p>
              <div className="mt-2"><DeadlineIndicator deadline={s.deadline_at} today={today} t={t} locale={locale} /></div>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <SaveToggle itemType="scholarship" itemId={s.id} saved={saved.has(s.id)} labels={{ save: t.common.saveItem, saved: t.common.unsave }} />
                {s.official_url && <a href={s.official_url} target="_blank" rel="noopener noreferrer" className="text-sm text-brand hover:underline">{t.common.officialSource} ↗</a>}
              </div>
            </Card>
          ))}
        </ul>
      )}
      <Pagination basePath="/scholarships" params={sp} page={f.page} pageSize={f.page_size} total={total} t={t} />
    </>
  );
}
