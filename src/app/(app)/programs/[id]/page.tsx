import Link from "next/link";
import { notFound } from "next/navigation";
import { pageContext, savedSet } from "@/lib/page";
import { formatMoney } from "@/lib/i18n";
import { Badge, Card, KeyValue, Notice, PageHeader, SectionTitle, type Tone } from "@/components/ui";
import { DeadlineIndicator, EligibilityPanel, MatchPanel, SourcePanel, VerificationBadge } from "@/components/trust";
import { SaveToggle, TrackButton } from "@/components/client";
import { loadItem } from "@/modules/catalogue/service";
import { personalize } from "@/modules/personalization/service";
import { loadProfileBundle } from "@/modules/profile/service";
import { uuid } from "@/lib/validation/schemas";

const AVAIL_TONE: Record<string, Tone> = { formal: "ok", individually_selectable: "brand", electives_only: "warn", not_confirmed: "neutral" };

export default async function ProgramDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!uuid.safeParse(id).success) notFound();
  const { supabase, user, t, locale, today } = await pageContext();
  const loaded = await loadItem(supabase, "program", id);
  if (!loaded) notFound();
  const p = loaded.item;
  const bundle = await loadProfileBundle(supabase, user.id);
  const [{ data: uni }, { data: comps }, { data: langs }, saved, pers] = await Promise.all([
    supabase.from("universities").select("id, name, city, country_code").eq("id", p.university_id).single(),
    supabase.from("program_components").select("*").eq("program_id", id),
    supabase.from("program_languages").select("*").eq("program_id", id),
    savedSet(supabase, user.id),
    personalize(supabase, user.id, "program", id, bundle),
  ]);
  const english = (langs ?? []).some((l) => l.language_code === "en" && l.confirmed);

  // Each preferred combination vs the program's evidenced structure. Never inferred from course names.
  const combos = bundle.combinations.map((c) => {
    const need = c.kind === "major_minor" ? "minor" : c.kind === "double_major" ? "double_major" : "major";
    const field = c.kind === "single" ? c.primary_field : c.secondary_field;
    const hit = (comps ?? []).find((x) => x.field_code === field && x.component_type === need);
    return { label: `${c.primary_field.replace(/_/g, " ")}${c.secondary_field ? (c.kind === "double_major" ? " + " : " / minor: ") + c.secondary_field.replace(/_/g, " ") : ""}`, availability: hit?.availability ?? "not_confirmed", evidence: hit?.evidence_url ?? null };
  });

  return (
    <>
      <Link href={uni ? `/universities/${uni.id}` : "/universities"} className="mb-3 inline-block text-sm text-brand">← {uni?.name ?? t.common.back}</Link>
      <PageHeader
        title={p.title}
        subtitle={[p.credential, uni?.name, uni?.city].filter(Boolean).join(" · ")}
        actions={<>
          <SaveToggle itemType="program" itemId={id} saved={saved.has(id)} labels={{ save: t.common.saveItem, saved: t.common.unsave }} />
          <TrackButton itemType="program" itemId={id} name={`${p.title} — ${uni?.name ?? ""}`} deadline={p.deadline_at} label={t.common.addToApplications} />
        </>}
      />
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          {p.verification_status !== "verified" && <Notice>{t.verification.unverifiedWarning}</Notice>}
          <Card>
            <div className="mb-3 flex flex-wrap gap-1.5"><VerificationBadge status={p.verification_status} t={t} />{english ? <Badge tone="ok" icon="✓">{t.universities.englishTaught}</Badge> : <Badge tone="warn" icon="?">English {t.common.unknown}</Badge>}</div>
            <KeyValue items={[
              [t.universities.duration, p.duration_months ? `${p.duration_months} ${t.universities.months}` : t.common.unknown],
              [t.universities.tuition, p.tuition_status === "unknown" ? t.common.unknown : p.tuition_status === "free" ? "0" : `${formatMoney(p.tuition_amount, p.tuition_currency, locale)} / ${p.tuition_period ?? "?"}${p.tuition_status === "estimate" ? ` (${t.common.estimate})` : ""}`],
              [t.universities.semesterFee, p.semester_fee_amount != null ? formatMoney(p.semester_fee_amount, p.semester_fee_currency, locale) : t.common.unknown],
              [t.universities.toefl, p.toefl_min_score ?? p.english_requirement_text ?? t.common.notPublished],
              [t.common.deadline, <DeadlineIndicator key="d" deadline={p.deadline_at} today={today} t={t} locale={locale} timezone={p.deadline_timezone} />],
              [t.universities.admission, p.admission_requirements ?? t.common.notPublished],
            ]} />
            {p.description && <p className="mt-4 text-sm text-ink">{p.description}</p>}
          </Card>
          <Card>
            <SectionTitle>{t.universities.combos}</SectionTitle>
            <p className="mb-3 text-xs text-ink-muted">{t.universities.comboWarning}</p>
            {(comps ?? []).length > 0 ? (
              <ul className="space-y-2">
                {(comps ?? []).map((c) => (
                  <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-paper-line px-3 py-2 text-sm">
                    <span><span className="mr-1 text-xs uppercase text-ink-faint">{c.component_type.replace("_", " ")}</span>{c.title}</span>
                    <span className="flex items-center gap-2"><Badge tone={AVAIL_TONE[c.availability]}>{t.universities[c.availability as "formal"]}</Badge>{c.evidence_url && <a href={c.evidence_url} target="_blank" rel="noopener noreferrer" className="text-xs text-brand">{t.common.officialSource} ↗</a>}</span>
                  </li>
                ))}
              </ul>
            ) : <p className="text-sm text-ink-muted">{t.universities.not_confirmed}</p>}
            {combos.length > 0 && (
              <>
                <p className="mb-2 mt-4 text-xs font-semibold uppercase tracking-wide text-ink-faint">{t.profile.combinations}</p>
                <ul className="space-y-1.5">{combos.map((c) => <li key={c.label} className="flex items-center justify-between gap-2 text-sm"><span className="capitalize">{c.label}</span><Badge tone={AVAIL_TONE[c.availability]}>{t.universities[c.availability as "formal"]}</Badge></li>)}</ul>
              </>
            )}
          </Card>
          <EligibilityPanel result={pers?.eligibility ?? null} t={t} />
        </div>
        <div className="space-y-4">
          <MatchPanel match={pers?.match ?? null} t={t} />
          <SourcePanel evidence={loaded.evidence} lastChecked={p.last_checked_at} officialUrl={p.official_url} t={t} locale={locale} />
        </div>
      </div>
    </>
  );
}
