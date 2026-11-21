import Link from "next/link";
import { pageContext } from "@/lib/page";
import { Badge, Card, EmptyState, LinkButton, PageHeader, SectionTitle } from "@/components/ui";
import { DeadlineIndicator, FundingBadge, VerificationBadge } from "@/components/trust";
import { ActionButton } from "@/components/client";

export const metadata = { title: "Saved" };

export default async function Saved() {
  const { supabase, user, t, locale, today } = await pageContext();
  const { data } = await supabase.from("saved_items")
    .select("*, universities(id,name,city,country_code), academic_programs(id,title,deadline_at,verification_status,universities(name)), scholarships(id,title,provider_name,funding_type,deadline_at,verification_status), opportunities(id,title,provider_name,deadline_at,verification_status,funding_type)")
    .eq("user_id", user.id).order("saved_at", { ascending: false });
  const rows = (data ?? []) as any[];
  const groups: Array<{ key: string; title: string; type: string; items: any[]; href: string; compare?: string }> = [
    { key: "universities", title: t.nav.universities, type: "university", items: rows.filter((r) => r.universities).map((r) => ({ ...r.universities, row: r, sub: [r.universities.city, r.universities.country_code].filter(Boolean).join(", ") })), href: "/universities" },
    { key: "academic_programs", title: t.universities.programs, type: "program", items: rows.filter((r) => r.academic_programs).map((r) => ({ ...r.academic_programs, row: r, sub: r.academic_programs.universities?.name })), href: "/programs", compare: "/compare?type=program" },
    { key: "scholarships", title: t.nav.scholarships, type: "scholarship", items: rows.filter((r) => r.scholarships).map((r) => ({ ...r.scholarships, row: r, sub: r.scholarships.provider_name })), href: "/scholarships", compare: "/compare?type=scholarship" },
    { key: "opportunities", title: t.nav.opportunities, type: "opportunity", items: rows.filter((r) => r.opportunities).map((r) => ({ ...r.opportunities, row: r, sub: r.opportunities.provider_name })), href: "/opportunities" },
  ];
  return (
    <>
      <PageHeader title={t.saved.title} />
      {rows.length === 0 ? <EmptyState title={t.saved.empty} action={<LinkButton href="/opportunities">{t.dashboard.exploreOpportunities}</LinkButton>} /> : (
        <div className="space-y-4">
          {groups.filter((g) => g.items.length).map((g) => (
            <Card key={g.key}>
              <SectionTitle action={g.compare && g.items.length > 1 ? <Link href={g.compare} className="text-sm text-brand">{t.common.compare}</Link> : undefined}>{g.title} <span className="text-ink-faint">({g.items.length})</span></SectionTitle>
              <ul className="divide-y divide-paper-line">
                {g.items.map((i) => (
                  <li key={i.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <Link href={`${g.href}/${i.id}`} className="font-medium text-navy-900 hover:underline">{i.title ?? i.name}</Link>
                      {i.sub && <p className="text-xs text-ink-muted">{i.sub}</p>}
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        {i.verification_status && <VerificationBadge status={i.verification_status} t={t} />}
                        {i.funding_type && <FundingBadge type={i.funding_type} t={t} />}
                        {i.row.category && <Badge tone="accent">{t.universities[i.row.category as "dream"]}</Badge>}
                        {"deadline_at" in i && <DeadlineIndicator deadline={i.deadline_at} today={today} t={t} locale={locale} />}
                      </div>
                      {i.row.user_notes && <p className="mt-1 text-xs italic text-ink-muted">“{i.row.user_notes}”</p>}
                    </div>
                    <ActionButton path={`/saved-items?item_type=${g.type}&item_id=${i.id}`} method="DELETE" variant="ghost">{t.common.remove}</ActionButton>
                  </li>
                ))}
              </ul>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
