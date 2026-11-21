import { pageContext } from "@/lib/page";
import { Card, Field, PageHeader, inputClass } from "@/components/ui";
import { JsonForm } from "@/components/client";

export const metadata = { title: "Preferences" };

export default async function Preferences() {
  const { supabase, t, prefs, locale } = await pageContext();
  const [{ data: fields }, { data: cats }] = await Promise.all([
    supabase.from("fields_of_study").select("code, name, name_sq").not("parent_code", "is", null).order("name"),
    supabase.from("opportunity_categories").select("code, name, name_sq").order("name"),
  ]);
  const sq = locale === "sq";
  return (
    <>
      <PageHeader title={t.settings.preferences} />
      <Card>
        <JsonForm path="/me/preferences" method="PATCH" submitLabel={t.common.save}>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t.settings.language} htmlFor="il"><select id="il" name="interface_language" defaultValue={prefs.interface_language ?? "en"} className={inputClass}><option value="en">English</option><option value="sq">Shqip</option></select></Field>
            <Field label={t.settings.timezone} htmlFor="tz" hint="Europe/Pristina"><input id="tz" name="timezone" defaultValue={prefs.timezone ?? "Europe/Pristina"} className={inputClass} /></Field>
            <Field label={t.settings.preferredCountries} htmlFor="pc" hint="AT, DE, CH, CA, SI"><input id="pc" name="preferred_university_countries" data-kind="upperlist" defaultValue={(prefs.preferred_university_countries ?? []).join(", ")} className={inputClass} /></Field>
            <Field label={t.settings.excludedCountries} htmlFor="ec" hint={t.settings.excludedNote}><input id="ec" name="excluded_university_countries" data-kind="upperlist" defaultValue={(prefs.excluded_university_countries ?? []).join(", ")} className={inputClass} /></Field>
            <Field label={t.settings.fundingPriority} htmlFor="fp"><select id="fp" name="funding_priority" defaultValue={prefs.funding_priority ?? "full_ride_first"} className={inputClass}><option value="full_ride_first">{t.settings.fullRideFirst}</option><option value="any">{t.settings.anyFunding}</option></select></Field>
            <label className="flex min-h-11 items-center gap-2 self-end text-sm"><input type="checkbox" name="include_partial_funding" defaultChecked={prefs.include_partial_funding ?? true} className="h-4 w-4" />{t.scholarships.includePartial}</label>
          </div>
          <fieldset>
            <legend className="mb-2 text-sm font-medium text-navy-900">{t.settings.fields}</legend>
            <div className="grid grid-cols-1 gap-1 sm:grid-cols-3">
              {(fields ?? []).map((f) => <label key={f.code} className="flex min-h-10 items-center gap-2 text-sm"><input type="checkbox" name="preferred_fields" data-kind="multi" value={f.code} defaultChecked={(prefs.preferred_fields ?? []).includes(f.code)} className="h-4 w-4" />{sq ? f.name_sq ?? f.name : f.name}</label>)}
            </div>
          </fieldset>
          <fieldset>
            <legend className="mb-2 text-sm font-medium text-navy-900">{t.settings.categories}</legend>
            <div className="grid grid-cols-1 gap-1 sm:grid-cols-3">
              {(cats ?? []).map((c) => <label key={c.code} className="flex min-h-10 items-center gap-2 text-sm"><input type="checkbox" name="preferred_opportunity_categories" data-kind="multi" value={c.code} defaultChecked={(prefs.preferred_opportunity_categories ?? []).includes(c.code)} className="h-4 w-4" />{sq ? c.name_sq ?? c.name : c.name}</label>)}
            </div>
          </fieldset>
        </JsonForm>
      </Card>
      <p className="mt-3 text-xs text-ink-muted">{t.settings.excludedNote}</p>
    </>
  );
}
