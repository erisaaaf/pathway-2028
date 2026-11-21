import { pageContext } from "@/lib/page";
import { fmt, formatDate } from "@/lib/i18n";
import { Card, Field, PageHeader, Progress, SectionTitle, inputClass } from "@/components/ui";
import { ActionButton, JsonForm } from "@/components/client";
import { loadProfileBundle, profileCompletion } from "@/modules/profile/service";

export const metadata = { title: "Profile" };

export default async function ProfilePage() {
  const { supabase, user, t, locale } = await pageContext();
  const b = await loadProfileBundle(supabase, user.id);
  const [{ data: countries }, { data: fields }] = await Promise.all([
    supabase.from("countries").select("iso2, name, name_sq").order("name"),
    supabase.from("fields_of_study").select("code, name, name_sq").order("name"),
  ]);
  const p = b.profile;
  const sq = locale === "sq";
  const cOpts = (countries ?? []).map((c) => <option key={c.iso2} value={c.iso2}>{sq ? c.name_sq ?? c.name : c.name}</option>);
  const fName = (code: string | null) => (fields ?? []).find((f) => f.code === code)?.[sq ? "name_sq" : "name"] ?? code;
  const completion = profileCompletion(b);

  return (
    <>
      <PageHeader title={t.profile.title} subtitle={t.profile.subtitle} />
      {!p.onboarding_completed && (
        <Card className="mb-4 border-brand">
          <SectionTitle>Pathway 2028</SectionTitle>
          <p className="mb-3 text-sm text-ink-muted">{sq ? "Plotëso profilin me konfigurimin fillestar (Kosovë, klasa 11, Vjeshtë 2028, CS/Hapësirë). Mund ta ndryshosh gjithçka më pas." : "Prefill with the initial configuration (Kosovo, grade 11, Fall 2028, CS/Aerospace interests). You can edit everything afterwards."}</p>
          <div className="flex flex-wrap gap-2">
            <ActionButton path="/auth/profile/initialize" body={{ use_initial_configuration: true }} variant="primary">{sq ? "Përdor konfigurimin fillestar" : "Use initial configuration"}</ActionButton>
            <ActionButton path="/auth/profile/initialize" body={{ use_initial_configuration: false }} variant="secondary">{sq ? "Fillo bosh" : "Start empty"}</ActionButton>
          </div>
        </Card>
      )}
      <Card className="mb-4"><Progress value={completion} label={fmt(t.profile.completion, { n: completion })} /></Card>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <SectionTitle>{t.profile.personal}</SectionTitle>
          <JsonForm path="/profile" method="PUT" submitLabel={t.common.save}>
            <Field label={t.profile.displayName} htmlFor="dn"><input id="dn" name="display_name" data-kind="nullable" defaultValue={p.display_name ?? ""} autoComplete="name" className={inputClass} /></Field>
            <Field label={t.profile.dob} htmlFor="dob" hint={t.profile.dobWhy}><input id="dob" name="date_of_birth" type="date" data-kind="nullable" defaultValue={p.date_of_birth ?? ""} className={inputClass} /></Field>
            <Field label={t.profile.citizenship} htmlFor="cit" hint="ISO codes, comma separated (e.g. XK, AL)"><input id="cit" name="citizenship_codes" data-kind="upperlist" defaultValue={(p.citizenship_codes ?? []).join(", ")} className={inputClass} /></Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label={t.profile.residence} htmlFor="res"><select id="res" name="residence_country" data-kind="nullable" defaultValue={p.residence_country ?? ""} className={inputClass}><option value="">—</option>{cOpts}</select></Field>
              <Field label={t.profile.educationCountry} htmlFor="edc"><select id="edc" name="education_country" data-kind="nullable" defaultValue={p.education_country ?? ""} className={inputClass}><option value="">—</option>{cOpts}</select></Field>
            </div>
            <Field label={t.profile.bio} htmlFor="bio"><textarea id="bio" name="bio" data-kind="nullable" rows={3} defaultValue={p.bio ?? ""} className={`${inputClass} py-2`} /></Field>
            <Field label={t.profile.skills} htmlFor="sk"><input id="sk" name="skills" data-kind="list" defaultValue={(p.skills ?? []).join(", ")} className={inputClass} /></Field>
          </JsonForm>
        </Card>

        <Card>
          <SectionTitle>{t.profile.education}</SectionTitle>
          <JsonForm path="/profile" method="PUT" submitLabel={t.common.save}>
            <Field label={t.profile.school} htmlFor="sch"><input id="sch" name="school_name" data-kind="nullable" defaultValue={p.school_name ?? ""} className={inputClass} /></Field>
            <Field label={t.profile.schoolProgram} htmlFor="sp"><input id="sp" name="school_program" data-kind="nullable" defaultValue={p.school_program ?? ""} className={inputClass} /></Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label={t.profile.level} htmlFor="lvl"><select id="lvl" name="education_level" data-kind="nullable" defaultValue={p.education_level ?? ""} className={inputClass}><option value="">—</option><option value="secondary">Secondary</option><option value="undergraduate">Undergraduate</option></select></Field>
              <Field label={t.profile.grade} htmlFor="gr"><input id="gr" name="current_grade" type="number" min={1} max={13} data-kind="number" defaultValue={p.current_grade ?? ""} className={inputClass} /></Field>
              <Field label={t.profile.graduation} htmlFor="grad"><input id="grad" name="expected_graduation" type="date" data-kind="nullable" defaultValue={p.expected_graduation ?? ""} className={inputClass} /></Field>
              <Field label={t.profile.targetIntake} htmlFor="ti"><select id="ti" name="target_intake" defaultValue={p.target_intake} className={inputClass}>{Object.entries(t.profile.intakes).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
              <Field label={t.profile.targetYear} htmlFor="ty"><input id="ty" name="target_year" type="number" min={2024} max={2040} data-kind="number" defaultValue={p.target_year} className={inputClass} /></Field>
              <Field label={t.profile.average} htmlFor="avg"><input id="avg" name="average_grade" type="number" step="0.01" data-kind="number" defaultValue={p.average_grade ?? ""} className={inputClass} /></Field>
              <Field label={t.profile.scale} htmlFor="gsc" hint="e.g. 1–5"><input id="gsc" name="grading_scale" data-kind="nullable" defaultValue={p.grading_scale ?? ""} className={inputClass} /></Field>
            </div>
          </JsonForm>
        </Card>

        <Card>
          <SectionTitle>{t.profile.languages}</SectionTitle>
          <ul className="mb-3 divide-y divide-paper-line">
            {b.languages.map((l) => (
              <li key={l.id} className="flex items-center justify-between gap-2 py-2 text-sm">
                <span>{l.language_code.toUpperCase()} · {l.proficiency_framework ?? "—"} {l.score != null ? `· ${l.score}` : ""} {l.proficiency_level ?? ""} · {t.profile.langStatus[l.status as keyof typeof t.profile.langStatus]}{l.test_date ? ` · ${formatDate(l.test_date, locale)}` : ""}</span>
                <ActionButton path={`/profile/languages/${l.id}`} method="DELETE" variant="ghost" confirm={t.common.confirmDelete}>×</ActionButton>
              </li>
            ))}
          </ul>
          <JsonForm path="/profile/languages" submitLabel={t.common.add} resetOnSuccess className="grid gap-2 sm:grid-cols-2">
            <Field label="Language" htmlFor="lc"><input id="lc" name="language_code" defaultValue="en" required className={inputClass} /></Field>
            <Field label="Test / framework" htmlFor="lf"><select id="lf" name="proficiency_framework" data-kind="nullable" className={inputClass}>{["TOEFL_IBT", "IELTS", "DUOLINGO", "CAMBRIDGE", "CEFR", "NATIVE", "OTHER"].map((x) => <option key={x}>{x}</option>)}</select></Field>
            <Field label="Status" htmlFor="ls"><select id="ls" name="status" className={inputClass}>{Object.entries(t.profile.langStatus).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
            <Field label="Score" htmlFor="lsc" hint="Only if completed"><input id="lsc" name="score" type="number" data-kind="number" className={inputClass} /></Field>
            <Field label="CEFR level" htmlFor="ll"><input id="ll" name="proficiency_level" data-kind="nullable" placeholder="B2" className={inputClass} /></Field>
            <Field label="Test date" htmlFor="ld"><input id="ld" name="test_date" type="date" data-kind="nullable" className={inputClass} /></Field>
          </JsonForm>
        </Card>

        <Card>
          <SectionTitle>{t.profile.combinations}</SectionTitle>
          <ul className="mb-3 space-y-1.5">
            {b.combinations.map((c) => (
              <li key={c.id} className="flex items-center justify-between gap-2 rounded-lg border border-paper-line px-3 py-2 text-sm">
                <span>{c.kind === "double_major" ? `${t.profile.doubleMajor}: ${fName(c.primary_field)} + ${fName(c.secondary_field)}` : c.kind === "major_minor" ? `${t.profile.major}: ${fName(c.primary_field)} · ${t.profile.minor}: ${fName(c.secondary_field)}` : `${t.profile.single}: ${fName(c.primary_field)}`}</span>
                <ActionButton path={`/profile/combinations/${c.id}`} method="DELETE" variant="ghost">×</ActionButton>
              </li>
            ))}
          </ul>
          <JsonForm path="/profile/combinations" submitLabel={t.common.add} resetOnSuccess className="grid gap-2 sm:grid-cols-3">
            <Field label="Type" htmlFor="ck"><select id="ck" name="kind" className={inputClass}><option value="major_minor">{t.profile.major}/{t.profile.minor}</option><option value="double_major">{t.profile.doubleMajor}</option><option value="single">{t.profile.single}</option></select></Field>
            <Field label={t.profile.major} htmlFor="cp"><select id="cp" name="primary_field" className={inputClass}>{(fields ?? []).map((f) => <option key={f.code} value={f.code}>{sq ? f.name_sq ?? f.name : f.name}</option>)}</select></Field>
            <Field label={`${t.profile.minor} / 2nd`} htmlFor="cs"><select id="cs" name="secondary_field" data-kind="nullable" className={inputClass}><option value="">—</option>{(fields ?? []).map((f) => <option key={f.code} value={f.code}>{sq ? f.name_sq ?? f.name : f.name}</option>)}</select></Field>
          </JsonForm>
        </Card>

        <Card className="lg:col-span-2">
          <SectionTitle>{t.profile.activities}</SectionTitle>
          <ul className="mb-3 grid gap-2 sm:grid-cols-2">
            {b.items.map((i) => (
              <li key={i.id} className="flex items-start justify-between gap-2 rounded-lg border border-paper-line p-3 text-sm">
                <div><p className="font-medium">{i.title}</p><p className="text-xs text-ink-muted">{t.profile.itemTypes[i.item_type as keyof typeof t.profile.itemTypes]}{i.issuer ? ` · ${i.issuer}` : ""}{i.start_date ? ` · ${formatDate(i.start_date, locale)}` : ""}</p>{i.description && <p className="mt-1 text-xs">{i.description}</p>}</div>
                <ActionButton path={`/profile/items/${i.id}`} method="DELETE" variant="ghost" confirm={t.common.confirmDelete}>×</ActionButton>
              </li>
            ))}
          </ul>
          <JsonForm path="/profile/items" submitLabel={t.profile.addItem} resetOnSuccess className="grid gap-2 sm:grid-cols-3">
            <Field label="Type" htmlFor="it"><select id="it" name="item_type" className={inputClass}>{Object.entries(t.profile.itemTypes).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
            <Field label={t.applications.name} htmlFor="ititle"><input id="ititle" name="title" required className={inputClass} /></Field>
            <Field label="Issuer / organization" htmlFor="iis"><input id="iis" name="issuer" data-kind="nullable" className={inputClass} /></Field>
            <Field label="Start" htmlFor="isd"><input id="isd" name="start_date" type="date" data-kind="nullable" className={inputClass} /></Field>
            <Field label="End" htmlFor="ied"><input id="ied" name="end_date" type="date" data-kind="nullable" className={inputClass} /></Field>
            <Field label="Link" htmlFor="iurl"><input id="iurl" name="url" type="url" data-kind="nullable" className={inputClass} /></Field>
            <div className="sm:col-span-3"><Field label="Description" htmlFor="idesc"><textarea id="idesc" name="description" data-kind="nullable" rows={2} className={`${inputClass} py-2`} /></Field></div>
          </JsonForm>
        </Card>
      </div>
    </>
  );
}
