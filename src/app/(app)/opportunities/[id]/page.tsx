import Link from "next/link";
import { notFound } from "next/navigation";
import { pageContext, savedSet } from "@/lib/page";
import { formatDate, formatMoney } from "@/lib/i18n";
import { Badge, Card, KeyValue, Notice, PageHeader, SectionTitle } from "@/components/ui";
import { DeadlineIndicator, EligibilityPanel, FundingBadge, MatchPanel, SourcePanel, VerificationBadge } from "@/components/trust";
import { SaveToggle, TrackButton } from "@/components/client";
import { loadItem } from "@/modules/catalogue/service";
import { personalize } from "@/modules/personalization/service";
import { uuid } from "@/lib/validation/schemas";

export default async function OpportunityDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!uuid.safeParse(id).success) notFound();
  const { supabase, user, t, locale, today } = await pageContext();
  const loaded = await loadItem(supabase, "opportunity", id);
  if (!loaded) notFound();
  const o = loaded.item;
  const [saved, pers, { data: cat }] = await Promise.all([
    savedSet(supabase, user.id),
    personalize(supabase, user.id, "opportunity", id),
    supabase.from("opportunity_categories").select("name, name_sq").eq("code", o.category_code ?? "").maybeSingle(),
  ]);
  const mode = o.delivery_mode === "online" ? t.common.online : o.delivery_mode === "hybrid" ? t.common.hybrid : o.delivery_mode === "in_person" ? t.common.inPerson : t.common.unknown;
  return (
    <>
      <Link href="/opportunities" className="mb-3 inline-block text-sm text-brand">← {t.common.back}</Link>
      <PageHeader
        title={o.title}
        subtitle={o.provider_name}
        actions={<>
          <SaveToggle itemType="opportunity" itemId={id} saved={saved.has(id)} labels={{ save: t.common.saveItem, saved: t.common.unsave }} />
          <TrackButton itemType="opportunity" itemId={id} name={o.title} deadline={o.deadline_at} label={t.common.addToApplications} />
        </>}
      />
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          {o.verification_status !== "verified" && <Notice>{t.verification.unverifiedWarning}</Notice>}
          {o.is_recurring && !o.cycle_confirmed && <Notice tone="accent">{t.opportunities.recurring}</Notice>}
          <Card>
            <div className="mb-3 flex flex-wrap gap-1.5">
              {cat && <Badge tone="brand">{locale === "sq" ? cat.name_sq ?? cat.name : cat.name}</Badge>}
              <VerificationBadge status={o.verification_status} t={t} /><FundingBadge type={o.funding_type} t={t} />
            </div>
            <KeyValue items={[
              [t.opportunities.organizer, o.provider_name],
              [t.opportunities.format, `${mode}${o.location_text ? ` — ${o.location_text}` : ""}`],
              [t.common.deadline, <DeadlineIndicator key="d" deadline={o.deadline_at} today={today} t={t} locale={locale} timezone={o.deadline_timezone} />],
              [t.opportunities.dates, o.start_date ? `${formatDate(o.start_date, locale)}${o.end_date ? ` – ${formatDate(o.end_date, locale)}` : ""}` : t.common.notPublished],
              [t.opportunities.age, o.age_min || o.age_max ? `${o.age_min ?? "–"}–${o.age_max ?? "–"} (${o.age_reference ?? "unspecified"}${o.age_reference_date ? ` ${o.age_reference_date}` : ""})` : t.common.notPublished],
              ["Cost", o.cost_amount != null ? formatMoney(o.cost_amount, o.cost_currency, locale) : t.common.unknown],
              [t.opportunities.materials, o.required_materials?.length ? o.required_materials.join(", ") : t.common.notPublished],
              ["Application", o.application_url ? <a key="a" href={o.application_url} className="break-all text-brand" target="_blank" rel="noopener noreferrer nofollow">{o.application_url}</a> : t.common.notPublished],
            ]} />
            {o.description && <p className="mt-4 whitespace-pre-line text-sm">{o.description}</p>}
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
          <SourcePanel evidence={loaded.evidence} lastChecked={o.last_checked_at} officialUrl={o.application_url} t={t} locale={locale} />
        </div>
      </div>
    </>
  );
}
