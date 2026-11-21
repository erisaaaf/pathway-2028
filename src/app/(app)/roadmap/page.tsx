import { pageContext } from "@/lib/page";
import { fmt, formatDate } from "@/lib/i18n";
import { Badge, Card, EmptyState, Field, PageHeader, Progress, SectionTitle, inputClass } from "@/components/ui";
import { ActionButton, JsonForm } from "@/components/client";
import { suggestionsFor } from "@/modules/roadmap/service";

export const metadata = { title: "Roadmap" };
const PHASES = ["profile_development", "preparation", "applications", "transition"] as const;

function plusDays(iso: string, n: number) {
  return new Date(Date.parse(iso + "T00:00:00Z") + n * 86_400_000).toISOString().slice(0, 10);
}

export default async function Roadmap() {
  const { supabase, user, t, locale, today } = await pageContext();
  const [{ data: profile }, { data: ms }, suggestions] = await Promise.all([
    supabase.from("student_profiles").select("target_intake, target_year").eq("id", user.id).single(),
    supabase.from("roadmap_milestones").select("*").eq("user_id", user.id).neq("status", "dismissed").order("target_date", { ascending: true, nullsFirst: false }).order("sort_order"),
    suggestionsFor(supabase, user.id),
  ]);
  const milestones = ms ?? [];
  const done = milestones.filter((m) => m.status === "done").length;
  const intake = `${t.profile.intakes[(profile?.target_intake ?? "fall") as keyof typeof t.profile.intakes]} ${profile?.target_year ?? 2028}`;

  return (
    <>
      <PageHeader title={t.roadmap.title} subtitle={fmt(t.roadmap.subtitle, { intake })} />
      <Card className="mb-4"><Progress value={milestones.length ? (done / milestones.length) * 100 : 0} label={fmt(t.roadmap.progress, { done, total: milestones.length })} /></Card>
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {milestones.length === 0 && <EmptyState title={t.roadmap.empty} />}
          {PHASES.map((phase) => {
            const items = milestones.filter((m) => m.phase === phase);
            if (!items.length) return null;
            return (
              <section key={phase}>
                <SectionTitle>{t.roadmap.phases[phase]}</SectionTitle>
                <ol className="relative space-y-3 border-l-2 border-paper-line pl-5">
                  {items.map((m) => (
                    <li key={m.id} className="relative">
                      <span aria-hidden className={`absolute -left-[27px] top-4 h-3 w-3 rounded-full border-2 ${m.status === "done" ? "border-ok bg-ok" : m.target_date && m.target_date < today ? "border-bad bg-white" : "border-brand bg-white"}`} />
                      <Card>
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <p className={`font-medium ${m.status === "done" ? "text-ink-faint line-through" : "text-navy-900"}`}>{m.title}</p>
                            {m.description && <p className="text-sm text-ink-muted">{m.description}</p>}
                            <p className="mt-1 text-xs text-ink-muted">{m.target_date ? formatDate(m.target_date, locale) : "—"}</p>
                          </div>
                          <Badge tone={m.status === "done" ? "ok" : m.status === "postponed" ? "warn" : "neutral"}>{t.roadmap.statuses[m.status as keyof typeof t.roadmap.statuses]}</Badge>
                        </div>
                        <div className="mt-3 flex flex-wrap gap-2">
                          {m.status !== "done" ? <ActionButton path={`/roadmap/milestones/${m.id}`} method="PATCH" body={{ status: "done" }}>✓ {t.roadmap.complete}</ActionButton>
                            : <ActionButton path={`/roadmap/milestones/${m.id}`} method="PATCH" body={{ status: "planned" }}>↺</ActionButton>}
                          {m.status !== "done" && m.target_date && <ActionButton path={`/roadmap/milestones/${m.id}`} method="PATCH" body={{ status: "postponed", target_date: plusDays(m.target_date, 14) }} variant="ghost">{t.roadmap.postpone}</ActionButton>}
                          <ActionButton path={`/roadmap/milestones/${m.id}`} method="DELETE" variant="ghost" confirm={t.common.confirmDelete}>{t.common.delete}</ActionButton>
                        </div>
                      </Card>
                    </li>
                  ))}
                </ol>
              </section>
            );
          })}
          <Card>
            <SectionTitle>{t.common.add}</SectionTitle>
            <JsonForm path="/roadmap/milestones" submitLabel={t.common.add} resetOnSuccess className="grid gap-3 sm:grid-cols-3">
              <Field label={t.applications.name} htmlFor="mt"><input id="mt" name="title" required className={inputClass} /></Field>
              <Field label="Phase" htmlFor="mp"><select id="mp" name="phase" className={inputClass}>{PHASES.map((p) => <option key={p} value={p}>{t.roadmap.phases[p]}</option>)}</select></Field>
              <Field label={t.common.deadline} htmlFor="md"><input id="md" name="target_date" type="date" data-kind="nullable" className={inputClass} /></Field>
            </JsonForm>
          </Card>
        </div>
        <aside>
          <Card>
            <SectionTitle>{t.roadmap.suggestions}</SectionTitle>
            {suggestions.length === 0 ? <p className="text-sm text-ink-muted">✓</p> : (
              <ul className="space-y-3">
                {suggestions.slice(0, 8).map((s) => (
                  <li key={s.key} className="rounded-lg border border-paper-line p-3">
                    <p className="text-sm font-medium">{locale === "sq" ? s.titleSq : s.title}</p>
                    <p className="text-xs text-ink-muted">{formatDate(s.targetDate, locale)} · {t.roadmap.phases[s.phase]}</p>
                    <p className="mt-1 text-xs text-ink-faint">{s.reason}</p>
                    <div className="mt-2 flex gap-2">
                      <ActionButton path="/roadmap/milestones" body={{ title: locale === "sq" ? s.titleSq : s.title, phase: s.phase, target_date: s.targetDate, suggestion_key: s.key, description: s.reason, status: "planned" }} variant="primary">{t.roadmap.accept}</ActionButton>
                      <ActionButton path="/roadmap/milestones" body={{ title: s.title, phase: s.phase, target_date: s.targetDate, suggestion_key: s.key, status: "dismissed" }} variant="ghost">{t.roadmap.dismiss}</ActionButton>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </aside>
      </div>
    </>
  );
}
