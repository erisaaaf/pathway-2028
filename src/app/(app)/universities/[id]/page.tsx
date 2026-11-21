import Link from "next/link";
import { notFound } from "next/navigation";
import { pageContext, savedSet } from "@/lib/page";
import { formatMoney } from "@/lib/i18n";
import { Badge, Card, EmptyState, KeyValue, Notice, PageHeader, SectionTitle } from "@/components/ui";
import { SourcePanel, VerificationBadge } from "@/components/trust";
import { SaveToggle } from "@/components/client";
import { CategoryPicker } from "./category-picker";
import { loadItem } from "@/modules/catalogue/service";
import { uuid } from "@/lib/validation/schemas";

export default async function UniversityDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!uuid.safeParse(id).success) notFound();
  const { supabase, user, t, locale } = await pageContext();
  const loaded = await loadItem(supabase, "university", id);
  if (!loaded) notFound();
  const u = loaded.item;
  const [{ data: programs }, saved, { data: savedRow }, { data: country }] = await Promise.all([
    supabase.from("academic_programs").select("*, program_languages(language_code, confirmed), program_components(component_type, title, availability)").eq("university_id", id).order("title"),
    savedSet(supabase, user.id),
    supabase.from("saved_items").select("category, category_reason").eq("user_id", user.id).eq("university_id", id).maybeSingle(),
    supabase.from("countries").select("name, name_sq").eq("iso2", u.country_code).maybeSingle(),
  ]);
  const ug = (programs ?? []).filter((p) => p.degree_level === "undergraduate");

  return (
    <>
      <Link href="/universities" className="mb-3 inline-block text-sm text-brand">← {t.common.back}</Link>
      <PageHeader
        title={u.name}
        subtitle={[u.city, locale === "sq" ? country?.name_sq ?? country?.name : country?.name].filter(Boolean).join(", ")}
        actions={<><VerificationBadge status={u.verification_status} t={t} /><SaveToggle itemType="university" itemId={id} saved={saved.has(id)} labels={{ save: t.common.saveItem, saved: t.common.unsave }} /></>}
      />
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          {u.verification_status !== "verified" && <Notice>{t.verification.unverifiedWarning}</Notice>}
          <Card>
            <SectionTitle>{t.universities.programs}</SectionTitle>
            {ug.length === 0 ? (
              <EmptyState title={t.universities.noPrograms} body={t.empty.noData} action={u.website_url ? <a className="text-sm text-brand underline" href={u.website_url} target="_blank" rel="noopener noreferrer">{t.universities.website} ↗</a> : undefined} />
            ) : (
              <ul className="divide-y divide-paper-line">
                {ug.map((p: any) => {
                  const en = (p.program_languages ?? []).some((l: any) => l.language_code === "en" && l.confirmed);
                  return (
                    <li key={p.id} className="py-3">
                      <Link href={`/programs/${p.id}`} className="font-medium text-navy-900 hover:underline">{p.title}</Link>
                      <div className="mt-1 flex flex-wrap gap-1.5 text-xs">
                        {en ? <Badge tone="ok" icon="✓">{t.universities.englishTaught}</Badge> : <Badge tone="warn" icon="?">EN {t.common.unknown}</Badge>}
                        {p.duration_months && <Badge>{p.duration_months} {t.universities.months}</Badge>}
                        <Badge>{p.tuition_status === "unknown" ? `${t.universities.tuition}: ${t.common.unknown}` : p.tuition_status === "free" ? `${t.universities.tuition}: 0` : `${t.universities.tuition}: ${formatMoney(p.tuition_amount, p.tuition_currency, locale)}${p.tuition_status === "estimate" ? ` (${t.common.estimate})` : ""}`}</Badge>
                        {(p.program_components ?? []).filter((c: any) => c.availability === "formal" && c.component_type !== "major").slice(0, 3).map((c: any) => <Badge key={c.title} tone="brand">{c.component_type.replace("_", " ")}: {c.title}</Badge>)}
                        <VerificationBadge status={p.verification_status} t={t} />
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>
          <Card>
            <KeyValue items={[
              [t.universities.website, u.website_url ? <a href={u.website_url} className="text-brand" target="_blank" rel="noopener noreferrer">{u.website_url}</a> : t.common.unknown],
              ["Admissions", u.admissions_url ? <a href={u.admissions_url} className="text-brand" target="_blank" rel="noopener noreferrer">{u.admissions_url}</a> : t.common.notPublished],
              [t.universities.livingCosts, u.living_cost_estimate_monthly ? `${formatMoney(u.living_cost_estimate_monthly, u.living_cost_currency, locale)} / month (${t.common.estimate})` : t.common.unknown],
              ["Accommodation", u.accommodation_info ?? t.common.unknown],
            ]} />
          </Card>
        </div>
        <div className="space-y-4">
          <CategoryPicker universityId={id} current={savedRow?.category ?? null} reason={savedRow?.category_reason ?? null} t={t} />
          <SourcePanel evidence={loaded.evidence} lastChecked={u.last_checked_at ?? u.last_verified_at} officialUrl={u.website_url} t={t} locale={locale} />
        </div>
      </div>
    </>
  );
}
