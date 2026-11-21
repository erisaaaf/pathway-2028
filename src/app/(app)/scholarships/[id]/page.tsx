import Link from "next/link";
import { notFound } from "next/navigation";
import { pageContext, savedSet } from "@/lib/page";
import { formatDate, formatMoney } from "@/lib/i18n";
import { Card, KeyValue, Notice, PageHeader, SectionTitle } from "@/components/ui";
import { CoverageTable, DeadlineIndicator, EligibilityPanel, MatchPanel, SourcePanel, VerificationBadge } from "@/components/trust";
import { SaveToggle, TrackButton } from "@/components/client";
import { loadItem } from "@/modules/catalogue/service";
import { personalize } from "@/modules/personalization/service";
import { uuid } from "@/lib/validation/schemas";

export default async function ScholarshipDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!uuid.safeParse(id).success) notFound();
  const { supabase, user, t, locale, today } = await pageContext();
  const loaded = await loadItem(supabase, "scholarship", id);
  if (!loaded) notFound();
  const s = loaded.item;
  const [saved, pers] = await Promise.all([savedSet(supabase, user.id), personalize(supabase, user.id, "scholarship", id)]);
  return (
    <>
      <Link href="/scholarships" className="mb-3 inline-block text-sm text-brand">← {t.common.back}</Link>
      <PageHeader
        title={s.title}
        subtitle={s.provider_name}
        actions={<>
          <SaveToggle itemType="scholarship" itemId={id} saved={saved.has(id)} labels={{ save: t.common.saveItem, saved: t.common.unsave }} />
          <TrackButton itemType="scholarship" itemId={id} name={s.title} deadline={s.deadline_at} label={t.common.addToApplications} />
        </>}
      />
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          {s.verification_status !== "verified" && <Notice>{t.verification.unverifiedWarning}</Notice>}
          {s.verification_status === "expired" && <Notice tone="neutral">{t.verification.expired}</Notice>}
          {loaded.funding && <CoverageTable lines={loaded.coverage} classification={loaded.funding} t={t} locale={locale} />}
          <Card>
            <div className="mb-3"><VerificationBadge status={s.verification_status} t={t} /></div>
            <KeyValue items={[
              [t.common.deadline, <DeadlineIndicator key="d" deadline={s.deadline_at} today={today} t={t} locale={locale} timezone={s.deadline_timezone} />],
              ["Opens", s.opens_at ? formatDate(s.opens_at, locale) : t.common.notPublished],
              [t.scholarships.level, s.degree_level ?? t.common.unknown],
              [t.scholarships.award, s.award_amount ? `${formatMoney(s.award_amount, s.award_currency, locale)}${s.award_frequency ? ` / ${s.award_frequency}` : ""}` : t.common.unknown],
              ["Renewable", s.renewable == null ? t.common.unknown : s.renewable ? `${t.common.yes}${s.renewal_conditions ? ` — ${s.renewal_conditions}` : ""}` : t.common.no],
              ["Application", s.application_url ? <a key="a" href={s.application_url} className="break-all text-brand" target="_blank" rel="noopener noreferrer">{s.application_url}</a> : t.common.notPublished],
            ]} />
            {s.description && <p className="mt-4 text-sm">{s.description}</p>}
          </Card>
          <EligibilityPanel result={pers?.eligibility ?? null} t={t} />
          {loaded.changes.length > 0 && (
            <Card>
              <SectionTitle>{t.verification.updated}</SectionTitle>
              <ul className="space-y-1 text-sm">{loaded.changes.map((c: any) => <li key={c.id}>{formatDate(c.changed_at, locale)} — {c.field_name}: {JSON.stringify(c.old_value)} → {JSON.stringify(c.new_value)}</li>)}</ul>
            </Card>
          )}
        </div>
        <div className="space-y-4">
          <MatchPanel match={pers?.match ?? null} t={t} />
          <SourcePanel evidence={loaded.evidence} lastChecked={s.last_checked_at} officialUrl={s.official_url ?? s.application_url} t={t} locale={locale} />
        </div>
      </div>
    </>
  );
}
