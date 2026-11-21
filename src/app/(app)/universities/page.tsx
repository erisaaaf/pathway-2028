import Link from "next/link";
import { pageContext, savedSet } from "@/lib/page";
import { Badge, Card, EmptyState, Notice, PageHeader } from "@/components/ui";
import { VerificationBadge } from "@/components/trust";
import { FilterBar, Pagination } from "@/components/filters";
import { SaveToggle } from "@/components/client";
import { searchUniversities, universityFilters } from "@/modules/catalogue/search";

export const metadata = { title: "Universities" };

export default async function Universities({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const { supabase, user, t, prefs, locale } = await pageContext();
  const sp = await searchParams;
  const parsed = universityFilters.safeParse(sp);
  const f = parsed.success ? parsed.data : universityFilters.parse({});
  const excluded: string[] = prefs.excluded_university_countries ?? ["US"];
  const [{ rows, total }, saved, { data: countries }, { data: fields }] = await Promise.all([
    searchUniversities(supabase, f, excluded),
    savedSet(supabase, user.id),
    supabase.from("countries").select("iso2, name, name_sq").order("name"),
    supabase.from("fields_of_study").select("code, name, name_sq").not("parent_code", "is", null).order("name"),
  ]);
  const sq = locale === "sq";
  const countryName = (c: string) => (countries ?? []).find((x) => x.iso2 === c)?.[sq ? "name_sq" : "name"] ?? c;

  return (
    <>
      <PageHeader title={t.universities.title} subtitle={t.universities.subtitle} />
      <FilterBar
        basePath="/universities" params={sp} t={t} searchPlaceholder={t.universities.searchPlaceholder}
        sortOptions={[["name", "A–Z"], ["country", t.common.country]]}
        filters={[
          { name: "country", label: t.common.country, type: "select", options: (countries ?? []).filter((c) => !excluded.includes(c.iso2)).map((c) => [c.iso2, sq ? c.name_sq ?? c.name : c.name]) },
          { name: "field", label: t.settings.fields, type: "select", options: (fields ?? []).map((x) => [x.code, sq ? x.name_sq ?? x.name : x.name]) },
          { name: "english", label: t.universities.englishTaught, type: "checkbox", value: "1" },
          { name: "scholarships", label: t.nav.scholarships, type: "checkbox", value: "1" },
        ]}
      />
      {excluded.length > 0 && <div className="mb-4"><Notice tone="neutral">{t.universities.excludedNote} ({excluded.join(", ")})</Notice></div>}
      <p className="mb-3 text-sm text-ink-muted" aria-live="polite">{total} {t.common.results}</p>
      {rows.length === 0 ? (
        <EmptyState title={t.empty.noResults} body={t.empty.broaden} />
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {rows.map((u) => (
            <Card as="li" key={u.id}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <Link href={`/universities/${u.id}`} className="text-base font-semibold text-navy-900 hover:underline">{u.name}</Link>
                  <p className="text-sm text-ink-muted">{[u.city, countryName(u.country_code)].filter(Boolean).join(", ")}</p>
                </div>
                <VerificationBadge status={u.verification_status} t={t} />
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5">
                <Badge tone="brand">{u.undergrad_programs.length} {t.universities.programs}</Badge>
                {u.english_programs.length > 0 && <Badge tone="ok" icon="✓">{u.english_programs.length} {t.universities.englishTaught}</Badge>}
                {u.undergrad_programs.some((p: any) => p.has_scholarships) && <Badge tone="accent" icon="€">{t.nav.scholarships}</Badge>}
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <SaveToggle itemType="university" itemId={u.id} saved={saved.has(u.id)} labels={{ save: t.common.saveItem, saved: t.common.unsave }} />
                {u.website_url && <a href={u.website_url} target="_blank" rel="noopener noreferrer" className="text-sm text-brand hover:underline">{t.universities.website} ↗</a>}
              </div>
            </Card>
          ))}
        </ul>
      )}
      <Pagination basePath="/universities" params={sp} page={f.page} pageSize={f.page_size} total={total} t={t} />
    </>
  );
}
